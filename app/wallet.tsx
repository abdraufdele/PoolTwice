"use client";
import {useState,useRef} from "react";
import {format} from "../lib/decision";
type Receipt={hash:string,ledger:number|null,verified:boolean};
export function WalletDemo({amount}:{amount:bigint|null}){
  const latest=useRef(amount);latest.current=amount;
  const lock=useRef(false);
  const [busy,setBusy]=useState(false),[note,setNote]=useState(""),[receipt,setReceipt]=useState<Receipt|null>(null);
  const [hash,setHash]=useState("");
  const [deposit,setDeposit]=useState<bigint|null>(null);
  async function pay(){
    if(amount===null||lock.current)return;
    lock.current=true;setBusy(true);setReceipt(null);setHash("");setDeposit(amount);
    try {
      const wallet=await import("@stellar/freighter-api");
      const chain=await import("../lib/testnet");
      const connection=await wallet.isConnected();
      if(!connection.isConnected)throw new Error("Open this in a desktop browser with the Varial wallet extension installed.");
      const net=await wallet.getNetworkDetails();
      if(net.error||net.networkPassphrase!==chain.NETWORK)throw new Error("Switch Varial to Stellar Testnet first.");
      const connected=await wallet.requestAccess();
      if(connected.error||!connected.address)throw new Error("Wallet connection was not approved.");
      setNote("Simulating testnet deposit…");
      const tx=await chain.prepareDeposit(connected.address,amount);
      if(latest.current!==amount)throw new Error("The preview changed. Review it and try again.");
      setNote("Simulated. Review the amount and sign in Varial.");
      const signed=await wallet.signTransaction(tx.toXDR(),{networkPassphrase:chain.NETWORK,address:connected.address});
      if(signed.error||!signed.signedTxXdr||signed.signerAddress!==connected.address)throw new Error("The expected wallet did not sign.");
      if(latest.current!==amount)throw new Error("The preview changed while signing. Nothing was submitted.");
      const current=await wallet.getNetworkDetails();
      if(current.error||current.networkPassphrase!==chain.NETWORK||latest.current!==amount)throw new Error("The network or amount changed. Nothing was submitted.");
      const receipt=await chain.submitAndVerify(chain.checkedEnvelope(tx,signed.signedTxXdr),connected.address,amount,h=>{setHash(h);setNote("Submitted. Waiting for ledger confirmation…");});
      setReceipt(receipt);
      setNote(receipt.verified?"Confirmed · exact XLM transfer to the vault verified":receipt.ledger?"Confirmed transaction · deposit transfer not independently matched":"Confirmation pending · inspect the transaction before retrying.");
    }catch(e){setNote(e instanceof Error?e.message:"The wallet or RPC operation could not finish.");}
    finally{lock.current=false;setBusy(false);}
  }
  return <section className="card wallet"><p className="eyebrow">LIVE TESTNET EXECUTION</p><h2>Sign and verify a scaled deposit</h2><p className="muted">Separate live execution demo: this maps each 10,000 illustrative USDC to 1 test XLM in a DeFindex testnet vault. It is not a Beans/Meru deposit or a check of the connected wallet’s real portfolio. No mainnet writes.</p>
  {amount!==null?<button disabled={busy||hash!==""} onClick={pay}>{busy?"Working…":"Sign "+format(amount)+" test XLM"}</button>:<p>Choose an in-cap amount in the default shared-pool example to enable signing.</p>}
  {note&&<p role="status" className="note">{note}</p>}
  {hash&&<p><a href={"https://stellar.expert/explorer/testnet/tx/"+hash}>Open testnet transaction</a>{receipt?.ledger&&<> · Ledger {receipt.ledger}</>}{receipt?.verified&&deposit!==null&&<> · {format(deposit)} test XLM deposited</>}</p>}
  </section>;
}
