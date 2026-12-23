import {Address, BASE_FEE, Contract, Networks, StrKey, Transaction, TransactionBuilder,nativeToScVal,rpc,scValToNative,Asset,type xdr} from "@stellar/stellar-sdk";
export const VAULT = "CCLV4H7WTLJQ7ATLHBBQV2WW3OINF3FOY5XZ7VPHZO7NH3D2ZS4GFSF6";
export const NATIVE = Asset.native().contractId(Networks.TESTNET);
export const NETWORK = Networks.TESTNET;
export const rpcServer=()=>new rpc.Server("https://soroban-testnet.stellar.org",{timeout:15000});
const i128=(x:bigint)=>nativeToScVal(x,{type:"i128"});
export const hex=(data:Uint8Array)=>Array.from(data,b=>b.toString(16).padStart(2,"0")).join("");
const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));

export function depositCall(account:string, amount:bigint) {
  const amounts = nativeToScVal([i128(amount)]);
  return new Contract(VAULT).call("deposit", amounts, amounts, new Address(account).toScVal(), nativeToScVal(false));
}

export async function prepareDeposit(account:string, amount:bigint, server=rpcServer()){
  if(!StrKey.isValidEd25519PublicKey(account) || amount<=0n || amount>1_000_000n) throw new Error("Use a valid test account and between 0 and 0.1 test XLM.");
  const source=await server.getAccount(account);
  const build=(op:ReturnType<Contract["call"]>)=>new TransactionBuilder(source,{fee:BASE_FEE,networkPassphrase:NETWORK}).addOperation(op).setTimeout(90).build();
  const assets=await server.simulateTransaction(build(new Contract(VAULT).call("fetch_total_managed_funds")));
  if(!rpc.Api.isSimulationSuccess(assets)||!assets.result) throw new Error("The testnet vault’s asset could not be verified.");
  const entries=scValToNative(assets.result.retval);
  if(!Array.isArray(entries)||entries.length!==1||entries[0]?.asset!==NATIVE) throw new Error("Testnet vault does not report the expected native XLM asset.");
  // Read-only builder increments its local sequence; reload for the write envelope.
  const current=await server.getAccount(account);
  const tx=new TransactionBuilder(current,{fee:BASE_FEE,networkPassphrase:NETWORK}).addOperation(depositCall(account,amount)).setTimeout(90).build();
  const sim=await server.simulateTransaction(tx);
  if(!rpc.Api.isSimulationSuccess(sim)||!sim.result) throw new Error("Deposit simulation did not succeed. Check test XLM funding or vault availability.");
  return rpc.assembleTransaction(tx,sim).build();
}
export function checkedEnvelope(prepared:Transaction,signed:string) {
  const tx=TransactionBuilder.fromXDR(signed,NETWORK);
  if(prepared.networkPassphrase!==NETWORK||!(tx instanceof Transaction)||!tx.signatures.length||hex(tx.hash())!==hex(prepared.hash())) throw new Error("Wallet did not return the exact approved transaction.");
  return tx;
}
export function matchesTransfer(ev:xdr.ContractEvent, account:string, amount:bigint) {
  if(!ev.contractId||StrKey.encodeContract(ev.contractId.toBytes())!==NATIVE)return false;
  const body=ev.body.v0;
  const [action,from,to,asset]=body.topics.map(x=>scValToNative(x));
  const value=scValToNative(body.data);
  const actual=typeof value==="object"&&value!==null?value.amount:value;
  return ev.type.name==="contract"&&body.topics.length===4&&body.topics[1].type==="scvAddress"&&
    body.topics[2].type==="scvAddress"&&asset==="native"&&action==="transfer"&&from===account&&to===VAULT&&actual===amount;
}
export function confirmedTransfer(result:rpc.Api.GetTransactionResponse,hash:string,account:string,amount:bigint) {
  if(result.status!==rpc.Api.GetTransactionStatus.SUCCESS||result.txHash!==hash||
     !Number.isSafeInteger(result.ledger)||result.ledger<=0)throw new Error("Ledger response did not confirm the submitted hash.");
  const events=result.events?.contractEventsXdr?.flat()??[];
  const transfers=events.filter(ev=>ev.contractId&&StrKey.encodeContract(ev.contractId.toBytes())===NATIVE&&
    ev.body.v0.topics[0]&&scValToNative(ev.body.v0.topics[0])==="transfer");
  return {hash,ledger:result.ledger,verified:transfers.length===1&&matchesTransfer(transfers[0],account,amount)};
}
// Status retries only read the ledger, even if the initial send timed out.
export async function lookupDeposit(hash:string,account:string,amount:bigint,server=rpcServer()){
  const result=await server.getTransaction(hash);
  if(result.status===rpc.Api.GetTransactionStatus.FAILED){
    if(result.txHash!==hash||!Number.isSafeInteger(result.ledger)||result.ledger<=0)
      throw new Error("Ledger response did not match the submitted transaction.");
    return {hash,ledger:result.ledger,verified:false,failed:true as const};
  }
  if(result.status===rpc.Api.GetTransactionStatus.SUCCESS)
    return confirmedTransfer(result,hash,account,amount);
  return {hash,ledger:null,verified:false};
}

export class SubmissionRejected extends Error {}

export async function submitAndVerify(tx:Transaction, account:string,amount:bigint, onSubmitted:(hash:string)=>void,server=rpcServer()){
  const op=tx.operations[0];
  const expected=depositCall(account,amount).body;
  if(tx.networkPassphrase!==NETWORK||tx.source!==account||!tx.signatures.length||tx.operations.length!==1||
    op.type!=="invokeHostFunction"||op.source||expected.type!=="invokeHostFunction"||
    !op.func.equals(expected.invokeHostFunctionOp.hostFunction))throw new Error("Unexpected Testnet deposit transaction.");
  const hash=hex(tx.hash());
  const response=await server.sendTransaction(tx);
  if(response.status==="ERROR"||response.status==="TRY_AGAIN_LATER")throw new SubmissionRejected("RPC did not accept the deposit: "+response.status);
  if(response.hash!==hash) throw new Error("RPC returned a different transaction hash.");
  onSubmitted(hash);
  for(let i=0;i<24;i++){
    const result=await lookupDeposit(hash,account,amount,server);
    if(result.ledger!==null)return result;
    await delay(1800);
  }
  return {hash,ledger:null,verified:false};
}
