"use client";
import {useEffect, useState} from "react";
import {format, units, UNIT} from "../../lib/decision";
import {EarnProtection, earnIntent, type EarnResult} from "../../lib/earn";
import {DepositResult} from "../mainnet-evidence";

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
    <header><a href="/" className="brand">◉ PoolTwice</a>
      <nav aria-label="Demo"><a href="/">Main preview</a><a href="/replay/">Dated replay</a></nav>
    </header>
    <section className="panels evidence" aria-label="Earn deposit">
      <form className="card" onSubmit={event => { event.preventDefault(); void check(); }}>
        <p className="eyebrow">MERU · USDC</p>
        <h2>Preview an Earn deposit</h2>
        <p className="muted">Illustrative portfolio · 1,000 USDC in Beans, 1,000 USDC in cash and no Meru shares.</p>
        <div className="inputs">
          <label>Deposit (USDC)<input inputMode="decimal" value={deposit} onChange={e => {reset(); setDeposit(e.target.value);}}/></label>
          <label>Cap per pool (%)<input inputMode="decimal" value={limit} onChange={e => {reset(); setLimit(e.target.value);}}/></label>
        </div>
        <label className="toggle"><input type="checkbox" checked={invest} onChange={e => {reset(); setInvest(e.target.checked);}}/> Auto-invest new cash</label>
        <p className="note">Enter up to 1,000 USDC with at most seven decimal places. The cap can range from 0 to 100% with up to two decimal places.</p>
        <p><button disabled={pending}>{pending ? "Checking exact amounts…" : "Check deposit"}</button></p>
      </form>
      <section className="card" aria-live="polite" aria-busy={pending}>
        <p className="eyebrow">POOLTWICE · STELLAR MAINNET</p>
        <h2>Deposit decision</h2>
        {result ? <>
          <span className={"status " + result.verdict}>{({pass:"Within cap",over:"Over cap",unknown:"Can’t verify"})[result.verdict]}</span>
          <p>{result.reason}</p>
          {result.eligibleAmount !== null && <p><strong>{format(result.eligibleAmount)} USDC</strong> meets the cap in this preview.</p>}
          {result.canUseSmaller && result.revised && <button type="button" onClick={resize}>
            Use smaller amount · {format(result.revised.amount)} USDC
          </button>}
          {result.expiresAt && <p className="muted">Evidence expires {new Date(result.expiresAt).toUTCString()}</p>}
          {!result.canSign && <p className="note">Signing disabled. {result.signingReason}</p>}
        </> : <p>{pending ? "Simulating the deposit and independently checking a smaller amount if needed…"
          : "Check live pool exposure before choosing an amount. A smaller amount is offered only after its own simulation passes."}</p>}
        <p className="muted">Unsigned mainnet simulation with a public demo account. This cap applies inside the app only.</p>
        <p className="note">RPC unavailable? <a href="/replay/">View the recorded check from 23 Dec 2026</a>. Signing is disabled.</p>
      </section>
    </section>
    {result?.original && <div className={result.revised ? "panels evidence" : "evidence"}>
      <DepositResult label="Original deposit" preview={result.original}/>
      {result.revised && <DepositResult label={result.selected ? "Selected smaller deposit" : "Revised deposit"} preview={result.revised}/>}
    </div>}
    <footer>Example integration · <a href="/">Return to PoolTwice</a></footer>
  </main>;
}
