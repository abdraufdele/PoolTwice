import test from "node:test";
import assert from "node:assert/strict";
import {Address, Contract, Networks, SorobanDataBuilder, StrKey, nativeToScVal, scValToNative, xdr} from "@stellar/stellar-sdk";
import {UNIT, units} from "../lib/decision.ts";
import {testnetSigningEligibility} from "../lib/earn.ts";
import {confirmedTransfer, lookupDeposit, NATIVE, NETWORK, VAULT} from "../lib/testnet.ts";
import {readTestPosition, simulateTestDeposit} from "../lib/testnet-evidence.ts";
import {concentration, secondsLeft, TestnetProtection, testIntent} from "../lib/testnet-protection.ts";

const account = StrKey.encodeEd25519PublicKey(new Uint8Array(32).fill(5));
const amount = units("80"), cap = units("50");
const intent = testIntent(account, amount, cap);
const {scvVec: vec, scvSymbol: sym} = xdr.ScVal;
const addr = id => new Address(id).toScVal();
const int = n => nativeToScVal(n,{type:"i128"});
const map = fields => xdr.ScVal.scvMap(Object.entries(fields).map(([k,val]) => new xdr.ScMapEntry({key:sym(k),val})));
const event = (id, topics, data) => ({inSuccessfulContractCall:true, event:{
  type:xdr.ContractEventType.contract, contractId:{toBytes:()=>StrKey.decodeContract(id)}, body:{v0:{topics,data}},
}});
const transfer = (n, to = VAULT) => event(NATIVE,[sym("transfer"),addr(account),addr(to),nativeToScVal("native")],int(n));
const invoke = (call, ...subInvocations) => new xdr.SorobanAuthorizedInvocation({
  function:xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(call),subInvocations,
});

// 100 liquid XLM, 20 XLM already in the vault, 0.01 maximum fee.
function reader(options = {}) {
  const calls = [];
  const total = units("200");
  const funds = vec([map({asset:addr(options.asset ?? NATIVE),total_amount:int(total),idle_amount:int(total),
    invested_amount:int(0n),strategy_allocations:vec([])})]);
  return {
    calls,
    async getNetwork() {return {passphrase:options.network ?? NETWORK};},
    async getLatestLedger() {
      const time = BigInt(Math.floor(Date.now()/1000) - (options.age ?? 0));
      return {sequence:100, closeTime:String(time), headerXdr:{ledgerSeq:100, scpValue:{closeTime:time}, baseReserve:5000000}};
    },
    async getLedgerEntries(key) {
      return {latestLedger:100,entries:[{key,lastModifiedLedgerSeq:99,val:{type:"account",account:{
        accountId:key.account.accountId,seqNum:options.sequence ?? 15n,balance:units("104"),numSubEntries:2,
        ext:{type:"v1",v1:{liabilities:{selling:units("1.5")},ext:{type:"v2",v2:{numSponsoring:2,numSponsored:1}}}},
      }}}]};
    },
    async simulateTransaction(tx) {
      assert.equal(tx.signatures.length,0);
      assert.equal(tx.networkPassphrase,NETWORK);
      assert.equal(tx.source,account);
      const call=tx.operations[0].func.invokeContract;
      assert.equal(Address.fromScAddress(call.contractAddress).toString(),VAULT);
      const method=call.functionName.toString();
      const data=new SorobanDataBuilder().setResourceFee("99900");
      const response=(retval,auth=[],events=[])=>({_parsed:true,transactionData:data,minResourceFee:"99900",
        latestLedger:options.ledger ?? 101,events,result:{retval,auth}});
      if(method==="balance") {
        assert.equal(scValToNative(call.args[0]),account);
        return response(int(options.owned ?? units("20")));
      }
      if(method==="fetch_total_managed_funds") return response(funds);
      if(method==="total_supply") return response(int(total));
      assert.equal(method,"deposit");
      const n=scValToNative(call.args[0])[0];
      calls.push(n);
      assert.deepEqual(call.args.map(v=>scValToNative(v)),[[n],[n],account,false]);
      if(options.failSecond && calls.length===2) return {error:"failed"};
      const child=new Contract(NATIVE).call("transfer",addr(account),addr(VAULT),int(n));
      const auth=new xdr.SorobanAuthorizationEntry({
        credentials:xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
        rootInvocation:invoke(call,invoke(child.body.invokeHostFunctionOp.hostFunction.invokeContract)),
      });
      const events=[transfer(n + (options.delta ?? 0n)),event(VAULT,[sym("mint"),addr(VAULT),addr(account)],int(n)),
        event(VAULT,[nativeToScVal("DeFindexVault"),sym("deposit")],map({
          amounts:vec([int(n)]),depositor:addr(account),df_tokens_minted:int(n),
          total_supply_before:int(total),total_managed_funds_before:funds,
        }))];
      return response(vec([vec([int(n)]),int(n),xdr.ScVal.scvVoid()]),[auth],events);
    },
  };
}

const simulation = server => (a,n) => simulateTestDeposit(a,n,server);

test("Earn signing eligibility requires a fresh selected Testnet intent in the same session", async t => {
  t.mock.timers.enable({apis:["Date"],now:1800000000000});
  const flow = new TestnetProtection();
  const pair = await flow.check(intent,simulation(reader()));
  assert.equal(testnetSigningEligibility(flow,pair,intent).canSign,false);
  const chosen = flow.useSmaller(pair,intent);
  const current = pair.revised.intent;
  const eligible = testnetSigningEligibility(flow,chosen,current);
  assert.equal(eligible.canSign,true);
  assert.equal(eligible.expiresAt,Date.now()+60000);
  assert.equal(testnetSigningEligibility(flow,chosen,intent).canSign,false);
  assert.equal(testnetSigningEligibility(new TestnetProtection(),chosen,current).canSign,false);
  t.mock.timers.tick(60000);
  assert.equal(testnetSigningEligibility(flow,chosen,current).canSign,false);
});

test("real units, reserves, existing shares and fees determine a separately simulated Testnet approval",async()=>{
  const flow=new TestnetProtection(), server=reader();
  const run=await flow.check(intent,simulation(server));
  assert.equal(run.original.decision?.status,"over",run.original.reason);
  assert.equal(run.original.evidence.reserve,units("2.5"));
  assert.equal(run.original.evidence.available,units("100"));
  assert.equal(run.original.decision.before,units("20"));
  assert.equal(run.original.decision.after,units("100"));
  assert.deepEqual(server.calls,[amount,units("39.995")]);
  assert.equal(run.revised.decision.status,"pass");
  assert.equal(run.revised.decision.afterPercent,cap);
  assert.equal(flow.approved(run,intent),undefined);
  await assert.rejects(flow.recheck(run,intent),/No fresh/);
  const chosen=flow.useSmaller(run,intent);
  const active=run.revised.intent;
  assert.equal(flow.approved(chosen,intent),undefined);
  assert.equal(flow.approved(chosen,active).evidence.amount,units("39.995"));
  const prepared=await flow.recheck(chosen,active,a=>readTestPosition(a,server));
  assert.equal(prepared.toXDR(),run.revised.evidence.unsigned);
  assert.equal(prepared.signatures.length,0);
  assert.throws(()=>flow.signedTransaction(chosen,active,prepared.toXDR()),/exact approved/);
  flow.clear();
  assert.equal(flow.approved(chosen,active),undefined);
});

test("one stroop over the exact cap blocks, including when the percentage display is unchanged",async()=>{
  const e=await simulateTestDeposit(account,units("39.995")+1n,reader());
  assert.equal(concentration(e,cap).status,"over");
  assert.equal(concentration(e,cap).afterPercent,cap);
  assert.equal(concentration(e,0n).candidate,null);
  assert.equal(concentration(e,100n*UNIT).status,"pass");
});

test("a passing original is bound to the account, asset, network, transaction and policy",async()=>{
  const flow=new TestnetProtection();
  const good=testIntent(account,units("1"),cap);
  const run=await flow.check(good,simulation(reader()));
  assert.ok(flow.approved(run,good));
  assert.equal(run.revised,undefined);
  for(const change of [{account:VAULT},{amount:1n},{minimum:1n},{vault:NATIVE},{network:Networks.PUBLIC},
    {asset:VAULT},{invest:true},{cap:cap+1n},{policy:"other"}]) {
    assert.equal(flow.approved(run,{...good,...change}),undefined);
  }
  const forged=await flow.check(good,async()=>({...run.original.evidence,hash:"wrong"}));
  assert.equal(flow.approved(forged,good),undefined);
  assert.equal(flow.approved(run,good),undefined);
});

test("failed candidate, stale or conflicting evidence never unlocks signing",async()=>{
  for(const options of [{failSecond:true},{asset:VAULT},{network:Networks.PUBLIC},{age:61},{ledger:105},{delta:1n}]) {
    const flow=new TestnetProtection();
    const run=await flow.check(intent,simulation(reader(options)));
    assert.equal(flow.approved(run,intent),undefined);
    assert.equal(flow.useSmaller(run,intent),undefined);
    assert.ok((run.revised ?? run.original).reason);
  }
});

test("expiry and position changes revoke the approval before submission",async t=>{
  t.mock.timers.enable({apis:["Date"],now:1800000000000});
  const flow=new TestnetProtection(), good=testIntent(account,units("1"),cap);
  const run=await flow.check(good,simulation(reader()));
  assert.ok(flow.approved(run,good));
  t.mock.timers.tick(60000);
  assert.equal(flow.approved(run,good),undefined);
  for(const change of [{sequence:16n},{owned:1n}]) {
    const next=await flow.check(good,simulation(reader()));
    await assert.rejects(flow.recheck(next,good,a=>readTestPosition(a,reader(change))),/changed/);
    assert.equal(flow.approved(next,good),undefined);
  }
});

test("only ledger success with the submitted hash and one exact native transfer verifies",()=>{
  const result={status:"SUCCESS",txHash:"abc",ledger:102,events:{contractEventsXdr:[[transfer(amount).event]]}};
  assert.equal(confirmedTransfer(result,"abc",account,amount).verified,true);
  assert.throws(()=>confirmedTransfer(result,"other",account,amount));
  assert.throws(()=>confirmedTransfer({...result,status:"NOT_FOUND"},"abc",account,amount));
  for(const events of [[],[transfer(amount-1n).event],[transfer(amount,NATIVE).event],
    [transfer(amount).event,transfer(amount).event]]){
    assert.equal(confirmedTransfer({...result,events:{contractEventsXdr:[events]}},"abc",account,amount).verified,false);
  }
});

const wallet = {address:account, networkPassphrase:NETWORK};
const small = testIntent(account,units("1"),cap);

test("a selected resize keeps its exact amount on expiry and needs a fresh unsigned preparation",async t=>{
  t.mock.timers.enable({apis:["Date"],now:1800000000000});
  const flow=new TestnetProtection(), server=reader();
  const pair=await flow.check(intent,async(a,n)=>{
    if(n!==amount) t.mock.timers.tick(3000);
    return simulateTestDeposit(a,n,server);
  });
  const selected=flow.useSmaller(pair,intent);
  const chosen=pair.revised.intent;
  assert.equal(secondsLeft(selected),57);
  t.mock.timers.tick(56999);
  assert.equal(secondsLeft(selected),1);
  t.mock.timers.tick(1);
  assert.equal(secondsLeft(selected),0);
  assert.equal(flow.approved(selected,chosen),undefined);
  await assert.rejects(flow.prepareSigning(selected,chosen,async()=>assert.fail()),/expired/);
  const retry=await flow.check(chosen,simulation(server));
  assert.deepEqual(server.calls,[amount,units("39.995"),units("39.995")]);
  assert.equal(secondsLeft(retry),60);
  assert.notEqual(retry.original.evidence.hash,pair.revised.evidence.hash);
  const prepared=await flow.prepareSigning(retry,chosen,async expected=>{
    assert.equal(flow.observeWallet(expected,wallet),"match");
    return wallet;
  },a=>readTestPosition(a,server));
  assert.equal(prepared.wallet,wallet);
  assert.equal(prepared.transaction.toXDR(),retry.original.evidence.unsigned);
  assert.equal(prepared.transaction.signatures.length,0);
  assert.equal(flow.approved(selected,chosen),undefined);
});

test("temporary Varial errors and partial replies revoke approval without reporting a switch",async()=>{
  const flow=new TestnetProtection();
  for(const state of [{address:"",networkPassphrase:"",error:{message:"timeout"}},{},{address:account},
    {networkPassphrase:NETWORK},{...wallet,error:{message:"unavailable"}}]) {
    const check=await flow.check(small,simulation(reader()));
    assert.equal(flow.observeWallet(account,state),"unavailable");
    assert.equal(flow.observeWallet(account,wallet),"match");
    assert.equal(flow.approved(check,small),undefined);
  }
});

test("actual account or network changes interrupt preparation even after switching back",async()=>{
  const other=StrKey.encodeEd25519PublicKey(new Uint8Array(32).fill(6));
  for(const [status,state] of [["account",{...wallet,address:other}],["network",{...wallet,networkPassphrase:Networks.PUBLIC}]]) {
    const flow=new TestnetProtection(), server=reader();
    const check=await flow.check(small,simulation(server));
    await assert.rejects(flow.prepareSigning(check,small,async()=>{
      assert.equal(flow.observeWallet(account,state),status);
      assert.equal(flow.observeWallet(account,wallet),"match");
      return wallet;
    },a=>readTestPosition(a,server)),/No fresh/);
    assert.equal(flow.approved(check,small),undefined);
  }
});

test("expiry during a wallet read or open prompt stops the handoff even without a timer callback",async t=>{
  t.mock.timers.enable({apis:["Date"],now:1800000000000});
  const flow=new TestnetProtection(), server=reader(), read=a=>readTestPosition(a,server);
  const first=await flow.check(small,simulation(server));
  await assert.rejects(flow.prepareSigning(first,small,async()=>{
    t.mock.timers.tick(60000);
    return wallet;
  },read),/expired/);
  const next=await flow.check(small,simulation(server));
  await flow.prepareSigning(next,small,async()=>wallet,read);
  t.mock.timers.tick(60000);
  assert.throws(()=>flow.requireApproval(next,small),/expired.*Nothing was submitted.*Re-simulate/);
  assert.throws(()=>flow.signedTransaction(next,small,"never decoded"),/expired/);
  assert.equal(flow.approved(next,small),undefined);
});

test("pending status retries only read the same hash and verify the confirmed transfer",async()=>{
  let reads=0;
  const server={async getTransaction(hash){
    assert.equal(hash,"abc");
    return ++reads===1 ? {status:"NOT_FOUND"} :
      {status:"SUCCESS",txHash:hash,ledger:103,events:{contractEventsXdr:[[transfer(amount).event]]}};
  }};
  assert.equal((await lookupDeposit("abc",account,amount,server)).ledger,null);
  assert.deepEqual(await lookupDeposit("abc",account,amount,server),{hash:"abc",ledger:103,verified:true});
  assert.equal(reads,2);
});
