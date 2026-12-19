import {Account, BASE_FEE, Contract, Networks, rpc, scValToNative, StrKey, TransactionBuilder, xdr} from "@stellar/stellar-sdk";

export const vaults = {
  Beans: "CBNKCU3HGFKHFOF7JTGXQCNKE3G3DXS5RDBQUKQMIIECYKXPIOUGB2S3",
  Meru: "CCA2ZJP5BVRXYTQH4FAGHCAUMRYCXVC4CRYC2NXHWMR7TIVX36U7F5HR",
};
const ids = Object.values(vaults);
const freshnessMs = 60_000;
type Reader = Pick<rpc.Server, "getNetwork" | "getLatestLedger" | "getLedgerEntries" | "simulateTransaction">;
type Route = {vault: string; strategy: string; asset: string; ledger: number; pool?: string};
export type Evidence = {
  status: "Both share a pool" | "Different pools" | "Unknown";
  checkedAt: number;
  expiresAt?: number;
  reason?: string;
  ledger?: number;
  routes: Route[];
};

class Unverified extends Error {}
function requireData(valid: unknown, reason = "Incomplete or conflicting contract data."): asserts valid {
  if (!valid) throw new Unverified(reason);
}

function contract(value: xdr.ScVal) {
  requireData(value?.type === "scvAddress");
  const id = scValToNative(value);
  requireData(typeof id === "string" && StrKey.isValidContract(id));
  return id;
}

// DeFindex uses enum keys in instance storage and symbol keys in structs.
function field(entries: xdr.ScMapEntry[], name: string, index?: number) {
  const matches = entries.filter(({key}) => {
    const tag = key.type === "scvVec" ? key.vec?.[0] : key;
    return tag?.type === "scvSymbol" && scValToNative(tag) === name;
  });
  requireData(matches.length === 1);
  const {key, val} = matches[0];
  if (index !== undefined) {
    requireData(key.type === "scvVec" && key.vec?.length === 2 &&
      key.vec[1].type === "scvU32" && key.vec[1].u32 === index);
  } else if (key.type === "scvVec") {
    requireData(key.vec?.length === 1);
  }
  return val;
}

function struct(val: xdr.ScVal) {
  requireData(val.type === "scvMap" && val.map);
  return val.map;
}

// An unsigned getter simulation distinguishes invested strategies from zero balances.
async function allocation(reader: Reader, vault: string) {
  const source = new Account(StrKey.encodeEd25519PublicKey(new Uint8Array(32)), "0");
  const tx = new TransactionBuilder(source, {fee: BASE_FEE, networkPassphrase: Networks.PUBLIC})
    .addOperation(new Contract(vault).call("fetch_total_managed_funds")).setTimeout(30).build();
  const sim = await reader.simulateTransaction(tx);
  requireData(rpc.Api.isSimulationSuccess(sim) && !rpc.Api.isSimulationError(sim) &&
    !rpc.Api.isSimulationRestore(sim) && sim.result, "Couldn’t read vault allocations.");
  const ledger = sim.latestLedger;
  requireData(Number.isSafeInteger(ledger) && ledger > 0);
  const funds = sim.result.retval;
  requireData(funds.type === "scvVec" && funds.vec?.length === 1);
  const data = struct(funds.vec[0]);
  const asset = contract(field(data, "asset"));
  const entries = field(data, "strategy_allocations");
  requireData(entries.type === "scvVec" && entries.vec);
  const amounts = new Map<string, bigint>();
  let sum = 0n;
  for (const item of entries.vec) {
    const row = struct(item);
    const id = contract(field(row, "strategy_address"));
    const amount = scValToNative(field(row, "amount"));
    requireData(typeof amount === "bigint" && amount >= 0n && !amounts.has(id));
    requireData(scValToNative(field(row, "paused")) === false || amount === 0n, "Invested strategy paused.");
    amounts.set(id, amount);
    sum += amount;
  }
  const idle = scValToNative(field(data, "idle_amount"));
  requireData(typeof idle === "bigint" && idle >= 0n && sum === scValToNative(field(data, "invested_amount")) &&
    idle + sum === scValToNative(field(data, "total_amount")), "Vault allocation totals disagree.");
  const funded = [...amounts.keys()].filter(id => amounts.get(id)! > 0n);
  requireData(funded.length === 1, "Expected one funded strategy per vault.");
  return {route: {vault, asset, ledger, strategy: funded[0]}, amounts};
}

function checkVault(storage: xdr.ScMapEntry[], route: Route, amounts: Map<string, bigint>) {
  const count = field(storage, "TotalAssets");
  requireData(count.type === "scvU32" && count.u32 === 1, "Expected one asset per vault.");
  const asset = struct(field(storage, "AssetStrategySet", 0));
  const strategies = field(asset, "strategies");
  requireData(contract(field(asset, "address")) === route.asset &&
    strategies.type === "scvVec" && strategies.vec?.length === amounts.size);
  const remaining = new Set(amounts.keys());
  for (const item of strategies.vec) {
    const strategy = struct(item);
    const id = contract(field(strategy, "address"));
    requireData(remaining.delete(id), "A vault changed during the check.");
    if (id === route.strategy) requireData(scValToNative(field(strategy, "paused")) === false);
  }
}

async function instances(reader: Reader, requested: string[]) {
  const keys = requested.map(id => new Contract(id).getFootprint());
  const {entries, latestLedger} = await reader.getLedgerEntries(...keys);
  requireData(Number.isSafeInteger(latestLedger) && latestLedger > 0 && entries.length === keys.length);
  function storage(id: string) {
    const key = new Contract(id).getFootprint();
    const matches = entries.filter(entry => entry.key.equals(key));
    requireData(matches.length === 1);
    const {val, liveUntilLedgerSeq, lastModifiedLedgerSeq} = matches[0];
    requireData(liveUntilLedgerSeq === undefined || liveUntilLedgerSeq >= latestLedger);
    requireData(lastModifiedLedgerSeq === undefined || lastModifiedLedgerSeq <= latestLedger);
    requireData(val.type === "contractData");
    const data = val.contractData;
    requireData(data.contract.equals(new Contract(id).address().toScAddress()) &&
      data.key.type === "scvLedgerKeyContractInstance" && data.val.type === "scvContractInstance" &&
      data.val.instance.storage);
    return data.val.instance.storage;
  }
  return {ledger: latestLedger, storage};
}

export function expireEvidence(result: Evidence, now = Date.now()): Evidence {
  if (result.expiresAt === undefined || now < result.expiresAt) return result;
  return {...result, status: "Unknown", reason: "Evidence expired. Refresh to check again.", expiresAt: undefined};
}

export async function refreshMainnetEvidence(
  reader: Reader = new rpc.Server("https://mainnet.sorobanrpc.com", {timeout: 10_000}),
): Promise<Evidence> {
  const evidence: Evidence = {status: "Unknown", checkedAt: Date.now(), routes: []};
  try {
    const [network, head, discovery] = await Promise.all([
      reader.getNetwork(), reader.getLatestLedger(), Promise.all(ids.map(id => allocation(reader, id))),
    ]);
    requireData(network.passphrase === Networks.PUBLIC, "Couldn’t verify Stellar mainnet.");
    const routes = discovery.map(item => item.route);
    evidence.routes = routes;
    requireData(routes[0].asset === routes[1].asset, "The vault assets disagree.");
    const strategies = [...new Set(routes.map(route => route.strategy))];
    requireData(strategies.every(id => !ids.includes(id)));

    // Confirm the configured strategies and their pools in one ledger snapshot.
    const snapshot = await instances(reader, [...ids, ...strategies]);
    evidence.ledger = snapshot.ledger;
    requireData(routes.every(r => snapshot.ledger >= r.ledger && snapshot.ledger - r.ledger <= 2) &&
      snapshot.ledger >= head.sequence &&
      snapshot.ledger - head.sequence <= 2 && head.headerXdr.ledgerSeq === head.sequence &&
      head.headerXdr.scpValue.closeTime.toString() === head.closeTime,
      "Ledger readings disagree. Refresh to try again.");
    const closedAt = Number(head.closeTime) * 1000;
    requireData(Number.isSafeInteger(closedAt) && closedAt <= Date.now() + 5000,
      "Couldn’t verify the ledger time.");
    evidence.routes = discovery.map(({route, amounts}) => {
      const {vault, asset, strategy} = route;
      checkVault(snapshot.storage(vault), route, amounts);
      const config = struct(field(snapshot.storage(strategy), "Config"));
      requireData(contract(field(config, "asset")) === asset, "Strategy and vault assets disagree.");
      const pool = contract(field(config, "pool"));
      requireData(!ids.includes(pool) && !strategies.includes(pool));
      return {...route, pool};
    });
    // Both paths are from the same verified public network.
    const [beans, meru] = evidence.routes;
    evidence.status = beans.pool === meru.pool ? "Both share a pool" : "Different pools";
    evidence.expiresAt = closedAt + freshnessMs;
  } catch (error) {
    evidence.reason = error instanceof Unverified ? error.message : "Couldn’t read mainnet RPC data. Try again.";
  }
  evidence.checkedAt = Date.now();
  return expireEvidence(evidence, evidence.checkedAt);
}
