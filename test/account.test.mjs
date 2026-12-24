import test from "node:test";
import assert from "node:assert/strict";
import {Networks,StrKey} from "@stellar/stellar-sdk";
import {units} from "../lib/decision.ts";
import {demoAccount,usdcId} from "../lib/deposit.ts";
import {vaults} from "../lib/mainnet.ts";
import {AccountProtection,accountIntent,evaluateAccountEvidence,compatibleAccount} from "../lib/account.ts";

const u=n=>units(String(n));
const full=u(1000), smaller=u(600);
const id=n=>StrKey.encodeContract(new Uint8Array(32).fill(n));
const alternate=StrKey.encodeEd25519PublicKey(new Uint8Array(32).fill(9));
const base=accountIntent(demoAccount,full,true,8000n);
function evidence(intent,ledger=100) {
 const now=Date.now();
 const v=(vault,owned,strategy)=>({vault,owned,strategy,pool:id(3),total:full,supply:full,invested:full,idle:0n,allocationLedger:ledger,configLedger:ledger,ownedLedger:ledger});
 return {deposit:{status:"Simulated",intent:{network:Networks.PUBLIC,asset:usdcId,vault:vaults.Meru,source:intent.account,depositor:intent.account,
  amount:intent.amount,minimum:intent.amount,invest:intent.invest},checkedAt:now,expiresAt:now+45000,ledger,configLedger:ledger,accountLedger:ledger,
  referenceLedger:ledger,strategy:id(2),pool:id(3),shares:intent.amount,supplied:intent.invest?intent.amount:0n,
  supplyBefore:full,totalBefore:full,idleBefore:0n,investedBefore:full,
  funding:{owner:intent.account,sequence:1n,available:full,balance:full,selling:0n}},
  portfolio:{account:intent.account,network:Networks.PUBLIC,asset:usdcId,available:full,balance:full,selling:0n,sequence:1n,cashLedger:ledger,
  beans:v(vaults.Beans,u(600),id(1)),meru:v(vaults.Meru,u(400),id(2))}};
}

test("exact real account and both positions bind the original and independently resized request",async()=>{
 const calls=[];const api=new AccountProtection(async intent=>{calls.push(intent);return evidence(intent,100+calls.length)});
 const first=await api.check(base);
 assert.deepEqual(calls.map(x=>[x.account,x.amount]),[[demoAccount,full],[demoAccount,smaller]]);
 assert.equal(first.verdict,"over");assert.equal(first.canSign,false);assert.equal(first.canUseSmaller,true);assert.equal(first.eligibleAmount,null);
 assert.equal(first.revised.decision.status,"pass");
 // Caller display mutations must not confer approval or change exact selected amount.
 first.revised.decision.candidate=123n;first.revised.evidence.portfolio.available=0n;
 const chosen=api.useSmaller(first,base);
 assert.equal(chosen.verdict,"pass");assert.equal(chosen.eligibleAmount,smaller);assert.equal(chosen.canSign,false);
 assert.equal(api.review(accountIntent(demoAccount,smaller,true,8000n)).eligibleAmount,smaller);
 assert.equal(api.review(accountIntent(alternate,smaller,true,8000n)).verdict,"unknown");
});
test("account, asset, trustline availability and vault evidence must match",()=>{
 for(const modify of [
  e=>e.portfolio.account=alternate,e=>e.portfolio.asset=id(7),e=>e.portfolio.available=full-1n,
  e=>e.deposit.intent.depositor=alternate,e=>e.portfolio.beans.owned=undefined,e=>e.portfolio.meru=null,
  e=>e.portfolio.beans.strategy=e.portfolio.beans.pool,e=>e.portfolio.meru.supply=full+1n,
  e=>e.portfolio.meru.ownedLedger+=3,e=>e.deposit.expiresAt=Date.now()-1]){
   const e=evidence(base);modify(e);assert.equal(evaluateAccountEvidence(e,base).status,"unknown");
 }
 assert.equal(evaluateAccountEvidence(evidence(base),base).status,"over");
});
test("changed and stale position snapshots invalidate the smaller candidate",async()=>{
 let count=0;
 const api=new AccountProtection(async intent=>{const e=evidence(intent,101+count++);if(count===2){e.portfolio.beans.owned-=1n;}return e;});
 const result=await api.check(base);assert.equal(result.verdict,"over");assert.equal(result.canUseSmaller,false);
 assert.equal(result.revised.decision.status,"unknown");assert.equal(api.useSmaller(result,base).eligibleAmount,null);
 const x=evidence(base,101),y=evidence(accountIntent(demoAccount,smaller,true,8000n),100);
 assert.equal(compatibleAccount(x,y),false);
});
test("expiry and superseded checks withhold all approval",async t=>{
 t.mock.timers.enable({apis:["Date"],now:1800000000000});
 const api=new AccountProtection(async intent=>evidence(intent));
 const first=await api.check(base);assert.equal(first.canUseSmaller,true);
 t.mock.timers.tick(45000); assert.equal(api.useSmaller(first,base).canSign,false);
 assert.equal(api.review(base).verdict,"unknown");
 const gate=Promise.withResolvers();
 const lateApi=new AccountProtection(async intent=>{await gate.promise;return evidence(intent)});
 const late=lateApi.check(base);lateApi.clear();gate.resolve();
 assert.equal(await late,undefined);
});
test("unsupported intents never read the network and failed reads remain unknown",async()=>{
 let calls=0;let api=new AccountProtection(async intent=>{calls++;throw Error("read failed");});
 for(const i of [
 {...base,account:"seed"}, {...base,network:Networks.TESTNET},{...base,asset:id(8)},
 {...base,vault:vaults.Beans},{...base,amount:0n},{...base,minimum:1n},{...base,cap:10001n}]){
   assert.equal((await api.check(i)).verdict,"unknown");
 }
 assert.equal(calls,0);
 const result=await api.check(base);assert.equal(result.verdict,"unknown");assert.equal(result.canUseSmaller,false);assert.equal(result.canSign,false);
});

test("expired account proof stays display-only while active authority is revoked",async t=>{
 const {expiredAccountEvidence}=await import("../lib/account-history.ts");
 t.mock.timers.enable({apis:["Date"],now:1800000000000});
 const api=new AccountProtection(async intent=>evidence(intent));
 const initial=await api.check(base);
 assert.equal(expiredAccountEvidence(initial),undefined);
 const chosen=api.useSmaller(initial,base);
 assert.equal(chosen.eligibleAmount,smaller);
 t.mock.timers.tick(45000);
 const history=expiredAccountEvidence(chosen);
 assert.equal(history.kind,"expired"); assert.equal(history.selectedAtCheck,true);
 assert.equal(history.original.decision.status,"over");assert.equal(history.revised.decision.status,"pass");
 assert.equal(history.original.decision.candidate,null);
 assert.equal("eligibleAmount" in history,false);assert.equal("canUseSmaller" in history,false);assert.equal("canSign" in history,false);
 const expired=api.review(chosen.intent);
 assert.equal(expired.verdict,"unknown");assert.equal(expired.eligibleAmount,null);assert.equal(expired.canUseSmaller,false);assert.equal(expired.canSign,false);
 assert.equal(api.useSmaller(chosen,chosen.intent).eligibleAmount,null);
 assert.equal(expiredAccountEvidence(expired),undefined);
 api.clear();assert.equal(api.review(chosen.intent).verdict,"unknown");
});

test("actual account temporal retry replaces both snapshots and retains the exact account", async ()=>{
 const calls=[];
 const api=new AccountProtection(async intent=>{
   calls.push(intent);
   const e=evidence(intent,100+calls.length);
   if(calls.length===2)e.portfolio.beans.ownedLedger+=3;
   return e;
 });
 const result=await api.check(base);
 assert.deepEqual(calls.map(i=>[i.account,i.amount]),[[demoAccount,full],[demoAccount,smaller],[demoAccount,full],[demoAccount,smaller]]);
 assert.equal(result.original.evidence.deposit.ledger,103);
 assert.equal(result.revised.evidence.deposit.ledger,104);
 assert.equal(result.canUseSmaller,true);
 assert.equal(api.useSmaller(result,base).eligibleAmount,smaller);
});
test("actual account persistent temporal failure stays unknown after three attempts",async()=>{
 let calls=0;
 const api=new AccountProtection(async intent=>{
   calls++; const e=evidence(intent);e.deposit.configLedger+=4;return e;
 });
 const result=await api.check(base);
 assert.equal(calls,3);assert.equal(result.verdict,"unknown");
 assert.equal(result.canUseSmaller,false);assert.equal(result.eligibleAmount,null);assert.equal(result.canSign,false);
});
