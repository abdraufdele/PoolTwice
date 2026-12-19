import test from "node:test";
import assert from "node:assert/strict";
import {Account, Keypair, Networks, Operation, TransactionBuilder} from "@stellar/stellar-sdk";
import {checkedEnvelope} from "../lib/testnet.ts";
const key=Keypair.random(),to=Keypair.random().publicKey();
function make(n){
  return new TransactionBuilder(new Account(key.publicKey(),"42"),{fee:"100",networkPassphrase:Networks.TESTNET})
    .addOperation(Operation.payment({destination:to,asset: nativeAsset,amount:n})).setTimebounds(0,5000000000).build();
}
import {Asset} from "@stellar/stellar-sdk";
const nativeAsset=Asset.native();
test("only accepts the same approved envelope with a wallet signature",()=>{
  const approved=make("0.06"), same=make("0.06"), other=make("0.07");
  same.sign(key);other.sign(key);
  assert.doesNotThrow(()=>checkedEnvelope(approved,same.toXDR()));
  assert.throws(()=>checkedEnvelope(approved,other.toXDR()),/exact approved/);
  assert.throws(()=>checkedEnvelope(approved,approved.toXDR()),/exact approved/);
});
