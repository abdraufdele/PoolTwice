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
  // Keep existing judge links working even though technical proof is collapsed.
  useEffect(() => {
    const revealProof = () => {
      if (!["#receipts", "#testnet"].includes(window.location.hash)) return;
      const details = document.getElementById("technical-proof") as HTMLDetailsElement | null;
      if (details) details.open = true;
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
    };
    revealProof();
    window.addEventListener("hashchange", revealProof);
    return () => window.removeEventListener("hashchange", revealProof);
  }, []);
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
  const illustration=<div className="outcome" aria-live="polite"><p className="eyebrow">EXAMPLE RESULT</p>
    <span className={"status "+result.status}>{({pass:"Within your limit",over:"Over your limit",unknown:"Can’t verify",invalid:"Check your inputs"})[result.status]}</span>
    {known&&<><div className="metric">50.00% <span>→</span> {percent(result.after)}%</div><p className="muted">Share of the example savings in the existing pool. {scenario==="distinct"&&"The new pool is checked separately."}</p>
    {result.status==="over"&&(result.max>0n?<><p><b>{format(result.max)} USDC</b> fits this example only. Not a live result.</p></>:<p>No additional deposit fits this example limit.</p>)}
    {result.status==="pass"&&<p>This amount fits the example limit.</p>}</>}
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
    <section className="hero customer-hero">
      <div>
        <p className="eyebrow">SMARTER SAVING ON STELLAR</p>
        <h1>Two savings apps.<br/><em>One hidden risk.</em></h1>
        <p>You might save with two different apps, but your money could end up in the same place. PoolTwice shows where your savings go and checks a smaller deposit if you’re putting too much in one place.</p>
        <div className="hero-actions"><a className="button-link" href="#example">Try an example <span aria-hidden="true" className="action-chevron"/></a><a className="button-link secondary" href="#account">Check my account</a></div>
        <p className="customer-trust">No signup. Wallet optional. No money moved.</p>
      </div>
      <aside className="story-card" aria-label="Illustrative example of shared savings">
        <div className="story-top"><span className="sample-pill">Example only</span><span className="muted tiny">2,000 USDC savings</span></div>
        <h2>Different apps. Same destination.</h2>
        <div className="story-flow">
          <div className="story-source"><b>Beans</b><span>1,000 USDC already saved</span></div>
          <div className="story-source"><b>Meru</b><span>1,000 USDC new deposit</span></div>
          <svg className="story-connector" viewBox="0 0 300 45" preserveAspectRatio="none" aria-hidden="true"><path d="M75 0V16Q75 25 90 25H150M225 0V16Q225 25 210 25H150V41m-5 -6 5 6 5 -6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
          <div className="story-destination"><b>One lending pool</b><span>If the pool has problems, both savings positions could be affected.</span></div>
        </div>
        <div className="story-impact"><strong>50% → 100%</strong><span>of your savings in one pool<br/>if both deposits go there</span></div>
        <p className="tiny muted">This illustrates the risk, not a live result. Run the check to see the actual route.</p>
      </aside>
    </section>
    <div id="example" className="customer-section"><SectionHeading eyebrow="TRY IT WITHOUT A WALLET" title="See how it works"><a className="button-link secondary" href="#account">Use my own account</a></SectionHeading></div>
    <section className="workspace" aria-label="Deposit preview">
      <form className="card input-card" onSubmit={event => {event.preventDefault(); if (scenario === "shared" && valid) void simulate();}}>
        <SamplePortfolio/>
        <h2>How much would you add to Meru?</h2>
        <details className="advanced-options"><summary>Change example settings</summary><label>Destination<select aria-label="Destination" value={scenario} onChange={e=>{reset();setScenario(e.target.value as Scenario);}}><option value="shared">Meru · live simulation</option><option value="distinct">Example vault · distinct pool</option><option value="unknown">Example vault · route unavailable</option></select></label>
        <label className="toggle"><input type="checkbox" checked={invest} onChange={e=>{reset();setInvest(e.target.checked);}}/> Invest added cash in the lending pool</label></details>
        <div className="inputs">
          <label>Amount to add (USDC)<input aria-label="Deposit amount" inputMode="decimal" value={amount} onChange={e=>{reset();setAmount(e.target.value);}}/></label>
          <label>Limit in one pool (%)<input aria-label="Exposure cap" inputMode="decimal" value={limit} onChange={e=>{reset();setLimit(e.target.value);}}/></label>
        </div>
        {scenario === "shared" && <>
          <button className="primary-action" type="submit" disabled={!valid || loading}>{loading ? "Checking your deposit…" : valid ? `Check ${format(input!)} USDC` : "Enter valid deposit inputs"}<span aria-hidden="true" className="action-chevron"/></button>
          <p className="tiny muted">Choose the most of your savings you want in one pool. USDC is a dollar-linked token; this example uses up to 1,000 USDC. No money moves.</p>
          <details><summary>Simulation account and contracts</summary><p className="muted">The <a href={"https://stellar.expert/explorer/public/account/"+demoAccount} target="_blank" rel="noopener noreferrer">public demo account</a> is used for simulation only. <a href={"https://stellar.expert/explorer/public/contract/"+vaults.Meru} target="_blank" rel="noopener noreferrer">Meru vault</a> · <a href={"https://stellar.expert/explorer/public/contract/"+usdcId} target="_blank" rel="noopener noreferrer">USDC token</a></p></details>
        </>}
        {scenario !== "shared" && <p className="note">Illustrative case only. Select Meru to run an exact live simulation.</p>}
      </form>
      <section className="card decision-card" aria-label="Live deposit simulation" aria-live="polite" aria-busy={loading}>
        <div className="decision-head"><p className="eyebrow">YOUR RESULT</p><span className="sample-pill">Example balances</span></div>
        <h2>Are your savings spread out?</h2>
        {scenario !== "shared" ? illustration : loading ? <div className="decision-empty">
          <div className="loading-visual" aria-hidden="true"><span/><span/><span/></div>
          <h3>Checking where your money goes…</h3><p>We’ll check where this deposit would go and test a smaller amount if it exceeds your limit.</p>
        </div> : !check && !expired ? <>
          <RouteDiagram simple/>
          <p className="muted">Choose an amount and your limit. We’ll show how much of the example savings would depend on one pool.</p>
          {!valid && <p className="note">Enter a positive deposit up to 1,000 USDC and a cap from 0 to 100% with up to two decimal places.</p>}
        </> : error || !fresh ? <div className="decision-empty">
          <span className="status unknown">Can’t verify</span>
          <h3>We need a fresh check.</h3>
          <p>We can’t confirm a current result. Check again before choosing an amount.</p>{display?.status === "unknown" && <details><summary>Why couldn’t we check?</summary><p>{display.reason}</p></details>}
          <p className="note">Nothing is approved. <a href="/replay/">See a previous recorded check</a>.</p>
        </div> : <>
          <span className={"status "+display.status}>{display.status === "pass" ? "Within your limit" : "Over your limit"}</span>
          {route?.beans && route.deposit.status === "Simulated" && <RouteDiagram beans={route.beans.pool} meru={route.deposit.pool} shared={display.shared} simple/>}
          <ExposureBars before={display.before} after={display.after} total={TOTAL} cap={display.cap*TOTAL/BPS} pass={display.status==="pass"} beforeLabel={concentration(display.before)} afterLabel={concentration(display.after)} simple/>
          {!display.shared && <p className="muted">New pool: {concentration(display.destination)} of example savings.</p>}
          {comparison?.canUse && comparison.second && <div className="recommendation">
            <p className="tiny muted">A smaller amount that fits your limit</p><strong>{format(comparison.second.amount)} <span>USDC</span></strong>{comparison.second.decision.status==="pass" && <p className="tiny muted">After smaller deposit: {concentration(comparison.second.decision.after)} in the existing pool.</p>}
            <button type="button" className="primary-action" onClick={useCandidate}>Use smaller amount <span aria-hidden="true" className="action-chevron"/></button>
          </div>}
          {check?.selected && comparison?.approved !== null && comparison?.second && <div className="recommendation">
            <span className="status pass">Selected · {format(comparison.second.amount)} USDC</span><p className="muted">Selected for this preview. No deposit has been made.</p>
          </div>}
          {display.status === "over" && !comparison?.canUse && <p className="note">We couldn’t verify a smaller deposit within your limit. Check again or choose a different amount.</p>}
          {expiresAt && <p className="tiny muted">Check valid until <time dateTime={new Date(expiresAt).toISOString()}>{new Date(expiresAt).toLocaleTimeString([], {timeZoneName:"short"})}</time>.</p>}
        </>}
        <div className="decision-disclaimer">This is a preview, not a deposit or a guarantee of safety.</div>
      </section>
    </section>
    <div aria-live="polite" aria-busy={loading}>
      {comparison && check && <details className="proof-disclosure">
        <summary>{comparison.second ? "View proof and compare both checks" : "View proof of this check"}</summary>
        <div className={comparison.second ? "panels evidence" : "evidence"}>
          <DepositResult preview={comparison.first} label="Original deposit"/>
          {comparison.second && <DepositResult preview={comparison.second} label={check.selected ? "Selected smaller deposit" : "Revised deposit"}/>}
        </div>
      </details>}
    </div>
    <PublicAccountPreview/>
    <div className="replay-strip"><div><strong>Curious how we check?</strong><p>See previous results and the public records behind them.</p></div><a className="button-link secondary" href="/replay/">View recorded proof <span aria-hidden="true" className="action-chevron"/></a></div>
    <details className="proof-disclosure" id="technical-proof"><summary>Technical proof &amp; test environment</summary>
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
    </details>
    <SiteFooter/>
  </main>;
}
