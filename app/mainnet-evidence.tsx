import {useEffect, useState} from "react";
import {expireEvidence, refreshMainnetEvidence, vaults, type Evidence} from "../lib/mainnet";
import {demoAccount, expireDeposit, simulateDeposit, usdcId, type DepositEvidence} from "../lib/deposit";
import {format} from "../lib/decision";

const recordedPool = "CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD";

function Explorer({id, label}: {id: string; label: string}) {
  const kind = id.startsWith("G") ? "account" : "contract";
  return <a href={`https://stellar.expert/explorer/public/${kind}/${id}`} title={id}
    target="_blank" rel="noopener noreferrer">{label} {id.slice(0, 6)}…{id.slice(-5)}</a>;
}

export function DepositSimulation({amount, supported}: {amount: bigint | null; supported: boolean}) {
  const [result, setResult] = useState<DepositEvidence | null>(null);
  const [loading, setLoading] = useState(false);
  const valid = supported && amount !== null && amount > 0n;

  useEffect(() => {
    if (result?.status !== "Simulated") return;
    const expire = () => setResult(current => current && expireDeposit(current));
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
    setResult(null);
    try {
      setResult(await simulateDeposit(amount));
    } finally {
      setLoading(false);
    }
  }

  return <section className="card evidence" aria-label="Live deposit simulation">
    <p className="eyebrow">STELLAR MAINNET · UNSIGNED SIMULATION</p>
    <h2>Check the exact deposit route</h2>
    <p className="muted">Uses a <Explorer id={demoAccount} label="public demo account"/> as depositor.
      Nothing is signed or submitted. The cap calculation above stays illustrative.</p>
    {valid ? <>
      <p><Explorer id={vaults.Meru} label="Meru"/> · <Explorer id={usdcId} label="USDC"/> · Minimum {format(amount)} USDC · Auto-invest on</p>
      <button type="button" disabled={loading} onClick={simulate}>
        {loading ? "Simulating…" : `Simulate ${format(amount)} USDC`}
      </button>
    </> : <p><span className="status unknown">Can’t verify</span> {supported
      ? "Enter a positive amount with up to seven decimal places."
      : "Select Meru and turn on auto-invest for this live check."}</p>}
    <div aria-live="polite" aria-busy={loading}>
      {result && <>
        {result.status === "Unknown" ? <p><span className="status unknown">Can’t verify</span> {result.reason}</p> : <>
          <p><span className="status pass">Simulated</span> <strong>{format(result.intent.amount)} USDC</strong> into Meru</p>
          <p><Explorer id={result.intent.vault} label="Meru"/> → <Explorer id={result.strategy} label="Strategy"/> → <Explorer id={result.pool} label="Pool"/></p>
          <p>{format(result.intent.amount)} USDC allocated to the strategy · <strong>{format(result.supplied)} USDC supplied to the pool</strong>
            {result.supplied < result.intent.amount && <> · {format(result.intent.amount - result.supplied)} USDC returned to Meru</>}</p>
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
    <p className="muted">Check where each vault invests using unsigned allocation simulations and on-chain strategy settings. The deposit example stays illustrative.</p>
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
