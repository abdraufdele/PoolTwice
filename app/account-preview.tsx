"use client";
import {useEffect,useRef,useState} from "react";
import {StrKey} from "@stellar/stellar-sdk";
import {BPS,UNIT,format,units} from "../lib/decision";
import {accountEarnIntent,AccountEarnProtection,type AccountEarnResult} from "../lib/earn";
import type {AccountPreview as Preview} from "../lib/account";
import {accountScope} from "../lib/account";
import {expiredAccountEvidence,type HistoricalAccountEvidence} from "../lib/account-history";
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
    <details open><summary>Measured supported positions</summary>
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
  function updateResult(next:AccountEarnResult|undefined){resultRef.current=next;setResult(next);}
  const a=units(amount),c=units(limit),cap=c!==null&&c%(UNIT/100n)===0n?c/(UNIT/100n):-1n;
  const intent=accountEarnIntent(account.trim(),a??-1n,invest,cap);
  const valid=StrKey.isValidEd25519PublicKey(intent.account)&&a!==null&&a>0n&&cap>=0n&&cap<=BPS;
  function reset(){checker.clear();setPending(false);updateResult(undefined);setHistory(undefined);}
  useEffect(()=>()=>checker.clear(),[checker]);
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
  async function check(){reset();setPending(true);const r=await checker.check(intent);if(r){updateResult(r);setPending(false);}}
  function choose(){
    if(!result||resultRef.current!==result)return;
    // A click just before an expiry timer fires must not act on old evidence.
    if(result.expiresAt!==null&&Date.now()>=result.expiresAt){
      setHistory(expiredAccountEvidence(result));
      updateResult(checker.review(intent));return;
    }
    const r=checker.useSmaller(result,intent);
    if(r.selected&&r.eligibleAmount!==null)setAmount(format(r.eligibleAmount));
    updateResult(r);
  }
  return <section className="proof-section" id="account" aria-label="Public account deposit preview">
    <SectionHeading eyebrow={developer?"REAL-INPUT EARN API":"LIVE READ-ONLY ACCOUNT"} title={developer?"Try the real-input Earn checker":"Check a public Stellar account"}><span className="network-badge subtle"><i/> Mainnet · unsigned</span></SectionHeading>
    <p className="muted">Use a public account address to measure available USDC and current balances in the two supported vaults. No wallet connection or key is required. {developer&&"This form calls the same typed API as the main account preview."}</p>
    <div className="workspace">
      <form className="card input-card" onSubmit={e=>{e.preventDefault();if(valid&&!pending)void check();}}>
        <p className="eyebrow">MEASURED ACCOUNT SCOPE</p><h2>USDC + Beans &amp; Meru</h2>
        <label>Public Stellar account<input aria-label="Public Stellar account" value={account} maxLength={56} spellCheck={false} autoComplete="off" placeholder="G… (public address)" onChange={e=>{reset();setAccount(e.target.value);}}/></label>
        <div className="inputs">
          <label>Deposit (USDC)<input aria-label="Account deposit amount" inputMode="decimal" value={amount} onChange={e=>{reset();setAmount(e.target.value);}}/></label>
          <label>Pool exposure cap (%)<input aria-label="Account exposure cap" inputMode="decimal" value={limit} onChange={e=>{reset();setLimit(e.target.value);}}/></label>
        </div>
        <label className="toggle"><input type="checkbox" checked={invest} onChange={e=>{reset();setInvest(e.target.checked);}}/> Auto-invest new cash</label>
        <button className="primary-action" disabled={!valid||pending}>{pending?"Checking actual positions and deposit…":"Check account deposit"}<span aria-hidden="true" className="action-chevron"/></button>
        {account&&!StrKey.isValidEd25519PublicKey(intent.account)&&<p className="note">Enter a valid public G-address only, never a secret key.</p>}
        <p className="tiny muted">Destination: Meru USDC vault. Public-chain reads and unsigned simulation use this exact entered account; no demo substitution.</p>
      </form>
      <section className="card decision-card" aria-live="polite" aria-busy={pending}>
        <p className="eyebrow">ACTUAL ACCOUNT DECISION</p><h2>Measured assets only</h2>
        {pending?<p>Reading authorized available USDC, both known share balances, and independently checking the exact deposit.</p>:history?<>
          <span className="status unknown">Expired · Can’t verify now</span>
          <p>The last check expired at {new Date(history.expiredAt).toUTCString()}. Its historical evidence remains below, but no amount is eligible to use or sign.</p>
          <button type="button" className="primary-action" disabled={!valid} onClick={()=>void check()}>Recheck current deposit <span className="action-chevron" aria-hidden="true"/></button>
        </>:result?<>
          <span className={"status "+result.verdict}>{result.verdict==="pass"?"Within cap":result.verdict==="over"?"Over cap":"Can’t verify"}</span>
          <p>{result.reason}</p>
          {result.canUseSmaller&&result.revised&&<div className="recommendation"><p className="tiny muted">Independently verified smaller deposit</p><strong>{format(result.revised.intent.amount)} <span>USDC</span></strong><button className="primary-action" type="button" onClick={choose}>Use smaller amount <span className="action-chevron" aria-hidden="true"/></button></div>}
          {result.eligibleAmount!==null&&<p className="recommendation"><strong>{format(result.eligibleAmount)} USDC</strong><br/>Eligible under this measured cap; signing disabled.</p>}
          {result.expiresAt&&<p className="tiny muted">Evidence expires {new Date(result.expiresAt).toUTCString()}</p>}
          {(result.verdict==="unknown"||result.revised?.decision.status==="unknown")&&<>
            <p className="note">A read or independent resize could not be verified. Retry the complete check with fresh evidence; no previous candidate is reused.</p>
            <button className="primary-action" type="button" disabled={!valid} onClick={()=>void check()}>Retry fresh check <span className="action-chevron" aria-hidden="true"/></button>
          </>}
        </>:<><RouteDiagram/><p>Enter an account and amount to verify current supported positions and estimate the exact deposit's exposure.</p></>}
        <div className="decision-disclaimer"><strong>{accountScope}.</strong> Other assets, inaccessible positions and unsupported vaults are not included. This is not a whole-wallet risk score. Mainnet signing is disabled.</div>
      </section>
    </div>
    {history?<section className="historical-evidence" aria-label="Expired historical account evidence">
      <div className="historic-banner" role="status"><span className="status unknown">EXPIRED · HISTORICAL ONLY</span>
        <p>Last check expired {new Date(history.expiredAt).toUTCString()}. Values and verdicts are as measured at check time; they cannot approve, resize or sign a deposit. Run a fresh check for a current decision.</p></div>
      <div className={history.revised?"panels evidence":"evidence"}>
        {history.original&&<MeasuredResult preview={history.original} label="Historical original deposit" historical/>}
        {history.revised&&<MeasuredResult preview={history.revised} label={history.selectedAtCheck?"Historical selected smaller deposit":"Historical revised deposit"} historical/>}
      </div>
    </section>:result?.original&&<div className={result.revised?"panels evidence":"evidence"}>
      <MeasuredResult preview={result.original} label="Original account deposit"/>
      {result.revised&&<MeasuredResult preview={result.revised} label={result.selected?"Selected smaller deposit":"Revised account deposit"}/>}
    </div>}
  </section>;
}
