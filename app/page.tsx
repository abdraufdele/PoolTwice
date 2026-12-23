"use client";
import {ProtectionFlow, protectionIntent, review, type Check} from "../lib/protection";
import {useEffect, useState} from "react";
import {evaluate,format,percent,units,UNIT, type Scenario} from "../lib/decision";
import {WalletDemo} from "./wallet";
import proof from "../lib/testnet-proof.json";
import {DepositResult, DepositSimulation, MainnetEvidence} from "./mainnet-evidence";
export default function Page(){
  const [scenario,setScenario]=useState<Scenario>("shared");
  const [amount,setAmount]=useState("1000");
  const [limit,setLimit]=useState("80");
  const [invest,setInvest]=useState(true);
  const cap=units(limit); const input=units(amount);
  const capBps=cap!==null&&cap%(UNIT/100n)===0n?cap/(UNIT/100n):-1n;
  const [flow] = useState(() => new ProtectionFlow());
  const [check, setCheck] = useState<Check | null>(null);
  const [loading, setLoading] = useState(false);
  const [expired, setExpired] = useState(false);
  const intent = protectionIntent(input ?? -1n, invest, capBps);
  const comparison = check && review(check, intent);
  const expiresAt = comparison?.expiresAt;
  function reset() {
    flow.clear();
    setCheck(null);
    setLoading(false);
    setExpired(false);
  }
  useEffect(() => () => { flow.clear(); }, [flow]);
  useEffect(() => {
    if (!expiresAt || !check) return;
    const expire = () => {
      if (Date.now() >= expiresAt && flow.clear(check)) {
        setCheck(null);
        setExpired(true);
      }
    };
    const timer = window.setTimeout(expire, Math.max(0, expiresAt - Date.now()));
    document.addEventListener("visibilitychange", expire);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", expire);
    };
  }, [check, expiresAt, flow]);
  async function simulate() {
    reset();
    setLoading(true);
    const completed = await flow.check(intent);
    if (!completed) return; // A newer edit or check owns the page.
    setLoading(false);
    setCheck(completed);
  }
  function useCandidate() {
    if (!check || !comparison?.second) return;
    const selected = flow.useSmaller(check, intent);
    if (selected) {
      setAmount(format(comparison.second.amount));
      setCheck(selected);
    }
  }
  const result=evaluate(scenario,input??-1n,capBps,invest);
  const known=result.status==="pass"||result.status==="over";
  const illustration=<div className="outcome" aria-live="polite"><p className="eyebrow">ILLUSTRATIVE EXPOSURE CHECK</p>
    <span className={"status "+result.status}>{({pass:"Within cap",over:"Over cap",unknown:"Can’t verify",invalid:"Check your inputs"})[result.status]}</span>
    {known&&<><div className="metric">50.00% <span>→</span> {percent(result.after)}%</div><p className="muted">Modeled exposure to the existing pool, as a share of the checked 2,000 USDC. {scenario==="distinct"&&"The destination pool is checked separately."}</p>
    {result.status==="over"&&(result.max>0n?<><p><b>{format(result.max)} USDC</b> fits this illustration only. Live result unverified.</p></>:<p>No positive deposit fits this cap in the modeled portfolio.</p>)}
    {result.status==="pass"&&<p>This amount fits the cap in the illustrative portfolio.</p>}</>}
    {result.status==="unknown"&&<p className="muted">We can’t verify the destination. No maximum is offered.</p>}
    {result.status==="invalid"&&<p className="muted">Enter a deposit greater than 0 and at most 1,000 USDC, and a cap from 0 to 100 with up to two decimal places.</p>}
  </div>;
  return <main>
    <header><span className="brand"><span className="mark">◉</span> PoolTwice</span>
      <nav aria-label="Demo"><a href="/earn/">Earn example</a><a href="/replay/">Dated replay</a><a href="#receipts">Receipts</a></nav>
    </header>
    <section className="intro"><p className="eyebrow">EARN WITH YOUR EYES OPEN</p><h1>Two apps.<br/><em>One pool.</em></h1><p>See what your deposits share before you sign.</p></section>
    <section className="panels" aria-label="Deposit preview">
      <div className="card"><p className="eyebrow">THE DECISION</p><h2>Preview a deposit</h2><p className="muted">Illustrative portfolio · 1,000 USDC in Beans + 1,000 USDC in cash. No existing Meru shares. These are sample balances, independent of the demo account.</p>
        <label>Destination<select aria-label="Destination" value={scenario} onChange={e=>{reset();setScenario(e.target.value as Scenario);}}><option value="shared">Meru · live simulation</option><option value="distinct">Example vault · distinct pool</option><option value="unknown">Example vault · route unavailable</option></select></label>
        <div className="inputs"><label>Deposit (USDC)<input aria-label="Deposit amount" inputMode="decimal" value={amount} onChange={e=>{reset();setAmount(e.target.value);}}/></label><label>Cap per pool (%)<input aria-label="Exposure cap" inputMode="decimal" value={limit} onChange={e=>{reset();setLimit(e.target.value);}}/></label></div>
        {scenario==="shared"&&<label className="toggle"><input type="checkbox" checked={invest} onChange={e=>{reset();setInvest(e.target.checked);}}/> Auto-invest new cash</label>}
      </div>
      {scenario==="shared"
        ? <DepositSimulation amount={input} invest={invest} cap={capBps} loading={loading} simulate={simulate}/>
        : <div className="card">{illustration}</div>}
    </section>
    <div aria-live="polite" aria-busy={loading}>
      {(expired || (check && !comparison)) && <p className="card evidence"><strong>Can’t verify.</strong> Evidence expired or the preview changed. Simulate again.</p>}
      {comparison && check && <div className={comparison.second ? "panels evidence" : "evidence"}>
        <DepositResult preview={comparison.first} label="Original deposit"/>
        {comparison.second && <DepositResult preview={comparison.second} label="Revised deposit">
          {check.selected && comparison.approved !== null
            ? <p className="status pass">Selected · {format(comparison.second.amount)} USDC</p>
            : <p><button type="button" disabled={!comparison.canUse} onClick={useCandidate}>Use smaller amount</button></p>}
        </DepositResult>}
      </div>}
    </div>
    <p className="note">RPC unavailable? <a href="/replay/">View the recorded check from 23 Dec 2026</a>. It can’t approve a deposit.</p>
    <section id="receipts" className="card evidence" aria-label="Testnet receipts">
      <p className="eyebrow">CONFIRMED · STELLAR TESTNET</p>
      <h2>Protected Varial deposit</h2>
      <p><strong>0.0401186 test XLM</strong> to the <a href={"https://stellar.expert/explorer/testnet/contract/"+proof.vault}>DeFindex vault</a> · Fee 0.0029841 test XLM · <a href="https://stellar.expert/explorer/testnet/tx/bd245e91347d20f11bb2fa26ab0579e8f4ffcf8b77a6dcf48a80069202a30985">Ledger 6,400,913</a></p>
      <p className="muted">This wallet transaction used a separate Testnet XLM balance and vault cap. The mainnet USDC preview stays unsigned.</p>
      <details><summary>Earlier Testnet receipts</summary>
        <p>Varial browser demo · 0.06 test XLM · <a href="https://stellar.expert/explorer/testnet/tx/39e356a004771d5242ea9b70a79fc1832eef666582df272409425698093d054b">Ledger 6,331,490</a></p>
        <p>Temporary SDK signer · {proof.amount} test XLM · <a href={"https://stellar.expert/explorer/testnet/tx/"+proof.hash}>Ledger {proof.ledger.toLocaleString("en-US")}</a></p>
      </details>
    </section>
    <WalletDemo/>
    <MainnetEvidence onRefresh={reset}/>
    <footer>PoolTwice · Pilot preview. A chosen cap is not a safety rating.</footer>
  </main>;
}
