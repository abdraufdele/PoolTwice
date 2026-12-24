import test from "node:test";
import assert from "node:assert/strict";
import {Networks,StrKey} from "@stellar/stellar-sdk";
import {connectPublicWallet,verifyPublicWallet,publicWalletStatus} from "../lib/read-only-wallet.ts";
const a=StrKey.encodeEd25519PublicKey(new Uint8Array(32).fill(2));
const b=StrKey.encodeEd25519PublicKey(new Uint8Array(32).fill(3));
function wallet() {
 const calls=[];
 const w={
  isConnected:async()=>{calls.push("isConnected");return {isConnected:true};},
  getNetworkDetails:async()=>{calls.push("getNetworkDetails");return {networkPassphrase:Networks.PUBLIC};},
  requestAccess:async()=>{calls.push("requestAccess");return {address:a};},
  getAddress:async()=>{calls.push("getAddress");return {address:a};},
 };
 return {w,calls};
}
test("public wallet connection only reads the approved Mainnet address",async()=>{
 const {w,calls}=wallet();
 assert.equal(await connectPublicWallet(w),a);
 assert.deepEqual(calls,["isConnected","getNetworkDetails","requestAccess","getAddress","getNetworkDetails"]);
});
test("absent extension or wrong network cannot request access",async()=>{
 for(const f of [w=>w.isConnected=async()=>({isConnected:false}),w=>w.getNetworkDetails=async()=>({networkPassphrase:Networks.TESTNET})]){
   const {w,calls}=wallet();f(w);
   await assert.rejects(connectPublicWallet(w));
   assert.ok(!calls.includes("requestAccess"));
 }
});
test("denied, invalid, or changed public address cannot connect",async()=>{
 for(const f of [w=>w.requestAccess=async()=>({address:a,error:"denied"}),w=>w.requestAccess=async()=>({address:"secret"}),w=>w.getAddress=async()=>({address:b})]){
   const {w}=wallet();f(w);await assert.rejects(connectPublicWallet(w));
 }
});
test("watcher state invalidates a different account, wrong network, or unavailable wallet",()=>{
 assert.equal(publicWalletStatus(a,{address:a,networkPassphrase:Networks.PUBLIC}),"match");
 assert.equal(publicWalletStatus(a,{address:b,networkPassphrase:Networks.PUBLIC}),"account");
 assert.equal(publicWalletStatus(a,{address:a,networkPassphrase:Networks.TESTNET}),"network");
 assert.equal(publicWalletStatus(a,{address:a,networkPassphrase:Networks.PUBLIC,error:"locked"}),"unavailable");
 assert.equal(publicWalletStatus(a,{address:"",networkPassphrase:Networks.PUBLIC}),"unavailable");
});
test("pre/post verification does not request access or sign",async()=>{
 const {w,calls}=wallet();
 assert.equal(await verifyPublicWallet(w,a),"match");
 assert.deepEqual(calls,["getAddress","getNetworkDetails"]);
 w.getAddress=async()=>{throw Error("locked")};
 assert.equal(await verifyPublicWallet(w,a),"unavailable");
});
