import assert from "node:assert/strict";
import test from "node:test";
import {Address, Contract, Networks, nativeToScVal, scValToNative, StrKey, xdr} from "@stellar/stellar-sdk";
import {demoAccount, expireDeposit, simulateDeposit, usdcId} from "../lib/deposit.ts";
import {readShares,vaults} from "../lib/mainnet.ts";
import {simulateAccount} from "../lib/account-evidence.ts";
import {accountIntent,evaluateAccountEvidence} from "../lib/account.ts";
import {simulatePortfolio, evaluatePortfolio} from "../lib/portfolio.ts";

const vault = vaults.Meru;
const strategy = "CDB2WMKQQNVZMEBY7Q7GZ5C7E7IAFSNMZ7GGVD6WKTCEWK7XOIAVZSAP";
const unused = "CCSRX5E4337QMCMC3KO3RDFYI57T5NZV5XB3W3TWE4USCASKGL5URKJL";
const pool = "CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD";
const assetName = "USDC:GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN";
const amount = 10_000_000_000n;
const shares = 9_157_204_931n;
const {scvVec: vec, scvSymbol: sym, scvBool: bool, scvU32: u32} = xdr.ScVal;
const addr = id => new Address(id).toScVal();
const int = n => nativeToScVal(n, {type: "i128"});
const pair = (key, val) => new xdr.ScMapEntry({key, val});
const map = fields => xdr.ScVal.scvMap(Object.entries(fields).map(([k,v]) => pair(sym(k), v)));
const row = (id, n) => map({strategy_address: addr(id), amount: int(n), paused: bool(false)});
const event = (id, topics, data) => ({inSuccessfulContractCall: true, event: {
  type: xdr.ContractEventType.contract, contractId: {toBytes: () => StrKey.decodeContract(id)},
  body: {v0: {topics, data}},
}});
const transfer = (from, to, n) => event(usdcId, [sym("transfer"), addr(from), addr(to), nativeToScVal(assetName)], int(n));
const invocation = (call, ...subInvocations) => ({
  function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(call), subInvocations,
});

// Rebuild the supported return and event shapes observed at ledger 66,129,995.
function simulation(call, options) {
  const owner=options.owner??demoAccount;
  const total = 54_661_257_102_959n;
  const supplied = amount - (options.refund ?? 0n);
  const funds = map({asset: addr(usdcId), total_amount: int(total), idle_amount: int(0n),
    invested_amount: int(options.invested ?? total),
    strategy_allocations: vec([row(strategy, total), row(unused, 0n)])});
  const deposit = map({amounts: vec([int(amount)]), depositor: addr(options.depositor ?? owner),
    df_tokens_minted: int(shares), total_managed_funds_before: vec([funds]),
    total_supply_before: int(options.supply ?? 50_054_433_312_822n)});
  const allocation = map({asset: addr(options.asset ?? usdcId),
    strategy_allocations: vec([row(strategy, options.allocated ?? amount), xdr.ScVal.scvVoid()])});
  const retval = vec([vec([int(options.returned ?? amount)]), int(options.minted ?? shares),
    options.unsupported || options.idle ? xdr.ScVal.scvVoid() : vec([allocation])]);
  const events = [
    transfer(owner, vault, amount),
    event(vault, [sym("mint"), addr(vault), addr(owner)], int(shares)),
    event(vault, [nativeToScVal("DeFindexVault"), sym("deposit")], deposit),
    transfer(vault, strategy, amount),
    event(pool, [sym("supply"), addr(usdcId), addr(strategy)], vec([int(supplied), int(1n)])),
    transfer(strategy, pool, options.transferred ?? supplied),
    event(strategy, [nativeToScVal("BlendStrategy"), sym("deposit")], map({amount: int(supplied), from: addr(vault)})),
  ];
  if (options.idle && !options.unexpectedTransfers) events.splice(3);
  if (options.refund && !options.missingRefund) events.push(transfer(strategy, vault, options.refund));
  if (options.reverted) events[2].inSuccessfulContractCall = false;
  if (options.duplicate) events.push(events[2]);
  const payment = new Contract(usdcId).call("transfer", addr(owner), addr(vault), int(amount));
  const root = options.wrongIntent ? new Contract(vault).call("deposit", ...call.args.slice(0,3), bool(false))
    .body.invokeHostFunctionOp.hostFunction.invokeContract : call;
  const auth = [{credentials: {type: "sorobanCredentialsSourceAccount"},
    rootInvocation: invocation(root, invocation(payment.body.invokeHostFunctionOp.hostFunction.invokeContract))}];
  return {latestLedger: 101, transactionData: {}, events, result: {retval, auth}, ...options.response};
}

function instance(id, storage, lastModifiedLedgerSeq) {
  const key = new Contract(id).getFootprint();
  return {key, lastModifiedLedgerSeq, liveUntilLedgerSeq: 200,
    val: {type: "contractData", contractData: {...key.contractData, val: {type: "scvContractInstance", instance: {storage}}}}};
}

function reader(options = {}) {
  return {
    async getNetwork() {return {passphrase: options.network ?? Networks.PUBLIC};},
    async getHealth() {return {status: "healthy", latestLedger: 100,
      latestLedgerCloseTime: String(Math.floor(Date.now()/1000) - (options.age ?? 0))};},
    async getLedgerEntries(...keys) {
      if (keys[0].type === "account") {
        const {accountId} = keys[0].account;
        return {latestLedger: 100, entries: [
          {key: keys[0], lastModifiedLedgerSeq: 90, val: {type: "account", account: {accountId, seqNum: 45n}}},
          {key: keys[1], lastModifiedLedgerSeq: 90, val: {type: "trustline", trustLine: {
            accountId, asset: keys[1].trustLine.asset, flags: 1, balance: amount,
            ext: {type: "v1", v1: {liabilities: {selling: options.reserved ?? 0n}}},
          }}},
        ]};
      }
      const beans = keys[0].equals(new Contract(vaults.Beans).getFootprint());
      const config = [pair(vec([sym("TotalAssets")]), u32(1)),
          pair(vec([sym("AssetStrategySet"), u32(0)]), map({address: addr(usdcId),
            strategies: vec([strategy, unused].map(id => map({address: addr(id), paused: bool(false)})))}))];
      if (beans && !options.missingSupply) config.push(pair(vec([sym("TotalSupply")]), int(amount * 2n)));
      if (!beans && options.owner) config.push(pair(vec([sym("TotalSupply")]), int(options.supply??50_054_433_312_822n)));
      return {latestLedger: options.configLedger ?? 102, entries: [
        instance(beans ? vaults.Beans : vault, config, beans ? options.beansModified ?? 90 : 90),
        instance(strategy, [pair(vec([sym("Config")]), map({asset: addr(usdcId), pool: addr(options.pool ?? pool)}))],
          options.modified ?? 90),
      ]};
    },
    async simulateTransaction(tx) {
      assert.equal(tx.networkPassphrase, Networks.PUBLIC);
      assert.equal(tx.signatures.length, 0);
      assert.equal(tx.operations.length, 1);
      const call = tx.operations[0].func.invokeContract;
      const target=Address.fromScAddress(call.contractAddress).toString();
      if (call.functionName.toString()==="balance") {
        assert.equal(tx.source,options.owner);
        assert.deepEqual(call.args.map(scValToNative),[options.owner]);
        if(options.failShare===target) return {latestLedger:101,error:"not available"};
        return {latestLedger:100,transactionData:{},result:{retval:int(target===vaults.Beans?options.beansOwned:options.meruOwned),auth:[]}};
      }
      if (target === vaults.Beans) {
        assert.equal(call.functionName.toString(), "fetch_total_managed_funds");
        const retval = vec([map({asset: addr(usdcId), total_amount: int(amount * 2n), idle_amount: int(0n),
          invested_amount: int(amount * 2n), strategy_allocations: vec([row(strategy, amount * 2n), row(unused, 0n)])})]);
        return {latestLedger: 101, transactionData: {}, result: {retval,auth:[]}};
      }
      assert.equal(tx.source, options.owner??demoAccount);
      assert.equal(tx.sequence, "46");
      assert.equal(Address.fromScAddress(call.contractAddress).toString(), vault);
      assert.equal(call.functionName.toString(), "deposit");
      assert.deepEqual(call.args.map(x => scValToNative(x)), [[amount], [amount], options.owner??demoAccount, !options.idle]);
      return simulation(call, options);
    },
  };
}

test("unsigned Beans holdings and exact Meru deposit feed the cap decision together", async () => {
  const evidence = await simulatePortfolio(amount, true, reader());
  const result = evaluatePortfolio(evidence, amount, true, 8000n);
  assert.equal(result.status, "over", result.reason);
  assert.equal(result.candidate, 6_000_000_000n);
});

test("idle simulation accepts only a matching void allocation and no downstream transfers", async () => {
  const evidence = await simulatePortfolio(amount, false, reader({idle: true}));
  const result = evaluatePortfolio(evidence, amount, false, 8000n);
  assert.equal(result.status, "over", result.reason);
  assert.equal(evidence.deposit.supplied, 0n);
  assert.ok(result.after > result.before && result.after < amount * 2n);
  const conflict = await simulateDeposit(amount, reader({idle: true, unexpectedTransfers: true}), false);
  assert.equal(conflict.status, "Unknown");
});

test("incomplete or changed Beans supply withholds the verdict while retaining P1 evidence", async () => {
  for (const options of [{missingSupply: true}, {beansModified: 102}]) {
    const evidence = await simulatePortfolio(amount, true, reader(options));
    assert.equal(evidence.deposit.status, "Simulated");
    assert.equal(evaluatePortfolio(evidence, amount, true, 8000n).status, "unknown");
  }
});

test("exact unsigned Meru intent reconciles shares, route, transfers and distinct ledger reads", async () => {
  const result = await simulateDeposit(amount, reader());
  assert.equal(result.status, "Simulated", result.reason);
  assert.deepEqual(result.intent, {network: Networks.PUBLIC, asset: usdcId, vault, source: demoAccount,
    depositor: demoAccount, amount, minimum: amount, invest: true});
  assert.deepEqual([result.strategy, result.pool, result.shares, result.supplied], [strategy, pool, shares, amount]);
  assert.deepEqual([result.accountLedger, result.ledger, result.configLedger], [100, 101, 102]);
  assert.ok(result.checkedAt < result.expiresAt);
  const expired = expireDeposit(result, result.expiresAt);
  assert.equal(expired.status, "Unknown");
  assert.equal(expired.pool, undefined);
});

test("the pool amount excludes an evidenced one-unit return to the vault", async () => {
  const result = await simulateDeposit(amount, reader({refund: 1n}));
  assert.equal(result.supplied, amount - 1n);
});

for (const [name, options] of Object.entries({
  "wrong network": {network: Networks.TESTNET}, "stale time": {age: 61},
  "insufficient spendable balance": {reserved: 1n}, "out-of-range ledger": {configLedger: 104},
  "changed configuration": {modified: 102}, "wrong invest flag": {wrongIntent: true},
  "different returned amount": {returned: amount - 1n}, "zero shares": {minted: 0n},
  "wrong depositor": {depositor: vault}, "conflicting vault totals": {invested: 0n},
  "inconsistent share price": {supply: 1n}, "missing allocation": {unsupported: true},
  "wrong asset": {asset: unused}, "partial allocation": {allocated: amount - 1n},
  "different configured pool": {pool: vaults.Beans}, "transfer mismatch": {transferred: 1n},
  "unexplained difference": {refund: 1n, missingRefund: true}, "reverted event": {reverted: true},
  "duplicate event": {duplicate: true}, "missing events": {response: {events: []}},
  "failed simulation": {response: {error: "failed"}}, "malformed restoration": {response: {restorePreamble: {}}},
  "restore required": {response: {restorePreamble: {transactionData: {}}}},
})) {
  test(`deposit rejects ${name}`, async () => {
    const result = await simulateDeposit(amount, reader(options));
    assert.equal(result.status, "Unknown");
    assert.ok(result.reason);
    assert.equal(result.pool, undefined);
  });
}


test("actual non-demo public account is bound to both share getters, funded source, deposit and USDC transfer",async()=>{
 const owner=StrKey.encodeEd25519PublicKey(new Uint8Array(32).fill(9));
 const fixture=reader({owner,beansOwned:4_000_000_000n,meruOwned:2_000_000_000n});
 const intent=accountIntent(owner,amount,true,8000n);
 const result=await simulateAccount(intent,fixture);
 assert.equal(result.deposit.status,"Simulated",result.deposit.reason);
 assert.equal(result.deposit.intent.source,owner);
 assert.equal(result.deposit.funding.owner,owner);
 assert.equal(result.portfolio.beans.owned,4_000_000_000n);
 assert.equal(result.portfolio.meru.owned,2_000_000_000n);
 assert.equal(result.portfolio.available,amount);
 assert.notEqual(evaluateAccountEvidence(result,intent).status,"unknown");
});
test("verified zero getter response is distinct from unavailable ownership",async()=>{
 const owner=StrKey.encodeEd25519PublicKey(new Uint8Array(32).fill(9));
 const fixture=reader({owner,beansOwned:0n,meruOwned:0n});
 assert.equal((await readShares(fixture,"Beans",owner)).units,0n);
 const failed=reader({owner,beansOwned:0n,meruOwned:0n,failShare:vaults.Meru});
 await assert.rejects(readShares(failed,"Meru",owner),/verify the Meru share balance/);
 const intent=accountIntent(owner,amount,true,8000n),result=await simulateAccount(intent,failed);
 assert.equal(evaluateAccountEvidence(result,intent).status,"unknown");
});
