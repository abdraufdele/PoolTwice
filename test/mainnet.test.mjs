import assert from "node:assert/strict";
import test from "node:test";
import {Address, Contract, Networks, StrKey, nativeToScVal, xdr} from "@stellar/stellar-sdk";
import {expireEvidence, refreshMainnetEvidence, vaults} from "../lib/mainnet.ts";

const id = n => StrKey.encodeContract(new Uint8Array(32).fill(n));
const address = n => new Address(id(n)).toScVal();
const {scvVec: vec, scvSymbol: symbol, scvU32: u32, scvBool: bool} = xdr.ScVal;
const pair = (key, val) => new xdr.ScMapEntry({key, val});
const struct = fields => xdr.ScVal.scvMap(Object.entries(fields).map(([k,v]) => pair(symbol(k), v)));

function entry(contract, storage) {
  const key = new Contract(contract).getFootprint();
  const instance = new xdr.ScContractInstance({
    executable: xdr.ContractExecutable.contractExecutableWasm(new Uint8Array(32)),
    storage,
  });
  const val = xdr.LedgerEntryData.contractData(new xdr.ContractDataEntry({
    ...key.contractData, ext: xdr.ExtensionPoint.v0(), val: xdr.ScVal.scvContractInstance(instance),
  }));
  return {key, val: xdr.LedgerEntryData.fromXdr(val.toXdr()), liveUntilLedgerSeq: 200};
}

function vault(contract, ...strategies) {
  return entry(contract, [
    pair(vec([symbol("TotalAssets")]), u32(1)),
    pair(vec([symbol("AssetStrategySet"), u32(0)]), struct({
      address: address(1),
      strategies: vec(strategies.map(n => struct({address: address(n), paused: bool(false)}))),
    })),
  ]);
}
function strategy(n, pool, asset = 1) {
  return entry(id(n), [pair(vec([symbol("Config")]), struct({asset: address(asset), pool: address(pool)}))]);
}

function reader({meru = 3, pools = [4, 4], age = 0, network = Networks.PUBLIC, ledger = 101, extra,
  change = entries => entries} = {}) {
  const time = BigInt(Math.floor(Date.now()/1000) - age);
  const contracts = new Map([
    [vaults.Beans, extra === undefined ? vault(vaults.Beans, 2) : vault(vaults.Beans, 2, 7)], [vaults.Meru, vault(vaults.Meru, meru)],
    [id(2), strategy(2, pools[0])], [id(3), strategy(3, pools[1])],
  ]);
  return {
    async getNetwork() { return {passphrase: network}; },
    async simulateTransaction(tx) {
      assert.equal(tx.signatures.length, 0);
      const call = tx.operations[0].func.invokeContract;
      assert.equal(call.functionName.toString(), "fetch_total_managed_funds");
      const beans = Address.fromScAddress(call.contractAddress).toString() === vaults.Beans;
      const amount = n => nativeToScVal(n, {type: "i128"});
      const allocation = (n, value) => struct({strategy_address: address(n), amount: amount(value), paused: bool(false)});
      const rows = [allocation(beans ? 2 : meru, 10n)];
      if (beans && extra !== undefined) rows.push(allocation(7, extra));
      const total = amount(10n + (beans ? extra ?? 0n : 0n));
      const retval = vec([struct({asset: address(1), total_amount: total, idle_amount: amount(0n),
        invested_amount: total, strategy_allocations: vec(rows)})]);
      return {latestLedger: 100, transactionData: {}, result: {retval}};
    },
    async getLatestLedger() {
      return {sequence: 100, closeTime: String(time), headerXdr: {ledgerSeq: 100, scpValue: {closeTime: time}}};
    },
    async getLedgerEntries(...keys) {
      const entries = keys.map(key => contracts.get(Address.fromScAddress(key.contractData.contract).toString()));
      return {latestLedger: ledger, entries: change(entries).reverse()};
    },
  };
}

test("different strategies resolving to one pool share a destination", async () => {
  const result = await refreshMainnetEvidence(reader());
  assert.equal(result.status, "Both share a pool");
  assert.deepEqual(result.routes.map(r => [r.strategy, r.pool]), [[id(2), id(4)], [id(3), id(4)]]);
  assert.equal(result.routes[0].ledger, 100);
  assert.equal(result.ledger, 101);
  assert.equal(expireEvidence(result, result.checkedAt).status, result.status);
  assert.equal(expireEvidence(result, result.expiresAt).status, "Unknown");
});

test("a shared funded strategy is resolved even with another zero balance", async () => {
  const result = await refreshMainnetEvidence(reader({meru: 2, extra: 0n}));
  assert.equal(result.status, "Both share a pool");
  assert.deepEqual(result.routes.map(r => r.pool), [id(4), id(4)]);
});

test("two verified pool addresses yield Different pools", async () => {
  const result = await refreshMainnetEvidence(reader({pools: [4, 5]}));
  assert.equal(result.status, "Different pools");
  assert.deepEqual(result.routes.map(r => r.pool), [id(4), id(5)]);
});

for (const [name, options] of Object.entries({
  "stale ledger": {age: 65},
  "multiple funded strategies": {extra: 2n},
  "wrong network": {network: Networks.TESTNET},
  "inconsistent ledger": {ledger: 90},
  "missing strategy": {change: rows => rows.slice(0, -1)},
  "missing pool": {change: rows => [...rows.slice(0, -1), entry(id(3), [])]},
  "conflicting strategy data": {change: rows => [...rows.slice(0, -1), strategy(2, 5)]},
  "different asset": {change: rows => [...rows.slice(0, -1), strategy(3, 5, 6)]},
  "vault changed": {change: rows => [vault(vaults.Beans, 3), ...rows.slice(1)]},
  "ambiguous route": {change: rows => [vault(vaults.Beans, 2, 3), ...rows.slice(1)]},
  "RPC outage": {change: () => { throw new Error("offline"); }},
})) {
  test(name + " yields Unknown", async () => {
    const result = await refreshMainnetEvidence(reader(options));
    assert.equal(result.status, "Unknown");
    assert.ok(result.reason);
    assert.ok(result.checkedAt);
  });
}
