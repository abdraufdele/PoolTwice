import {useEffect, useState} from "react";
import {expireEvidence, refreshMainnetEvidence, vaults, type Evidence} from "../lib/mainnet";
import {demoAccount, usdcId} from "../lib/deposit";
import {BPS, CASH, format, percent, TOTAL, UNIT} from "../lib/decision";
import type {Preview} from "../lib/protection";
import {ExposureBars, RouteDiagram} from "./brand";

const recordedPool = "CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD";

function Explorer({id, label}: {id: string; label: string}) {
  const kind = id.startsWith("G") ? "account" : "contract";
  return <a href={`https://stellar.expert/explorer/public/${kind}/${id}`} title={id}
    target="_blank" rel="noopener noreferrer">{label} {id.slice(0, 6)}…{id.slice(-5)}</a>;
}

export function concentration(value: bigint) {
  if (value * BPS % TOTAL === 0n) return percent(value) + "%";
  const rounded = (value * BPS + TOTAL / 2n) / TOTAL;
  return `≈${rounded / 100n}.${String(rounded % 100n).padStart(2, "0")}%`;
}

function Exposure({evidence, decision: result}: Preview) {
  if (result.status === "unknown") return <p><span className="status unknown">Can’t verify</span> {result.reason}</p>;
  const beans = evidence.beans!;
  const {shared, before, after, destination, post, candidate} = result;
  return <>
    <p><span className={"status " + result.status}>{result.status === "pass" ? "Within cap" : "Over cap"}</span>
      {" "}· {format(result.cap * UNIT / 100n)}% cap</p>
    <RouteDiagram beans={beans.pool} meru={evidence.deposit.status === "Simulated" ? evidence.deposit.pool : undefined} shared={shared}/>
    <ExposureBars before={before} after={after} total={TOTAL} cap={result.cap * TOTAL / BPS} pass={result.status === "pass"} beforeLabel={concentration(before)} afterLabel={concentration(after)}/>
    <p className="amount-line">{format(before)} → {format(after)} USDC of the illustrative 2,000 USDC.</p>
    <div className="cash-line"><span>Sample cash retained</span><strong>{format(result.remainingCash)} USDC</strong></div>
    {result.status === "over" && <p className="note">The cap is {format(result.cap * TOTAL / BPS)} USDC per pool. The check uses exact share ratios before rounding.</p>}
    {!shared && <p>Separate Meru pool · 0% → {concentration(destination)} ({format(destination)} USDC)</p>}
    {result.status === "over" && candidate === null && <p className="note">{!shared
      ? "The existing Beans pool is already over the cap. Reducing this separate deposit won’t change it."
      : "There’s no remaining room under this cap."}</p>}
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

export function DepositSimulation({amount, invest, cap, loading, simulate}: {
  amount: bigint | null; invest: boolean; cap: bigint; loading: boolean; simulate: () => void;
}) {
  const valid = amount !== null && amount > 0n && amount <= CASH && cap >= 0n && cap <= BPS;
  return <section className="card outcome" aria-label="Live deposit simulation">
    <p className="eyebrow">STELLAR MAINNET · UNSIGNED SIMULATION</p>
    <h2>Check pool exposure</h2>
    <p className="muted">Uses a <Explorer id={demoAccount} label="public demo account"/> for simulation only.
      Nothing is signed or submitted. The cap applies only inside PoolTwice.</p>
    {valid ? <>
      <p><Explorer id={vaults.Meru} label="Meru"/> · <Explorer id={usdcId} label="USDC"/> · Auto-invest {invest ? "on" : "off"}</p>
      <button type="button" disabled={loading} onClick={simulate}>
        {loading ? "Checking exact amounts…" : `Simulate ${format(amount)} USDC`}
      </button>
      <p className="note">If this exceeds your cap, we’ll independently simulate a smaller amount when there’s room.</p>
    </> : <p><span className="status unknown">Can’t verify</span> Enter a positive deposit up to 1,000 USDC and a cap from 0 to 100% with up to two decimal places.</p>}
  </section>;
}

export function DepositResult({preview, label, children}: {
  preview: Preview; label: string; children?: React.ReactNode;
}) {
  const result = preview.evidence.deposit;
  const invest = result.intent.invest;
  return <section className={"card outcome result-card " + (preview.decision.status === "pass" ? "result-pass" : preview.decision.status === "over" ? "result-over" : "result-unknown")} aria-label={label}>
    <p className="eyebrow">{label}</p>
    <h2>{format(preview.amount)} USDC</h2>
    <Exposure {...preview}/>
    {children}
    {result.status === "Simulated" && <details className="evidence">
      <summary>Simulation evidence · Ledger {result.ledger.toLocaleString("en-US")}</summary>
      <p>Minimum {format(result.intent.minimum)} USDC · Auto-invest {invest ? "on" : "off"}</p>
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
    </details>}
    <p className="muted">Checked <time dateTime={new Date(result.checkedAt).toISOString()}>{new Date(result.checkedAt).toUTCString()}</time>
      {result.status === "Simulated" && <> · Expires {new Date(result.expiresAt).toUTCString()}</>}</p>
  </section>;
}

export function MainnetEvidence({onRefresh}: {onRefresh: () => void}) {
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
    onRefresh();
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
    <p className="muted">Check current holdings with unsigned allocation simulations and on-chain strategy settings. Refreshing clears the deposit preview.</p>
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
