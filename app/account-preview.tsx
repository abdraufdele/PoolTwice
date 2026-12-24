"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {StrKey} from "@stellar/stellar-sdk";
import {BPS,UNIT,format,units} from "../lib/decision";
import {accountEarnIntent,AccountEarnProtection,type AccountEarnResult} from "../lib/earn";
import type {AccountPreview as Preview} from "../lib/account";
import {accountScope} from "../lib/account";
import {expiredAccountEvidence,type HistoricalAccountEvidence} from "../lib/account-history";
import {connectPublicWallet,publicWalletStatus,verifyPublicWallet,walletStatusMessage} from "../lib/read-only-wallet";
import {ExposureBars,RouteDiagram,SectionHeading} from "./brand";

function pct(bps:bigint){return `≈${bps/100n}.${String(bps%100n).padStart(2,"0")}%`;}
function MeasuredResult({preview,label,historical=false}:{preview:Preview;label:string;historical?:boolean}){
  const d=preview.decision,p=preview.evidence.portfolio,e=preview.evidence.deposit;
  if(d.status==="unknown"||!p||e.status!=="Simulated") return <section className="card result-card result-unknown">
    <p className="eyebrow">{label}</p><h2>{format(preview.intent.amount)} USDC</h2>
    <span className="status unknown">{historical?"At check: Can’t verify":"Can’t verify"}</span><p>{d.status==="unknown"?d.reason:"Missing verified evidence."}</p></section>;
  return <section className={"card result-card result-"+(historical?"unknown":d.status)} aria-label={label}>
    <p className="eyebrow">{label} · measured scope only</p><h2>{format(preview.intent.amount)} USDC</h2>
    <span className={"status "+(historical?"unknown":d.status)}>{historical?"At check: ":""}{d.status==="pass"?"Within cap":"Over cap"}</span>
    {historical&&<p className="tiny muted">Expired evidence · previous simulation only.</p>}
    <RouteDiagram beans={p.beans.pool} meru={p.meru.pool} shared={p.beans.pool===p.meru.pool} historical={historical}/>
    <div className="cash-line"><span>Available USDC before → after</span><strong>{format(p.available)} → {format(d.remainingCash)}</strong></div>
    <div className="cash-line"><span>Known portfolio value before → after</span><strong>≈ {format(d.totalBefore)} → {format(d.totalAfter)} USDC</strong></div>
    {d.pools.map(pool=><div className="measured-pool" key={pool.pool}>
      {d.pools.length>1&&<a href={"https://stellar.expert/explorer/public/contract/"+pool.pool} target="_blank" rel="noopener noreferrer">Pool {pool.pool.slice(0,6)}…{pool.pool.slice(-5)}</a>}
      <ExposureBars before={pool.beforeBps} after={pool.afterBps} total={BPS} cap={d.cap} pass={!pool.over} beforeLabel={pct(pool.beforeBps)} afterLabel={pct(pool.afterBps)}/>
      <p className="tiny muted">Exposure value (rounded up): {format(pool.before)} → {format(pool.after)} USDC</p>
    </div>)}
    <details><summary>Measured supported positions</summary>
      <div className="cash-line"><span>Beans shares (base units)</span><strong>{p.beans.owned.toString()}</strong></div>
      <p className="tiny muted">Value ≈ {format(d.beansValue)} USDC · share supply {p.beans.supply.toString()}</p>
      <div className="cash-line"><span>Meru shares (base units)</span><strong>{p.meru.owned.toString()} → {(p.meru.owned+e.shares).toString()}</strong></div>
      <p className="tiny muted">Value ≈ {format(d.meruValue)} → {format(d.meruValueAfter)} USDC · share supply {p.meru.supply.toString()}</p>
      <p className="tiny muted">USDC balance {format(p.balance)} less selling liabilities {format(p.selling)}. Values rounded for display, not policy decisions.</p>
    </details>
    <details><summary>Simulation and position evidence</summary>
      <p><a href={"https://stellar.expert/explorer/public/account/"+p.account} target="_blank" rel="noopener noreferrer">Public account {p.account.slice(0,6)}…{p.account.slice(-5)}</a> · <a href={"https://stellar.expert/explorer/public/ledger/"+e.ledger} target="_blank" rel="noopener noreferrer">Ledger {e.ledger.toLocaleString("en-US")}</a></p>
      <p>USDC read ledger {p.cashLedger}; Beans shares {p.beans.ownedLedger}, managed funds {p.beans.allocationLedger}, config {p.beans.configLedger}; Meru shares {p.meru.ownedLedger}, config {p.meru.configLedger}.</p>
      <p>Meru deposit simulation minted {e.shares.toString()} base share units · supplied {format(e.supplied)} USDC into pool.</p>
      <p className="tiny muted">Beans managed {format(p.beans.total)} USDC, idle {format(p.beans.idle)}. Meru managed {format(p.meru.total)}, idle {format(p.meru.idle)}.</p>
    </details>
    <p className="tiny muted">Checked <time dateTime={new Date(e.checkedAt).toISOString()}>{new Date(e.checkedAt).toUTCString()}</time> · {historical?"expired":"expires"} {new Date(e.expiresAt).toUTCString()}</p>
  </section>;
}

export function PublicAccountPreview({developer=false}:{developer?:boolean}){
  const [checker]=useState(()=>new AccountEarnProtection());
  const [account,setAccount]=useState(""),[amount,setAmount]=useState("10"),[limit,setLimit]=useState("80");
  const [invest,setInvest]=useState(true),[pending,setPending]=useState(false);
  const [result,setResult]=useState<AccountEarnResult>();
  const [history,setHistory]=useState<HistoricalAccountEvidence>();
  const resultRef=useRef<AccountEarnResult|undefined>(undefined);
  const version=useRef(0);
  const [walletAddress,setWalletAddress]=useState<string>();
  const [walletNotice,setWalletNotice]=useState("");
  const [connecting,setConnecting]=useState(false);
  const updateResult=useCallback((next:AccountEarnResult|undefined)=>{resultRef.current=next;setResult(next);},[]);
  const a=units(amount),c=units(limit),cap=c!==null&&c%(UNIT/100n)===0n?c/(UNIT/100n):-1n;
  const intent=accountEarnIntent(account.trim(),a??-1n,invest,cap);
  const valid=StrKey.isValidEd25519PublicKey(intent.account)&&a!==null&&a>0n&&cap>=0n&&cap<=BPS;
  const reset=useCallback(()=>{version.current++;checker.clear();setPending(false);setConnecting(false);updateResult(undefined);setHistory(undefined);},[checker,updateResult]);
  const disconnect=useCallback((message="")=>{
    reset();setWalletAddress(undefined);setAccount("");setWalletNotice(message);
  },[reset]);
  useEffect(()=>()=>{version.current++;checker.clear();},[checker]);
  useEffect(()=>{
    if(!walletAddress)return;
    let stopped=false;
    let watcher:import("@stellar/freighter-api").WatchWalletChanges|undefined;
    import("@stellar/freighter-api").then(wallet=>{
      if(stopped)return;
      watcher=new wallet.WatchWalletChanges();
      const started=watcher.watch(state=>{
        if(stopped)return;
        const status=publicWalletStatus(walletAddress,state);
        if(status!=="match")disconnect(walletStatusMessage(status));
      });
      if(started.error&&!stopped)disconnect(walletStatusMessage("unavailable"));
    }).catch(()=>{if(!stopped)disconnect(walletStatusMessage("unavailable"));});
    return ()=>{stopped=true;watcher?.stop();};
  },[walletAddress,disconnect]);
  async function connect(){
    reset();setWalletAddress(undefined);setAccount("");setWalletNotice("");setConnecting(true);
    const current=version.current;
    try{
      const wallet=await import("@stellar/freighter-api");
      if(current!==version.current)return;
      const address=await connectPublicWallet(wallet);
      if(current!==version.current)return;
      setAccount(address);setWalletAddress(address);
    }catch(error){
      if(current===version.current)setWalletNotice(error instanceof Error?error.message:walletStatusMessage("unavailable"));
    }finally{if(current===version.current)setConnecting(false);}
  }
  async function confirmCurrent(expected:string,current:number){
    try{
      const wallet=await import("@stellar/freighter-api");
      if(current!==version.current)return false;
      const status=await verifyPublicWallet(wallet,expected);
      if(current!==version.current)return false;
      if(status!=="match"){disconnect(walletStatusMessage(status));return false;}
      return true;
    }catch{if(current===version.current)disconnect(walletStatusMessage("unavailable"));return false;}
  }
  useEffect(()=>{
    if(!result?.expiresAt||!result.intent)return;
    const current=result.intent,expires=result.expiresAt;
    const expire=()=>{
      if(resultRef.current!==result||Date.now()<expires)return;
      setHistory(expiredAccountEvidence(result));
      // The session still expires normally; only a display copy is retained.
      updateResult(checker.review(current));
    };
    const timer=window.setTimeout(expire,Math.max(0,expires-Date.now()));
    document.addEventListener("visibilitychange",expire);
    return ()=>{window.clearTimeout(timer);document.removeEventListener("visibilitychange",expire);};
  },[checker,result]);
  async function check(){
    reset();setPending(true);
    const current=version.current;
    if(walletAddress&&!(await confirmCurrent(walletAddress,current)))return;
    const r=await checker.check(intent);
    if(!r||current!==version.current)return;
    if(walletAddress&&!(await confirmCurrent(walletAddress,current)))return;
    if(current===version.current){updateResult(r);setPending(false);}
  }
  async function choose(){
    if(!result||resultRef.current!==result)return;
    const current=version.current;
    if(walletAddress&&!(await confirmCurrent(walletAddress,current)))return;
    if(current!==version.current||resultRef.current!==result)return;
    // A click just before an expiry timer fires must not act on old evidence.
    if(result.expiresAt!==null&&Date.now()>=result.expiresAt){
      setHistory(expiredAccountEvidence(result));
      updateResult(checker.review(intent));return;
    }
    const r=checker.useSmaller(result,intent);
    if(r.selected&&r.eligibleAmount!==null)setAmount(format(r.eligibleAmount));
    updateResult(r);
  }
  const active = result?.selected ? result.revised : result?.original;
  const activeDecision = active?.decision;
  const activePortfolio = active?.evidence.portfolio;
  return <section className="proof-section customer-account" id="account" aria-label="Public account deposit preview">
    <SectionHeading eyebrow={developer?"REAL-INPUT EARN API":"YOUR OWN SAVINGS"} title={developer?"Try the real-input Earn checker":"Check my savings"}><span className="network-badge subtle"><i/> {developer?"Mainnet · unsigned":"No money moved"}</span></SectionHeading>
    <p className="muted">{developer?"Use a public account address to measure available USDC and current balances in the two supported vaults. This form calls the same typed API as the main account preview.":"Connect your wallet or enter a public Stellar address to check your USDC savings in Beans and Meru before adding more to Meru. No signing or money moves."}</p>
    <div className="workspace">
      <form className="card input-card" onSubmit={e=>{e.preventDefault();if(valid&&!pending&&!connecting)void check();}}>
        <h2>Your next Meru deposit</h2>
        <div className="wallet-connect-box">
          {walletAddress?<><p className="wallet-connected"><span className="network-badge"><i/> Wallet connected</span><strong>{walletAddress.slice(0,6)}…{walletAddress.slice(-5)}</strong></p><button type="button" className="button-link secondary" onClick={()=>disconnect()}>Disconnect</button></>:
          <button type="button" className="primary-action" disabled={connecting} onClick={()=>void connect()}>{connecting?"Connecting…":"Connect wallet"}<span aria-hidden="true" className="action-chevron"/></button>}
          <p className="tiny muted">Varial (formerly Freighter) · public address only. No signature requested.</p>
          {walletNotice&&<p className="note" role="status">{walletNotice}</p>}
        </div>
        <label>{walletAddress?"Connected public address":developer?"Public Stellar account":"Or enter public wallet address"}<input aria-label="Public Stellar account" value={account} maxLength={56} spellCheck={false} autoComplete="off" placeholder="G… (public address)" readOnly={!!walletAddress} disabled={connecting} onChange={e=>{reset();setWalletNotice("");setAccount(e.target.value);}}/></label>
        <div className="inputs">
          <label>Amount to add (USDC)<input aria-label="Account deposit amount" inputMode="decimal" value={amount} onChange={e=>{reset();setAmount(e.target.value);}}/></label>
          <label>Limit in one pool (%)<input aria-label="Account exposure cap" inputMode="decimal" value={limit} onChange={e=>{reset();setLimit(e.target.value);}}/></label>
        </div>
        <p className="tiny muted limit-help">Choose the most you want to keep in one pool. For example, 80% means no more than 80 out of every 100 USDC checked.</p>
        <details className="advanced-options"><summary>Other settings</summary><label className="toggle"><input type="checkbox" checked={invest} onChange={e=>{reset();setInvest(e.target.checked);}}/> Invest added cash in the lending pool</label></details>
        <button className="primary-action" disabled={!valid||pending||connecting}>{pending?"Checking your savings…":"Check my deposit"}<span aria-hidden="true" className="action-chevron"/></button>
        {account&&!StrKey.isValidEd25519PublicKey(intent.account)&&<p className="note">Enter a valid public G-address only, never a secret key.</p>}
        <p className="tiny muted">We use your entered address, never a sample balance. Only available USDC, Beans and Meru are included.</p>
      </form>
      <section className="card decision-card" aria-live="polite" aria-busy={pending}>
        <p className="eyebrow">YOUR RESULT</p><h2>Will this deposit fit your limit?</h2>
        {pending?<p>Checking your supported savings and where your new deposit would go.</p>:history?<>
          <span className="status unknown">Expired · Can’t verify now</span>
          <p>Your last check is out of date. Run a fresh check to choose an amount. Previous results are available under View previous proof.</p>
          <button type="button" className="primary-action" disabled={!valid} onClick={()=>void check()}>Recheck current deposit <span className="action-chevron" aria-hidden="true"/></button>
        </>:result?<>
          <span className={"status "+result.verdict}>{result.verdict==="pass"?"Within your limit":result.verdict==="over"?"Over your limit":"Can’t verify"}</span>
          <p>{result.verdict==="pass"?"This deposit fits your chosen limit for the supported USDC savings.":result.verdict==="over"?"This deposit would put more of your checked savings in one pool than your chosen limit allows.":"We couldn’t verify your current savings or deposit. Check again."}</p>
          {result.verdict==="unknown" && <details><summary>Why couldn’t we check?</summary><p>{result.reason}</p></details>}
          {activeDecision && activeDecision.status!=="unknown" && activePortfolio && <>
            <RouteDiagram beans={activePortfolio.beans.pool} meru={activePortfolio.meru.pool} shared={activePortfolio.beans.pool===activePortfolio.meru.pool} simple={!developer}/>
            {activeDecision.pools.map(pool=><div key={pool.pool} className="measured-pool">
              {activeDecision.pools.length>1&&<p className="tiny muted">Pool {pool.pool.slice(0,6)}…{pool.pool.slice(-5)}</p>}
              <ExposureBars before={pool.beforeBps} after={pool.afterBps} total={BPS} cap={activeDecision.cap} pass={!pool.over} beforeLabel={pct(pool.beforeBps)} afterLabel={pct(pool.afterBps)} simple={!developer}/>
            </div>)}
          </>}
          {result.canUseSmaller&&result.revised&&<div className="recommendation"><p className="tiny muted">A smaller amount that fits your limit</p><strong>{format(result.revised.intent.amount)} <span>USDC</span></strong>{result.revised.decision.status==="pass" && result.revised.decision.pools.length===1 && <p className="tiny muted">After smaller deposit: {pct(result.revised.decision.pools[0].afterBps)} in that pool.</p>}<button className="primary-action" type="button" onClick={()=>void choose()}>Use smaller amount <span className="action-chevron" aria-hidden="true"/></button></div>}
          {result.eligibleAmount!==null&&<p className="recommendation"><strong>{format(result.eligibleAmount)} USDC</strong><br/>Fits your limit for the checked savings. No deposit has been made.</p>}
          {result.expiresAt&&<p className="tiny muted">Check valid until {new Date(result.expiresAt).toLocaleTimeString([], {timeZoneName:"short"})}</p>}
          {(result.verdict==="unknown"||result.revised?.decision.status==="unknown")&&<>
            <p className="note">We couldn’t verify a current result or a smaller amount. Try again; no old result is used.</p>
            <button className="primary-action" type="button" disabled={!valid} onClick={()=>void check()}>Retry fresh check <span className="action-chevron" aria-hidden="true"/></button>
          </>}
        </>:<><RouteDiagram simple={!developer}/><p>Enter your wallet address and the amount you want to add. We’ll show how much of your supported savings would rely on the same pool.</p></>}
        <div className="decision-disclaimer">{developer?<><strong>{accountScope}.</strong> Other positions are not included; Mainnet signing is disabled.</>:<>Only available USDC and Beans/Meru savings are checked. Other savings and risks are not covered. No money is moved.</>}</div>
      </section>
    </div>
    {history?<details className="proof-disclosure historical-evidence" aria-label="Expired historical account evidence"><summary>View previous proof (expired)</summary>
      <div className="historic-banner" role="status"><span className="status unknown">EXPIRED · HISTORICAL ONLY</span>
        <p>Last check expired {new Date(history.expiredAt).toUTCString()}. Values and verdicts are as measured at check time; they cannot approve, resize or sign a deposit. Run a fresh check for a current decision.</p></div>
      <div className={history.revised?"panels evidence":"evidence"}>
        {history.original&&<MeasuredResult preview={history.original} label="Historical original deposit" historical/>}
        {history.revised&&<MeasuredResult preview={history.revised} label={history.selectedAtCheck?"Historical selected smaller deposit":"Historical revised deposit"} historical/>}
      </div>
    </details>:result?.original&&<details className="proof-disclosure"><summary>View proof and exact balances</summary><div className={result.revised?"panels evidence":"evidence"}>
      <MeasuredResult preview={result.original} label="Original account deposit"/>
      {result.revised&&<MeasuredResult preview={result.revised} label={result.selected?"Selected smaller deposit":"Revised account deposit"}/>}
    </div></details>}
  </section>;
}
