"use client";
import {useEffect, useState} from "react";
import {format, units, UNIT} from "../../lib/decision";
import {EarnProtection, earnIntent, type EarnResult} from "../../lib/earn";
import {DepositResult} from "../mainnet-evidence";
import {PublicAccountPreview} from "../account-preview";
import {RouteDiagram, SamplePortfolio, SectionHeading, SiteFooter, SiteHeader} from "../brand";

export default function EarnExample() {
  const [checker] = useState(() => new EarnProtection());
  const [deposit, setDeposit] = useState("1000");
  const [limit, setLimit] = useState("80");
  const [invest, setInvest] = useState(true);
  const [result, setResult] = useState<EarnResult>();
  const [pending, setPending] = useState(false);
  const amount = units(deposit);
  const percent = units(limit);
  const cap = percent !== null && percent % (UNIT / 100n) === 0n ? percent / (UNIT / 100n) : -1n;
  const intent = earnIntent(amount ?? -1n, invest, cap);

  function reset() {
    checker.clear();
    setPending(false);
    setResult(undefined);
  }

  useEffect(() => () => checker.clear(), [checker]);
  useEffect(() => {
    if (!result?.expiresAt || !result.intent) return;
    const {expiresAt, intent} = result;
    const refresh = () => {
      if (Date.now() >= expiresAt) setResult(checker.review(intent));
    };
    const timer = window.setTimeout(refresh, Math.max(0, expiresAt - Date.now()));
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [checker, result]);

  async function check() {
    setResult(undefined);
    setPending(true);
    const next = await checker.check(intent);
    if (!next) return;
    setResult(next);
    setPending(false);
  }

  function resize() {
    if (!result) return;
    const next = checker.useSmaller(result, intent);
    if (next.selected && next.eligibleAmount !== null) setDeposit(format(next.eligibleAmount));
    setResult(next);
  }

  return <main>
    <SiteHeader active="earn"/>
    <section className="hero compact-hero">
      <div><div className="badge-row"><span className="network-badge"><i/> Developer example · read-only</span></div>
      <h1>Protect the <em>deposit flow.</em></h1>
      <p>The same exposure checker can sit inside any supported Stellar Earn flow. Test the exact deposit, then independently check a smaller amount if needed.</p></div>
      <div className="hero-aside"><p className="eyebrow">TYPE-SAFE INTEGRATION</p><p>Embed the checked intent, verdict and expiry in your pre-signing flow; this example does not sign or submit on mainnet.</p><a href="https://github.com/abdraufdele/PoolTwice/blob/main/docs/earn-integration.md" target="_blank" rel="noopener noreferrer">Read the integration guide</a></div>
    </section>
    <SectionHeading eyebrow="ILLUSTRATIVE INTEGRATION EXAMPLE" title="Try the pre-deposit check"><a className="button-link secondary" href="#account">Try a public account</a></SectionHeading>
    <section className="workspace" aria-label="Earn deposit">
      <form className="card input-card" onSubmit={event => { event.preventDefault(); void check(); }}>
        <SamplePortfolio/>
        <h2>Preview an Earn deposit</h2><p className="muted tiny">Meru · USDC · illustrative position</p>
        <div className="inputs">
          <label>Deposit (USDC)<input inputMode="decimal" value={deposit} onChange={e => {reset(); setDeposit(e.target.value);}}/></label>
          <label>Cap per pool (%)<input inputMode="decimal" value={limit} onChange={e => {reset(); setLimit(e.target.value);}}/></label>
        </div>
        <label className="toggle"><input type="checkbox" checked={invest} onChange={e => {reset(); setInvest(e.target.checked);}}/> Auto-invest new cash</label>
        <p className="note">Enter up to 1,000 USDC with at most seven decimal places. The cap can range from 0 to 100% with up to two decimal places.</p>
        <button className="primary-action" disabled={pending}>{pending ? "Checking exact amounts…" : "Check deposit"}<span aria-hidden="true" className="action-chevron"/></button>
      </form>
      <section className="card decision-card" aria-live="polite" aria-busy={pending}>
        <p className="eyebrow">POOLTWICE · STELLAR MAINNET</p>
        <h2>Deposit decision</h2>
        {result ? <>
          <span className={"status " + result.verdict}>{({pass:"Within cap",over:"Over cap",unknown:"Can’t verify"})[result.verdict]}</span>
          <p>{result.reason}</p>
          {result.eligibleAmount !== null && <p><strong>{format(result.eligibleAmount)} USDC</strong> meets the cap in this preview.</p>}
          {result.canUseSmaller && result.revised && <button className="primary-action" type="button" onClick={resize}>
            Use smaller amount · {format(result.revised.amount)} USDC
          </button>}
          {result.expiresAt && <p className="muted">Evidence expires {new Date(result.expiresAt).toUTCString()}</p>}
          {!result.canSign && <p className="note">Signing disabled. {result.signingReason}</p>}
        </> : <><RouteDiagram/><p>{pending ? "Simulating the deposit and independently checking a smaller amount if needed…" : "Check live pool exposure before choosing an amount. A smaller amount is offered only after its own simulation passes."}</p></>}
        <p className="muted">Unsigned mainnet simulation with a public demo account. This cap applies inside the app only.</p>
        <p className="note">RPC unavailable? <a href="/replay/">View the recorded check from 23 Dec 2026</a>. Signing is disabled.</p>
      </section>
    </section>
    {result?.original && <section className="proof-section"><SectionHeading eyebrow="INSPECT THE EVIDENCE" title="Exact simulation comparison"/><div className={result.revised ? "panels evidence" : "evidence"}>
      <DepositResult label="Original deposit" preview={result.original}/>
      {result.revised && <DepositResult label={result.selected ? "Selected smaller deposit" : "Revised deposit"} preview={result.revised}/>}
    </div></section>}
    <PublicAccountPreview developer/>
    <SiteFooter/>
  </main>;
}
