import {useEffect, useState} from "react";
import {expireEvidence, refreshMainnetEvidence, vaults, type Evidence} from "../lib/mainnet";
import {demoAccount, expireDeposit, usdcId} from "../lib/deposit";
import {format, percent, UNIT} from "../lib/decision";
import {evaluatePortfolio, simulatePortfolio, type PortfolioEvidence} from "../lib/portfolio";

const recordedPool = "CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD";

function Explorer({id, label}: {id: string; label: string}) {
  const kind = id.startsWith("G") ? "account" : "contract";
  return <a href={`https://stellar.expert/explorer/public/${kind}/${id}`} title={id}
    target="_blank" rel="noopener noreferrer">{label} {id.slice(0, 6)}…{id.slice(-5)}</a>;
}

function Exposure({evidence, amount, invest, cap}: {
  evidence: PortfolioEvidence; amount: bigint; invest: boolean; cap: bigint;
}) {
  const result = evaluatePortfolio(evidence, amount, invest, cap);
  if (result.status === "unknown") return <p><span className="status unknown">Can’t verify</span> {result.reason}</p>;
  const beans = evidence.beans!;
  const {shared, before, after, destination, post, candidate} = result;
  return <>
    <p><span className={"status " + result.status}>{result.status === "pass" ? "Within cap" : "Over cap"}</span>
      {" "}· {format(amount)} USDC deposit · {format(cap * UNIT / 100n)}% cap</p>
    <p>{shared ? "Beans + Meru share" : "Beans keeps its exposure to"} <Explorer id={beans.pool} label="Pool"/></p>
    <p className="eyebrow">BEFORE → AFTER</p>
    <div className="metric">{percent(before)}% <span>→</span> {percent(after)}%</div>
    <p>{format(before)} → {format(after)} USDC of the illustrative 2,000 USDC.</p>
    {!shared && <p>Separate Meru pool · 0% → {percent(destination)}% ({format(destination)} USDC)</p>}
    {result.status === "over" && (candidate !== null
      ? <p className="note"><strong>Smaller candidate · {format(candidate)} USDC</strong><br/>
        Unverified until simulated again. This estimate counts every additional unit toward the cap.</p>
      : <p className="note">{!shared ? "The existing Beans pool is already over the cap. Reducing this separate deposit won’t change it."
        : "There’s no remaining room under this cap."}</p>)}
    <details>
      <summary>How the sample exposure was calculated</summary>
      <p><Explorer id={beans.vault} label="Beans"/> → <Explorer id={beans.strategy} label="Strategy"/> → <Explorer id={beans.pool} label="Pool"/></p>
      <p>Beans · {result.beansShares.toString()} illustrative share units out of {beans.supply.toString()}.
        Managed funds {format(beans.total)} USDC, including {format(beans.idle)} idle.</p>
      <p>Meru after simulation · {post.supply.toString()} total share units. Managed funds {format(post.total)} USDC,
        including {format(post.idle)} idle. The sample’s new shares account for {format(destination)} USDC of pool exposure.</p>
      <p>Sample cash remaining · {format(result.remainingCash)} USDC. Each vault contributes its invested funds
        multiplied by the sample’s share of its supply. We round combined exposure up to a token unit
        and check the cap before formatting percentages.</p>
      <p className="muted">Separate Beans reads · Funds ledger {beans.ledger.toLocaleString("en-US")} · Supply and settings ledger {beans.configLedger.toLocaleString("en-US")}</p>
    </details>
  </>;
}

export function DepositSimulation({amount, invest, cap}: {amount: bigint | null; invest: boolean; cap: bigint}) {
  const [evidence, setEvidence] = useState<PortfolioEvidence | null>(null);
  const [loading, setLoading] = useState(false);
  const result = evidence?.deposit;
  const valid = amount !== null && amount > 0n;

  useEffect(() => {
    if (result?.status !== "Simulated") return;
    const expire = () => setEvidence(current => current && {...current, deposit: expireDeposit(current.deposit)});
    const timer = window.setTimeout(expire, Math.max(0, result.expiresAt - Date.now()));
    document.addEventListener("visibilitychange", expire);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", expire);
    };
  }, [result]);

  async function simulate() {
    if (!valid) return;
    setLoading(true);
    setEvidence(null);
    try {
      setEvidence(await simulatePortfolio(amount, invest));
    } finally {
      setLoading(false);
    }
  }

  return <section className="card outcome" aria-label="Live deposit simulation">
    <p className="eyebrow">STELLAR MAINNET · UNSIGNED SIMULATION</p>
    <h2>Check pool exposure</h2>
    <p className="muted">Live vault data with illustrative balances. Uses a <Explorer id={demoAccount} label="public demo account"/> for simulation only.
      Nothing is signed or submitted.</p>
    {valid ? <>
      <p><Explorer id={vaults.Meru} label="Meru"/> · <Explorer id={usdcId} label="USDC"/> · Minimum {format(amount)} USDC · Auto-invest {invest ? "on" : "off"}</p>
      <button type="button" disabled={loading} onClick={simulate}>
        {loading ? "Checking both vaults…" : `Simulate ${format(amount)} USDC`}
      </button>
    </> : <p><span className="status unknown">Can’t verify</span> Enter a positive amount with up to seven decimal places.</p>}
    <div aria-live="polite" aria-busy={loading}>
      {result && evidence && valid && <>
        <Exposure evidence={evidence} amount={amount} invest={invest} cap={cap}/>
        {result.status === "Simulated" && <>
          <p><span className="status">Simulated</span> <strong>{format(result.intent.amount)} USDC</strong> into Meru</p>
          <p>{!invest && "Existing holdings · "}<Explorer id={result.intent.vault} label="Meru"/> → <Explorer id={result.strategy} label="Strategy"/> → <Explorer id={result.pool} label="Pool"/></p>
          {invest ? <p>{format(result.intent.amount)} USDC allocated to the strategy · <strong>{format(result.supplied)} USDC supplied to the pool</strong>
            {result.supplied < result.intent.amount && <> · {format(result.intent.amount - result.supplied)} USDC returned to Meru</>}</p>
            : <p>The deposit stays idle. Minted shares still own a portion of Meru’s existing pool position.</p>}
          <p>Simulation ledger <a href={`https://stellar.expert/explorer/public/ledger/${result.ledger}`}>{result.ledger.toLocaleString("en-US")}</a></p>
          <details>
            <summary>Inspect simulated shares and ledger reads</summary>
            <p>Minted {result.shares.toString()} share units. Before deposit, Meru reported {result.supplyBefore.toString()} share units
              and {format(result.totalBefore)} USDC, including {format(result.idleBefore)} idle USDC.</p>
            <p className="muted">Separate reads · Account ledger {result.accountLedger.toLocaleString("en-US")} · Vault and strategy settings ledger {result.configLedger.toLocaleString("en-US")}</p>
          </details>
        </>}
        <p className="muted">Checked <time dateTime={new Date(result.checkedAt).toISOString()}>{new Date(result.checkedAt).toUTCString()}</time>
          {result.status === "Simulated" && <> · Expires {new Date(result.expiresAt).toUTCString()}</>}</p>
      </>}
    </div>
  </section>;
}

export function MainnetEvidence() {
  const [result, setResult] = useState<Evidence | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!result?.expiresAt) return;
    const expire = () => setResult(current => current && expireEvidence(current));
    const timer = window.setTimeout(expire, Math.max(0, result.expiresAt - Date.now()));
    document.addEventListener("visibilitychange", expire);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", expire);
    };
  }, [result]);

  async function refresh() {
    setLoading(true);
    setResult(null);
    try {
      setResult(await refreshMainnetEvidence());
    } finally {
      setLoading(false);
    }
  }

  return <section className="card evidence" aria-label="Mainnet evidence">
    <p className="eyebrow">STELLAR MAINNET · READ ONLY</p>
    <h2>Beans and Meru</h2>
    <p className="muted">Check where each vault invests using unsigned allocation simulations and on-chain strategy settings. This separate check covers current holdings only.</p>
    <button type="button" onClick={refresh} disabled={loading}>Refresh mainnet evidence</button>
    <div aria-live="polite" aria-busy={loading}>
      {loading && <p>Reading vaults and strategies…</p>}
      {result && <>
        <p><span className={result.status === "Unknown" ? "status unknown" : "status"}>{result.status}</span>
          {result.reason && <> Can’t verify. {result.reason}</>}</p>
        <p className="muted">Checked at <time dateTime={new Date(result.checkedAt).toISOString()}>{new Date(result.checkedAt).toUTCString()}</time>
          {result.ledger && <> · Route snapshot ledger {result.ledger.toLocaleString("en-US")}</>}</p>
        {Object.entries(vaults).map(([name, id]) => {
          const route = result.routes.find(item => item.vault === id);
          return <p key={id}><Explorer id={id} label={name}/> → {route
            ? <Explorer id={route.strategy} label="Strategy"/> : "Strategy unknown"} → {route?.pool
            ? <Explorer id={route.pool} label="Pool"/> : "Pool unknown"}
            {route && <span className="muted"> · Allocation ledger {route.ledger.toLocaleString("en-US")}</span>}</p>;
        })}
      </>}
    </div>
    <details className="evidence">
      <summary>Recorded mainnet snapshot · ledger 66,076,346</summary>
      <p>At that ledger, <Explorer id={vaults.Beans} label="Beans"/> and <Explorer id={vaults.Meru} label="Meru"/> shared one strategy pointing to <Explorer id={recordedPool} label="Blend Fixed"/>.</p>
    </details>
  </section>;
}
