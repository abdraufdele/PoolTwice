import {useEffect, useState} from "react";
import {expireEvidence, refreshMainnetEvidence, vaults, type Evidence} from "../lib/mainnet";

const recordedPool = "CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD";

function Explorer({id, label}: {id: string; label: string}) {
  return <a href={"https://stellar.expert/explorer/public/contract/" + id} title={id}
    target="_blank" rel="noopener noreferrer">{label} {id.slice(0, 6)}…{id.slice(-5)}</a>;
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
