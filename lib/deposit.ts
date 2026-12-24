import {Account, Address, Asset, BASE_FEE, Contract, Keypair, Networks, nativeToScVal,
  rpc, scValToNative, StrKey, TransactionBuilder, xdr} from "@stellar/stellar-sdk";
import {integer, managedFunds, checkVault, contract, field, freshnessMs, instances, mainnetReader,
  requireData, strategyPool, struct, Unverified, vaults, type Reader} from "./mainnet.ts";

const usdc = new Asset("USDC", "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN");
export const usdcId = usdc.contractId(Networks.PUBLIC);
// Public ledger example only. No wallet connection, key material or submission.
export const demoAccount = "GB5YZBYYL2SQIBPF25H3MLSM3CKIHMVNC25FFIMFYXPE3ADTBOW4QPG3";
const vault = vaults.Meru;

async function fundedSource(reader: Reader, amount: bigint, owner: string) {
  const accountId = Keypair.fromPublicKey(owner).xdrPublicKey();
  const asset = usdc.toTrustLineXdrObject();
  const accountKey = xdr.LedgerKey.account(new xdr.LedgerKeyAccount({accountId}));
  const lineKey = xdr.LedgerKey.trustline(new xdr.LedgerKeyTrustLine({accountId, asset}));
  const {entries, latestLedger} = await reader.getLedgerEntries(accountKey, lineKey);
  const account = entries.find(e => e.key.equals(accountKey))?.val;
  const line = entries.find(e => e.key.equals(lineKey))?.val;
  requireData(entries.length === 2 && account?.type === "account" && line?.type === "trustline" &&
    entries.every(e => e.lastModifiedLedgerSeq !== undefined && Number.isSafeInteger(e.lastModifiedLedgerSeq) &&
      e.lastModifiedLedgerSeq > 0 && e.lastModifiedLedgerSeq <= latestLedger) &&
    account.account.accountId.equals(accountId) && account.account.seqNum >= 0n &&
    line.trustLine.accountId.equals(accountId) && line.trustLine.asset.equals(asset) &&
    Number.isSafeInteger(line.trustLine.flags) && (line.trustLine.flags & 3) === 1,
    "Couldn’t verify the account and its authorized USDC trustline.");
  const {ext, balance} = line.trustLine;
  requireData(ext.type === "v0" || ext.type === "v1", "Unsupported USDC trustline.");
  const selling = ext.type === "v1" ? ext.v1.liabilities.selling : 0n;
  requireData(typeof balance === "bigint" && typeof selling === "bigint" &&
    selling >= 0n && balance >= selling, "Invalid USDC balance or selling liabilities.");
  const available = balance - selling;
  requireData(available >= amount, "Insufficient available USDC after selling liabilities.");
  const sequence = account.account.seqNum;
  return {source: new Account(owner, sequence.toString()), ledger: latestLedger,
    funding: {owner, sequence, balance, selling, available}};
}

function only(value: xdr.ScVal) {
  requireData(value?.type === "scvVec" && value.vec?.length === 1, "Expected a single USDC asset.");
  return value.vec[0];
}

type DepositReader = Reader & Pick<rpc.Server, "getHealth">;
const address = (id: string) => new Address(id).toScVal();
const symbol = xdr.ScVal.scvSymbol;

function checkAllocation(retval: xdr.ScVal, intent: Intent, before: ReturnType<typeof managedFunds>) {
  const {amount, invest} = intent;
  requireData(retval.type === "scvVec" && retval.vec?.length === 3, "Unsupported deposit response.");
  const [deposited, minted, allocations] = retval.vec;
  requireData(integer(only(deposited)) === amount, "Meru returned a different USDC amount.");
  const shares = integer(minted);
  if (!invest) {
    requireData(allocations.type === "scvVoid", "Unexpected strategy allocation for an idle deposit.");
    return shares;
  }
  const asset = struct(only(allocations));
  requireData(contract(field(asset, "asset")) === usdcId, "Deposit asset disagrees with USDC.");
  const rows = field(asset, "strategy_allocations");
  const strategies = [...before.amounts.keys()];
  requireData(rows.type === "scvVec" && rows.vec?.length === strategies.length);
  // Meru uses a void slot for each strategy that receives nothing.
  for (const [i, value] of rows.vec.entries()) {
    if (strategies[i] !== before.route.strategy) {
      requireData(value.type === "scvVoid", "Multiple or unexpected deposit allocations.");
      continue;
    }
    const row = struct(value);
    requireData(contract(field(row, "strategy_address")) === strategies[i] &&
      scValToNative(field(row, "paused")) === false && integer(field(row, "amount")) === amount,
      "The deposit allocation doesn’t match the active strategy.");
  }
  return shares;
}

export function contractEvents(events: xdr.DiagnosticEvent[]) {
  const remaining = events.filter(e => e.event.type.name === "contract");
  requireData(remaining.every(e => e.inSuccessfulContractCall && e.event.contractId),
    "A simulated contract call failed.");
  function take(id: string, ...topics: xdr.ScVal[]) {
    const index = remaining.findIndex(({event}) => {
      const actual = event.body.v0.topics;
      return StrKey.encodeContract(event.contractId!.toBytes()) === id &&
        actual.length === topics.length && topics.every((topic, i) => topic.equals(actual[i]));
    });
    requireData(index >= 0, "Missing or conflicting simulated contract event.");
    return remaining.splice(index, 1)[0].event.body.v0.data;
  }
  function transfer(from: string, to: string, amount: bigint) {
    const data = take(usdcId, symbol("transfer"), address(from), address(to), nativeToScVal(usdc.toString()));
    requireData(integer(data) === amount, "Simulated USDC transfers disagree.");
  }
  return {take, transfer, remaining};
}

export function invocation(op: xdr.Operation) {
  requireData(op.body.type === "invokeHostFunction");
  const fn = op.body.invokeHostFunctionOp.hostFunction;
  requireData(fn.type === "hostFunctionTypeInvokeContract");
  return fn.invokeContract;
}

function inspectDeposit(sim: rpc.Api.SimulateTransactionResponse, intent: Intent, call: xdr.InvokeContractArgs) {
  const {amount, invest} = intent;
  requireData(rpc.Api.isSimulationSuccess(sim) && sim.transactionData && !rpc.Api.isSimulationError(sim) &&
    !("restorePreamble" in sim) && sim.result, "Meru simulation failed or requires restoration.");
  const {auth, retval} = sim.result;
  const root = auth[0]?.rootInvocation;
  const child = root?.subInvocations[0];
  const transferCall = new Contract(usdcId).call("transfer", address(intent.depositor), address(vault),
    nativeToScVal(amount, {type: "i128"}));
  requireData(auth.length === 1 && auth[0].credentials.type === "sorobanCredentialsSourceAccount" &&
    root.function.type === "sorobanAuthorizedFunctionTypeContractFn" && root.function.contractFn.equals(call) &&
    root.subInvocations.length === 1 && child.subInvocations.length === 0 &&
    child.function.type === "sorobanAuthorizedFunctionTypeContractFn" &&
    child.function.contractFn.equals(invocation(transferCall)), "Simulation does not match the requested deposit.");

  const events = contractEvents(sim.events);
  const deposit = struct(events.take(vault, nativeToScVal("DeFindexVault"), symbol("deposit")));
  requireData(field(deposit, "depositor").equals(address(intent.depositor)) &&
    integer(only(field(deposit, "amounts"))) === amount, "Deposit event disagrees with the request.");
  const before = managedFunds(field(deposit, "total_managed_funds_before"), vault, sim.latestLedger);
  const {asset, strategy} = before.route;
  requireData(asset === usdcId && !Object.values(vaults).includes(strategy) && strategy !== asset);
  const supply = integer(field(deposit, "total_supply_before"));
  const shares = checkAllocation(retval, intent, before);
  requireData(shares > 0n && shares === amount * supply / before.total &&
    integer(field(deposit, "df_tokens_minted")) === shares &&
    integer(events.take(vault, symbol("mint"), address(vault), address(intent.depositor))) === shares,
    "Minted shares disagree with the vault totals or events.");
  events.transfer(intent.depositor, vault, amount);
  if (invest) events.transfer(vault, strategy, amount);
  else requireData(!events.remaining.length, "Unexpected events for an idle deposit.");
  return {before, supply, shares, events};
}

function checkPool(events: ReturnType<typeof contractEvents>, strategy: string, pool: string, amount: bigint) {
  const deposit = struct(events.take(strategy, nativeToScVal("BlendStrategy"), symbol("deposit")));
  const supplied = integer(field(deposit, "amount"));
  const supply = events.take(pool, symbol("supply"), address(usdcId), address(strategy));
  requireData(contract(field(deposit, "from")) === vault && supplied > 0n && supplied <= amount &&
    supply.type === "scvVec" && supply.vec?.length === 2 && integer(supply.vec[0]) === supplied &&
    integer(supply.vec[1]) > 0n, "Blend supply and strategy deposit disagree.");
  events.transfer(strategy, pool, supplied);
  if (supplied < amount) events.transfer(strategy, vault, amount - supplied);
  requireData(!events.remaining.length, "Unexpected or duplicate simulated events.");
  return supplied;
}

export function intentFor(amount: bigint, invest: boolean, owner: string = demoAccount) {
  return {network: Networks.PUBLIC, asset: usdcId, vault, source: owner, depositor: owner,
    amount, minimum: amount, invest} as const;
}
type Intent = ReturnType<typeof intentFor>;
export type DepositEvidence = {intent: Intent; checkedAt: number} & (
  | {status: "Unknown"; reason: string}
  | {status: "Simulated"; expiresAt: number; ledger: number; configLedger: number; accountLedger: number;
    funding: Awaited<ReturnType<typeof fundedSource>>["funding"];
    strategy: string; pool: string; shares: bigint; supplied: bigint; supplyBefore: bigint;
    referenceLedger: number; totalBefore: bigint; idleBefore: bigint; investedBefore: bigint}
);

export function expireDeposit(result: DepositEvidence, now = Date.now()): DepositEvidence {
  if (result.status === "Unknown" || now < result.expiresAt) return result;
  return {status: "Unknown", intent: result.intent, checkedAt: result.checkedAt,
    reason: "Evidence expired. Simulate again."};
}

export async function simulateDeposit(amount: bigint, reader: DepositReader = mainnetReader(), invest = true,
  accountId?: string): Promise<DepositEvidence> {
  const intent = intentFor(amount, invest, accountId);
  try {
    requireData(StrKey.isValidEd25519PublicKey(intent.source) && typeof invest === "boolean",
      "Enter a valid public Stellar account and investment mode.");
    requireData(typeof amount === "bigint" && amount > 0n && amount <= 9223372036854775807n,
      "Enter a positive USDC amount in token units.");
    const [network, head, account] = await Promise.all([
      reader.getNetwork(), reader.getHealth(), fundedSource(reader, amount, intent.source),
    ]);
    requireData(network.passphrase === intent.network, "Couldn’t verify Stellar mainnet.");
    // This RPC returns the close time with getHealth, without downloading the entire ledger.
    const closeTime = "latestLedgerCloseTime" in head ? head.latestLedgerCloseTime : undefined;
    const closedAt = Number(closeTime) * 1000;
    requireData(head.status === "healthy" && typeof closeTime === "string" && /^\d+$/.test(closeTime) &&
      Number.isSafeInteger(closedAt) && closedAt <= Date.now() + 5000 && closedAt + freshnessMs > Date.now(),
      "Ledger time is stale or unavailable.");
    const amounts = (n: bigint) => xdr.ScVal.scvVec([nativeToScVal(n, {type: "i128"})]);
    const op = new Contract(intent.vault).call("deposit", amounts(intent.amount), amounts(intent.minimum),
      address(intent.depositor), nativeToScVal(intent.invest));
    const tx = new TransactionBuilder(account.source, {fee: BASE_FEE, networkPassphrase: intent.network})
      .addOperation(op).setTimeout(60).build();
    const sim = await reader.simulateTransaction(tx);
    const ledger = sim.latestLedger;
    const {before, supply, shares, events} = inspectDeposit(sim, intent, invocation(op));
    const {strategy} = before.route;
    const config = await instances(reader, [vault, strategy], ledger);
    requireData([account.ledger, head.latestLedger, ledger, config.ledger].every(n => Number.isSafeInteger(n) && n > 0) &&
      Math.max(account.ledger, head.latestLedger) <= ledger && ledger <= config.ledger &&
      config.ledger - Math.min(account.ledger, head.latestLedger) <= 2,
      `Ledger readings disagree. Simulate again. Read ledgers: account ${account.ledger}, reference ${head.latestLedger}, simulation ${ledger}, config ${config.ledger}.`);
    checkVault(config.storage(vault), before.route, before.paused);
    if (accountId !== undefined) requireData(integer(field(config.storage(vault), "TotalSupply")) === supply,
      "Meru share supply disagrees with the simulation.");
    const pool = strategyPool(config.storage(strategy), usdcId);
    requireData(!before.amounts.has(pool));
    const supplied = invest ? checkPool(events, strategy, pool, amount) : 0n;
    return expireDeposit({status: "Simulated", intent, checkedAt: Date.now(), expiresAt: closedAt + freshnessMs,
      ledger, funding: account.funding, accountLedger: account.ledger, configLedger: config.ledger, strategy, pool, shares, supplied,
      referenceLedger: head.latestLedger, investedBefore: before.amounts.get(strategy)!,
      supplyBefore: supply, totalBefore: before.total, idleBefore: before.idle});
  } catch (error) {
    return {status: "Unknown", intent, checkedAt: Date.now(),
      reason: error instanceof Unverified ? error.message : "Couldn’t read or decode the mainnet RPC response. Try again."};
  }
}
