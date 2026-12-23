"use client";
import {ProtectionFlow, protectionIntent, review, type Check} from "../lib/protection";
import {useEffect, useState} from "react";
import {evaluate,format,percent,units,UNIT,CASH,BPS,TOTAL, type Scenario} from "../lib/decision";
import {WalletDemo} from "./wallet";
import {PublicAccountPreview} from "./account-preview";
import {demoAccount, usdcId} from "../lib/deposit";
import {vaults} from "../lib/mainnet";
import proof from "../lib/testnet-proof.json";
import {concentration, DepositResult, MainnetEvidence} from "./mainnet-evidence";
import {ExposureBars, RouteDiagram, SamplePortfolio, SectionHeading, SiteFooter, SiteHeader} from "./brand";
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
  const valid = input !== null && input > 0n && input <= CASH && capBps >= 0n && capBps <= BPS;
  const original = comparison?.first.decision;
  const revised = comparison?.second?.decision;
  const display = check?.selected && revised ? revised : original;
  const fresh = display && display.status !== "unknown";
  const route = check?.selected && comparison?.second ? comparison.second.evidence : comparison?.first.evidence;
  const error = display?.status === "unknown" || expired || (check && !comparison);
  return <main>
    <SiteHeader active="check"/>
    <section className="hero">
      <div>
        <div className="badge-row"><span className="network-badge"><i/> Stellar mainnet · read-only</span><span className="muted eyebrow-text">Pre-deposit exposure check</span></div>
        <h1>Two apps. <em>One pool.</em></h1>
        <p>Check the underlying pool before you deposit across apps. Preview an amount that fits your chosen exposure cap.</p>
      </div>
      <div className="hero-aside">
        <p className="eyebrow">A SMALLER DEPOSIT, NOT A GUESS</p>
        <p>PoolTwice checks the exact deposit against live Stellar data. If it exceeds your cap, we independently simulate a smaller amount.</p>
        <p className="tiny muted">No wallet needed for this preview.</p>
      </div>
    </section>
    <SectionHeading eyebrow="01 · ILLUSTRATIVE CHECK" title="Preview your exposure"><a className="button-link secondary" href="#account">Check a public account</a></SectionHeading>
    <section className="workspace" aria-label="Deposit preview">
      <form className="card input-card" onSubmit={event => {event.preventDefault(); if (scenario === "shared" && valid) void simulate();}}>
        <SamplePortfolio/>
        <h2>Proposed deposit</h2>
        <label>Destination<select aria-label="Destination" value={scenario} onChange={e=>{reset();setScenario(e.target.value as Scenario);}}><option value="shared">Meru · live simulation</option><option value="distinct">Example vault · distinct pool</option><option value="unknown">Example vault · route unavailable</option></select></label>
        <div className="inputs">
          <label>Deposit amount (USDC)<input aria-label="Deposit amount" inputMode="decimal" value={amount} onChange={e=>{reset();setAmount(e.target.value);}}/></label>
          <label>Pool exposure cap (%)<input aria-label="Exposure cap" inputMode="decimal" value={limit} onChange={e=>{reset();setLimit(e.target.value);}}/></label>
        </div>
        {scenario === "shared" && <>
          <label className="toggle"><input type="checkbox" checked={invest} onChange={e=>{reset();setInvest(e.target.checked);}}/> Auto-invest new cash</label>
          <button className="primary-action" type="submit" disabled={!valid || loading}>{loading ? "Checking exact amounts…" : valid ? `Simulate ${format(input!)} USDC` : "Enter valid deposit inputs"}<span aria-hidden="true" className="action-chevron"/></button>
          <p className="tiny muted">Up to 1,000 USDC · Cap 0–100% · Nothing is signed or submitted.</p>
          <details><summary>Simulation account and contracts</summary><p className="muted">The <a href={"https://stellar.expert/explorer/public/account/"+demoAccount} target="_blank" rel="noopener noreferrer">public demo account</a> is used for simulation only. <a href={"https://stellar.expert/explorer/public/contract/"+vaults.Meru} target="_blank" rel="noopener noreferrer">Meru vault</a> · <a href={"https://stellar.expert/explorer/public/contract/"+usdcId} target="_blank" rel="noopener noreferrer">USDC token</a></p></details>
        </>}
        {scenario !== "shared" && <p className="note">Illustrative case only. Select Meru to run an exact live simulation.</p>}
      </form>
      <section className="card decision-card" aria-label="Live deposit simulation" aria-live="polite" aria-busy={loading}>
        <div className="decision-head"><p className="eyebrow">02 · EXPOSURE DECISION</p><span className="network-badge subtle"><i/> Read-only</span></div>
        <h2>Will your deposit fit?</h2>
        {scenario !== "shared" ? illustration : loading ? <div className="decision-empty">
          <div className="loading-visual" aria-hidden="true"><span/><span/><span/></div>
          <h3>Checking the exact deposit…</h3><p>Reading the pool allocation, then independently checking a smaller amount if needed.</p>
        </div> : !check && !expired ? <>
          <RouteDiagram/>
          <p className="muted">Run a simulation to find the real route and see what share of your sample portfolio would sit in that pool.</p>
          <ol className="check-steps"><li><span>1</span> Trace the actual vault route</li><li><span>2</span> Compare exposure with your cap</li><li><span>3</span> Verify any smaller deposit independently</li></ol>
          {!valid && <p className="note">Enter a positive deposit up to 1,000 USDC and a cap from 0 to 100% with up to two decimal places.</p>}
        </> : error || !fresh ? <div className="decision-empty">
          <span className="status unknown">Can’t verify</span>
          <h3>Fresh evidence is required.</h3>
          <p>{display?.status === "unknown" ? display.reason : "Evidence expired or the preview changed. Simulate again."}</p>
          <p className="note">Nothing is approved. <a href="/replay/">View the dated replay</a> if the RPC is unavailable.</p>
        </div> : <>
          <span className={"status "+display.status}>{display.status === "pass" ? "Within cap" : "Over cap"}</span>
          {route?.beans && route.deposit.status === "Simulated" && <RouteDiagram beans={route.beans.pool} meru={route.deposit.pool} shared={display.shared}/>}
          <ExposureBars before={display.before} after={display.after} total={TOTAL} cap={display.cap*TOTAL/BPS} pass={display.status==="pass"} beforeLabel={concentration(display.before)} afterLabel={concentration(display.after)}/>
          {!display.shared && <p className="muted">Separate destination pool: {concentration(display.destination)} exposure.</p>}
          {comparison?.canUse && comparison.second && <div className="recommendation">
            <p className="tiny muted">Independently verified smaller amount</p><strong>{format(comparison.second.amount)} <span>USDC</span></strong>
            <button type="button" className="primary-action" onClick={useCandidate}>Use smaller amount <span aria-hidden="true" className="action-chevron"/></button>
          </div>}
          {check?.selected && comparison?.approved !== null && comparison?.second && <div className="recommendation">
            <span className="status pass">Selected · {format(comparison.second.amount)} USDC</span><p className="muted">Within your selected cap in this preview.</p>
          </div>}
          {display.status === "over" && !comparison?.canUse && <p className="note">No independently verified smaller amount is available under this cap.</p>}
          {expiresAt && <p className="tiny muted">Evidence expires <time dateTime={new Date(expiresAt).toISOString()}>{new Date(expiresAt).toLocaleTimeString([], {timeZoneName:"short"})}</time>.</p>}
        </>}
        <div className="decision-disclaimer">Mainnet signing is disabled. The cap applies only in PoolTwice.</div>
      </section>
    </section>
    <div aria-live="polite" aria-busy={loading}>
      {comparison && check && <section className="proof-section">
        <SectionHeading eyebrow="03 · INSPECT THE EVIDENCE" title={comparison.second ? "Compare exact simulations" : "Exact simulation evidence"}/>
        <div className={comparison.second ? "panels evidence" : "evidence"}>
          <DepositResult preview={comparison.first} label="Original deposit"/>
          {comparison.second && <DepositResult preview={comparison.second} label={check.selected ? "Selected smaller deposit" : "Revised deposit"}/>}
        </div>
      </section>}
    </div>
    <PublicAccountPreview/>
    <div className="replay-strip"><div><strong>Live RPC unavailable?</strong><p>Inspect a dated, expired run without a wallet.</p></div><a className="button-link secondary" href="/replay/">View recorded replay <span aria-hidden="true" className="action-chevron"/></a></div>
    <section className="proof-section" id="receipts" aria-label="Testnet receipts">
      <SectionHeading eyebrow="TESTNET · REAL EXECUTION" title="More than a preview"/>
      <div className="card receipt-card">
        <div className="receipt-icon" aria-hidden="true">✓</div>
        <div><p className="eyebrow">CONFIRMED · STELLAR TESTNET</p>
          <h2>0.0401186 <span>test XLM</span></h2>
          <p className="muted">Protected Varial deposit to the <a href={"https://stellar.expert/explorer/testnet/contract/"+proof.vault}>DeFindex vault</a> · Fee 0.0029841 test XLM</p>
          <p>This wallet transaction used a separate Testnet XLM balance and vault cap. The mainnet USDC preview stays unsigned.</p>
          <details><summary>Earlier Testnet receipts</summary>
            <p>Varial browser demo · 0.06 test XLM · <a href="https://stellar.expert/explorer/testnet/tx/39e356a004771d5242ea9b70a79fc1832eef666582df272409425698093d054b">Ledger 6,331,490</a></p>
            <p>Temporary SDK signer · {proof.amount} test XLM · <a href={"https://stellar.expert/explorer/testnet/tx/"+proof.hash}>Ledger {proof.ledger.toLocaleString("en-US")}</a></p>
          </details>
        </div>
        <a className="button-link secondary" href="https://stellar.expert/explorer/testnet/tx/bd245e91347d20f11bb2fa26ab0579e8f4ffcf8b77a6dcf48a80069202a30985" target="_blank" rel="noopener noreferrer">Ledger 6,400,913</a>
      </div>
    </section>
    <section className="proof-section"><SectionHeading eyebrow="OPTIONAL · TESTNET ONLY" title="Try a protected wallet deposit"/><WalletDemo/></section>
    <MainnetEvidence onRefresh={reset}/>
    <SiteFooter/>
  </main>;
}
