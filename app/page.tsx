"use client";
import {useState} from "react";
import {evaluate,format,percent,units,UNIT, type Scenario} from "../lib/decision";
import {WalletDemo} from "./wallet";
import proof from "../lib/testnet-proof.json";
import {DepositSimulation, MainnetEvidence} from "./mainnet-evidence";
export default function Page(){
  const [scenario,setScenario]=useState<Scenario>("shared");
  const [amount,setAmount]=useState("1000");
  const [limit,setLimit]=useState("80");
  const [invest,setInvest]=useState(true);
  const cap=units(limit); const input=units(amount);
  const capBps=cap!==null&&cap%(UNIT/100n)===0n?cap/(UNIT/100n):-1n;
  const result=evaluate(scenario,input??-1n,capBps,invest);
  const known=result.status==="pass"||result.status==="over";
  const illustration=<div className="outcome" aria-live="polite"><p className="eyebrow">ILLUSTRATIVE EXPOSURE CHECK</p>
    <span className={"status "+result.status}>{({pass:"Within cap",over:"Over cap",unknown:"Can’t verify",invalid:"Check your inputs"})[result.status]}</span>
    {known&&<><div className="metric">50.00% <span>→</span> {percent(result.after)}%</div><p className="muted">Modeled exposure to the existing pool, as a share of the checked 2,000 USDC. {scenario==="distinct"&&"The destination pool is checked separately."}</p>
    {result.status==="over"&&(result.max>0n?<><p><b>{format(result.max)} USDC</b> fits this illustration only. Live result unverified.</p><button onClick={()=>setAmount(format(result.max))}>Use {format(result.max)} USDC</button></>:<p>No positive deposit fits this cap in the modeled portfolio.</p>)}
    {result.status==="pass"&&<p>This amount fits the cap in the illustrative portfolio.</p>}</>}
    {result.status==="unknown"&&<p className="muted">We can’t verify the destination. No maximum is offered.</p>}
    {result.status==="invalid"&&<p className="muted">Enter a deposit greater than 0 and at most 1,000 USDC, and a cap from 0 to 100 with up to two decimal places.</p>}
    {scenario==="shared"&&!invest&&<p className="note">This example starts with 1,000 USDC invested inside the destination vault. New cash stays idle, but new shares still own part of that pool position.</p>}
  </div>;
  return <main>
    <header><span className="brand"><span className="mark">◉</span> PoolTwice</span><span className="chip">STELLAR / DEPOSIT PREVIEW</span></header>
    <section className="intro"><p className="eyebrow">EARN WITH YOUR EYES OPEN</p><h1>Two apps.<br/><em>One pool.</em></h1><p>See what your deposits share before you sign.</p></section>
    <section className="panels" aria-label="Deposit preview">
      <div className="card"><p className="eyebrow">THE DECISION</p><h2>Preview a deposit</h2><p className="muted">Illustrative portfolio · 1,000 USDC in Beans + 1,000 USDC in cash. No existing Meru shares. These are sample balances, independent of the demo account.</p>
        <label>Destination<select aria-label="Destination" value={scenario} onChange={e=>setScenario(e.target.value as Scenario)}><option value="shared">Meru · live simulation</option><option value="distinct">Example vault · distinct pool</option><option value="unknown">Example vault · route unavailable</option></select></label>
        <div className="inputs"><label>Deposit (USDC)<input aria-label="Deposit amount" inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)}/></label><label>Cap per pool (%)<input aria-label="Exposure cap" inputMode="decimal" value={limit} onChange={e=>setLimit(e.target.value)}/></label></div>
        {scenario==="shared"&&<label className="toggle"><input type="checkbox" checked={invest} onChange={e=>setInvest(e.target.checked)}/> Auto-invest new cash</label>}
      </div>
      {scenario==="shared"
        ? <DepositSimulation key={amount + ":" + invest} amount={input} invest={invest} cap={capBps}/>
        : <div className="card">{illustration}</div>}
    </section>
    {scenario==="shared"&&<details className="card evidence"><summary>Illustrative shared-pool example for the separate Testnet demo</summary>{illustration}</details>}
    <MainnetEvidence/>
    <WalletDemo amount={result.status==="pass"&&scenario==="shared"&&invest&&input!==null&&input>=10000n?input/10000n:null}/>
    <details className="card evidence"><summary>Recorded testnet proof</summary><p>A temporary SDK signer deposited {proof.amount} test XLM into the documented DeFindex vault. The ledger recorded the exact transfer at ledger {proof.ledger}. This is separate from your own wallet run.</p><a href={"https://stellar.expert/explorer/testnet/tx/"+proof.hash}>Inspect the recorded deposit</a></details>
    <footer>PoolTwice · Pilot preview. A chosen cap is not a safety rating.</footer>
  </main>;
}
