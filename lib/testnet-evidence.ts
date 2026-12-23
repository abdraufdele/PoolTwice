import {Account, Address, BASE_FEE, Contract, Keypair, nativeToScVal, rpc, StrKey,
  TransactionBuilder, xdr} from "@stellar/stellar-sdk";
import {contractEvents, invocation} from "./deposit.ts";
import {contract, field, freshnessMs, integer, requireData, struct, Unverified} from "./mainnet.ts";
import {depositCall, hex, NATIVE, NETWORK, rpcServer, VAULT} from "./testnet.ts";

type Reader = Pick<rpc.Server, "getNetwork" | "getLatestLedger" | "getLedgerEntries" | "simulateTransaction">;
const address = (id: string) => new Address(id).toScVal();
const symbol = xdr.ScVal.scvSymbol;

function success(sim: rpc.Api.SimulateTransactionResponse) {
  requireData(rpc.Api.isSimulationSuccess(sim) && sim.transactionData && sim.result &&
    !("error" in sim) && !("restorePreamble" in sim), "Testnet simulation failed or needs restoration.");
  return {...sim, result: sim.result};
}

function single(value: xdr.ScVal) {
  requireData(value.type === "scvVec" && value.vec?.length === 1, "Expected one native test XLM asset.");
  return value.vec[0];
}

function managed(value: xdr.ScVal) {
  const row = struct(single(value));
  requireData(contract(field(row, "asset")) === NATIVE, "Vault asset is not native test XLM.");
  const total = integer(field(row, "total_amount"));
  const idle = integer(field(row, "idle_amount"));
  const invested = integer(field(row, "invested_amount"));
  const allocations = field(row, "strategy_allocations");
  requireData(allocations.type === "scvVec" && allocations.vec);
  const seen = new Set<string>();
  let sum = 0n;
  for (const item of allocations.vec) {
    const strategy = struct(item);
    const id = contract(field(strategy, "strategy_address"));
    requireData(!seen.has(id), "Duplicate vault allocation.");
    seen.add(id);
    sum += integer(field(strategy, "amount"));
  }
  requireData(total > 0n && idle + invested === total && sum === invested, "Vault totals disagree.");
  return total;
}

function build(account: string, sequence: bigint, op: xdr.Operation) {
  return new TransactionBuilder(new Account(account, sequence.toString()), {
    fee: BASE_FEE, networkPassphrase: NETWORK,
  }).addOperation(op).setTimeout(90).build();
}

async function getter(reader: Reader, account: string, method: string, ...args: xdr.ScVal[]) {
  const op = new Contract(VAULT).call(method, ...args);
  const sim = success(await reader.simulateTransaction(build(account, 0n, op)));
  requireData(sim.result.auth.length === 0, "Unexpected authorization on Testnet vault read.");
  return {ledger: sim.latestLedger, value: sim.result.retval};
}

function compatible(ledgers: number[], expiresAt: number) {
  requireData(ledgers.every(n => Number.isSafeInteger(n) && n > 0) &&
    Math.max(...ledgers) - Math.min(...ledgers) <= 2 && Date.now() < expiresAt,
    "Testnet evidence expired or ledgers disagree. Check again.");
}

async function balances(account: string, reader: Reader) {
  requireData(StrKey.isValidEd25519PublicKey(account), "Connect a Stellar Testnet account.");
  const network = await reader.getNetwork().catch(() => null);
  requireData(network?.passphrase === NETWORK, "Couldn’t confirm the Stellar Testnet RPC network.");
  const accountId = Keypair.fromPublicKey(account).xdrPublicKey();
  const key = xdr.LedgerKey.account(new xdr.LedgerKeyAccount({accountId}));
  const [head, wallet, balance] = await Promise.all([
    reader.getLatestLedger().catch(() => {throw new Unverified("Testnet ledger time or reserve unavailable. Try again.");}),
    reader.getLedgerEntries(key).catch(() => {throw new Unverified("Couldn’t load the Testnet account.");}),
    getter(reader, account, "balance", address(account)).catch(() => {throw new Unverified("Couldn’t read the vault share balance.");}),
  ]);
  const header = head.headerXdr;
  const closedAt = Number(head.closeTime) * 1000;
  requireData(header.ledgerSeq === head.sequence && header.scpValue.closeTime.toString() === head.closeTime &&
    Number.isSafeInteger(closedAt) && closedAt <= Date.now() + 5000 && header.baseReserve > 0,
    "Invalid Testnet ledger header.");
  const ledgers = [head.sequence, wallet.latestLedger, balance.ledger];
  const expiresAt = closedAt + freshnessMs;
  compatible(ledgers, expiresAt);
  const entry = wallet.entries[0];
  requireData(wallet.entries.length === 1 && entry.key.equals(key) && entry.val.type === "account" &&
    entry.val.account.accountId.equals(accountId) && entry.lastModifiedLedgerSeq !== undefined &&
    entry.lastModifiedLedgerSeq <= wallet.latestLedger, "Couldn’t read this Testnet account.");
  const a = entry.val.account;
  const v1 = a.ext.type === "v1" ? a.ext.v1 : undefined;
  const v2 = v1?.ext.type === "v2" ? v1.ext.v2 : undefined;
  const multiplier = 2 + a.numSubEntries + (v2?.numSponsoring ?? 0) - (v2?.numSponsored ?? 0);
  const reserve = BigInt(multiplier) * BigInt(header.baseReserve);
  const selling = v1?.liabilities.selling ?? 0n;
  const available = a.balance - reserve - selling;
  requireData(reserve >= 0n && selling >= 0n && available >= 0n && a.seqNum >= 0n,
    "Couldn’t verify available test XLM after reserves and liabilities.");
  return {account, sequence: a.seqNum, balance: a.balance, reserve, selling, available,
    owned: integer(balance.value), ledgers, expiresAt};
}

export async function readTestPosition(account: string, reader: Reader = rpcServer()) {
  const base = await balances(account, reader);
  const [funds, shares] = await Promise.all([
    getter(reader, account, "fetch_total_managed_funds"), getter(reader, account, "total_supply"),
  ]).catch(() => {throw new Unverified("Couldn’t read the Testnet vault’s funds and supply.");});
  compatible([...base.ledgers, funds.ledger, shares.ledger], base.expiresAt);
  const supply = integer(shares.value);
  requireData(supply > 0n && base.owned <= supply, "Invalid Testnet vault share balance.");
  return {...base, supply, total: managed(funds.value), ledger: funds.ledger};
}

export async function simulateTestDeposit(account: string, amount: bigint, reader: Reader = rpcServer()) {
  const base = await balances(account, reader);
  requireData(amount > 0n && amount <= base.available, "Deposit exceeds available test XLM or is zero.");
  const op = depositCall(account, amount);
  const tx = build(account, base.sequence, op);
  const sim = success(await reader.simulateTransaction(tx).catch(() => {
    throw new Unverified("Testnet deposit simulation unavailable. Check again.");
  }));
  compatible([...base.ledgers, sim.latestLedger], base.expiresAt);
  requireData(sim.latestLedger >= Math.max(...base.ledgers), "Testnet deposit simulation used an older ledger.");
  const {auth, retval} = sim.result;
  const root = auth[0]?.rootInvocation;
  const child = root?.subInvocations[0];
  const transfer = new Contract(NATIVE).call("transfer", address(account), address(VAULT),
    nativeToScVal(amount, {type: "i128"}));
  requireData(auth.length === 1 && auth[0].credentials.type === "sorobanCredentialsSourceAccount" &&
    root.function.type === "sorobanAuthorizedFunctionTypeContractFn" && root.function.contractFn.equals(invocation(op)) &&
    root.subInvocations.length === 1 && child.subInvocations.length === 0 &&
    child.function.type === "sorobanAuthorizedFunctionTypeContractFn" && child.function.contractFn.equals(invocation(transfer)),
    "Testnet authorization does not match this deposit.");
  requireData(retval.type === "scvVec" && retval.vec?.length === 3 && integer(single(retval.vec[0])) === amount &&
    retval.vec[2].type === "scvVoid", "Unsupported Testnet deposit amount or allocation.");
  const minted = integer(retval.vec[1]);
  const events = contractEvents(sim.events);
  const event = struct(events.take(VAULT, nativeToScVal("DeFindexVault"), symbol("deposit")));
  const supply = integer(field(event, "total_supply_before"));
  const total = managed(field(event, "total_managed_funds_before"));
  requireData(base.owned <= supply && minted > 0n && minted === amount * supply / total &&
    field(event, "depositor").equals(address(account)) && integer(single(field(event, "amounts"))) === amount &&
    integer(field(event, "df_tokens_minted")) === minted &&
    integer(events.take(VAULT, symbol("mint"), address(VAULT), address(account))) === minted &&
    integer(events.take(NATIVE, symbol("transfer"), address(account), address(VAULT), nativeToScVal("native"))) === amount &&
    !events.remaining.length, "Testnet deposit, transfer or minted shares disagree.");
  const prepared = rpc.assembleTransaction(tx, sim).build();
  const fee = BigInt(prepared.fee);
  requireData(fee > 0n && amount + fee <= base.available, "Insufficient test XLM for this deposit and fee.");
  return Object.freeze({...base, total, supply, amount, fee, minted, ledger: sim.latestLedger, checkedAt: Date.now(),
    unsigned: prepared.toXDR(), hash: hex(prepared.hash())});
}

export type TestEvidence = Awaited<ReturnType<typeof simulateTestDeposit>>;
