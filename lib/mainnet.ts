import {Account, Address, BASE_FEE, Contract, Networks, rpc, scValToNative, StrKey, TransactionBuilder, xdr} from "@stellar/stellar-sdk";

export const vaults = {
  Beans: "CBNKCU3HGFKHFOF7JTGXQCNKE3G3DXS5RDBQUKQMIIECYKXPIOUGB2S3",
  Meru: "CCA2ZJP5BVRXYTQH4FAGHCAUMRYCXVC4CRYC2NXHWMR7TIVX36U7F5HR",
};
const ids = Object.values(vaults);
export const freshnessMs = 60_000;
export type Reader = Pick<rpc.Server, "getNetwork" | "getLedgerEntries" | "simulateTransaction">;
export const mainnetReader = () => new rpc.Server("https://mainnet.sorobanrpc.com", {timeout: 15_000});
type Route = {vault: string; strategy: string; asset: string; ledger: number; pool?: string};
export type Evidence = {
  status: "Both share a pool" | "Different pools" | "Unknown";
  checkedAt: number;
  expiresAt?: number;
  reason?: string;
  ledger?: number;
  routes: Route[];
};

export class Unverified extends Error {}
export function requireData(valid: unknown, reason = "Incomplete or conflicting contract data."): asserts valid {
  if (!valid) throw new Unverified(reason);
}

export function contract(value: xdr.ScVal) {
  requireData(value?.type === "scvAddress");
  const id = scValToNative(value);
  requireData(typeof id === "string" && StrKey.isValidContract(id));
  return id;
}

// DeFindex uses enum keys in instance storage and symbol keys in structs.
export function field(entries: xdr.ScMapEntry[], name: string, index?: number) {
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

export function struct(val: xdr.ScVal) {
  requireData(val.type === "scvMap" && val.map);
  return val.map;
}

// An unsigned getter simulation distinguishes invested strategies from zero balances.
async function vaultRead(reader: Reader, vault: string, owner: string | undefined, method: string, ...args: xdr.ScVal[]) {
  const source = new Account(owner ?? StrKey.encodeEd25519PublicKey(new Uint8Array(32)), "0");
  const tx = new TransactionBuilder(source, {fee: BASE_FEE, networkPassphrase: Networks.PUBLIC})
    .addOperation(new Contract(vault).call(method, ...args)).setTimeout(30).build();
  const sim = await reader.simulateTransaction(tx);
  requireData(rpc.Api.isSimulationSuccess(sim) && !rpc.Api.isSimulationError(sim) &&
    !("restorePreamble" in sim) && sim.transactionData && sim.result &&
    (!owner || sim.result.auth?.length === 0), "Vault read failed or requires authorization or restoration.");
  const ledger = sim.latestLedger;
  requireData(Number.isSafeInteger(ledger) && ledger > 0);
  return {value: sim.result.retval, ledger};
}

async function allocation(reader: Reader, vault: string, owner?: string) {
  const {value, ledger} = await vaultRead(reader, vault, owner, "fetch_total_managed_funds");
  return managedFunds(value, vault, ledger);
}

export async function readShares(reader: Reader, name: keyof typeof vaults, owner: string) {
  const vault = vaults[name];
  try {
    const {value, ledger} = await vaultRead(reader, vault, owner, "balance", new Address(owner).toScVal());
    return {vault, owner, ledger, units: integer(value)};
  } catch {
    throw new Unverified("Couldn’t verify the " + name + " share balance.");
  }
}

export function integer(value: xdr.ScVal) {
  requireData(value?.type === "scvI128");
  const n = scValToNative(value);
  requireData(typeof n === "bigint" && n >= 0n);
  return n;
}

// The deposit event embeds the same structure as fetch_total_managed_funds.
export function managedFunds(funds: xdr.ScVal, vault: string, ledger: number) {
  requireData(funds.type === "scvVec" && funds.vec?.length === 1);
  const data = struct(funds.vec[0]);
  const asset = contract(field(data, "asset"));
  const entries = field(data, "strategy_allocations");
  requireData(entries.type === "scvVec" && entries.vec);
  const amounts = new Map<string, bigint>();
  const paused = new Map<string, boolean>();
  let sum = 0n;
  for (const item of entries.vec) {
    const row = struct(item);
    const id = contract(field(row, "strategy_address"));
    const amount = integer(field(row, "amount"));
    const flag = field(row, "paused");
    requireData(flag.type === "scvBool" && !amounts.has(id));
    requireData(!flag.b || amount === 0n, "Invested strategy paused.");
    paused.set(id, flag.b);
    amounts.set(id, amount);
    sum += amount;
  }
  const idle = integer(field(data, "idle_amount"));
  requireData(sum === integer(field(data, "invested_amount")) &&
    idle + sum === integer(field(data, "total_amount")), "Vault allocation totals disagree.");
  const funded = [...amounts.keys()].filter(id => amounts.get(id)! > 0n);
  requireData(funded.length === 1, "Expected one funded strategy per vault.");
  return {route: {vault, asset, ledger, strategy: funded[0]}, amounts, paused, idle, total: idle + sum};
}

export function checkVault(storage: xdr.ScMapEntry[], route: Route, paused: Map<string, boolean>) {
  const count = field(storage, "TotalAssets");
  requireData(count.type === "scvU32" && count.u32 === 1, "Expected one asset per vault.");
  const asset = struct(field(storage, "AssetStrategySet", 0));
  const strategies = field(asset, "strategies");
  requireData(contract(field(asset, "address")) === route.asset &&
    strategies.type === "scvVec" && strategies.vec?.length === paused.size);
  const expected = [...paused.keys()];
  for (const [i, item] of strategies.vec.entries()) {
    const strategy = struct(item);
    const id = contract(field(strategy, "address"));
    requireData(expected[i] === id && scValToNative(field(strategy, "paused")) === paused.get(id),
      "A vault changed during the check.");
  }
}

export async function instances(reader: Reader, requested: string[], simulationLedger?: number) {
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
    if (simulationLedger !== undefined) {
      requireData(lastModifiedLedgerSeq !== undefined && Number.isSafeInteger(lastModifiedLedgerSeq) &&
        lastModifiedLedgerSeq > 0 && lastModifiedLedgerSeq <= simulationLedger &&
        Number.isSafeInteger(liveUntilLedgerSeq), "Contract configuration changed or is unavailable.");
    }
    requireData(val.type === "contractData");
    const data = val.contractData;
    requireData(data.contract.equals(new Contract(id).address().toScAddress()) &&
      data.key.type === "scvLedgerKeyContractInstance" && data.val.type === "scvContractInstance" &&
      data.val.instance.storage);
    return data.val.instance.storage;
  }
  return {ledger: latestLedger, storage};
}

export function strategyPool(storage: xdr.ScMapEntry[], asset: string) {
  const config = struct(field(storage, "Config"));
  requireData(contract(field(config, "asset")) === asset, "Strategy and vault assets disagree.");
  const pool = contract(field(config, "pool"));
  requireData(!ids.includes(pool) && pool !== asset);
  return pool;
}

// Paired with the deposit on the same RPC. Its network, time and ledger range
// are checked together with these reads before calculating exposure.
export async function readBeans(reader: Reader, owner?: string) {
  const vault = vaults.Beans;
  const {route, total, idle, amounts, paused} = await allocation(reader, vault, owner);
  const {ledger, strategy, asset} = route;
  requireData(!ids.includes(strategy) && strategy !== asset, "Unsupported Beans configuration.");
  // TotalSupply lives in the vault instance. instances() rejects an instance
  // modified after the allocation ledger, including intervening share changes.
  const config = await instances(reader, [vault, strategy], ledger);
  const storage = config.storage(vault);
  checkVault(storage, route, paused);
  const supply = integer(field(storage, "TotalSupply"));
  requireData(supply > 0n, "Missing Beans shares.");
  const pool = strategyPool(config.storage(strategy), asset);
  requireData(!amounts.has(pool));
  return {...route, network: Networks.PUBLIC, pool, configLedger: config.ledger,
    total, idle, invested: amounts.get(strategy)!, supply};
}

function ledgerTime(head: rpc.Api.GetLatestLedgerResponse) {
  const closedAt = Number(head.closeTime) * 1000;
  requireData(Number.isSafeInteger(head.sequence) && head.sequence > 0 &&
    head.headerXdr.ledgerSeq === head.sequence &&
    head.headerXdr.scpValue.closeTime.toString() === head.closeTime &&
    Number.isSafeInteger(closedAt) && closedAt <= Date.now() + 5000,
    "Couldn’t verify the ledger time.");
  return closedAt;
}

export function expireEvidence(result: Evidence, now = Date.now()): Evidence {
  if (result.expiresAt === undefined || now < result.expiresAt) return result;
  return {...result, status: "Unknown", reason: "Evidence expired. Refresh to check again.", expiresAt: undefined};
}

export async function refreshMainnetEvidence(
  reader: Reader & Pick<rpc.Server, "getLatestLedger"> = mainnetReader(),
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
      snapshot.ledger - head.sequence <= 2,
      "Ledger readings disagree. Refresh to try again.");
    const closedAt = ledgerTime(head);
    evidence.routes = discovery.map(({route, paused}) => {
      const {vault, asset, strategy} = route;
      checkVault(snapshot.storage(vault), route, paused);
      const pool = strategyPool(snapshot.storage(strategy), asset);
      requireData(!strategies.includes(pool));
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
