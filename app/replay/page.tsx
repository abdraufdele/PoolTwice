import {SiteFooter, SiteHeader} from "../brand";
// Presentation only. Dated observations never enter a protection session.
const explorer = "https://stellar.expert/explorer/public/";

export default function Replay() {
  return <main>
    <SiteHeader active="replay"/>
    <section className="intro replay compact-hero">
      <p className="eyebrow">RECORDED REPLAY · 23 DEC 2026 · STELLAR MAINNET</p>
      <h1>One pool, <em>two checks.</em></h1>
      <div className="historic-banner"><span className="status unknown">Expired evidence</span><p>Signing disabled. This recording cannot approve or resize a live deposit.</p></div>
    </section>
    <section className="proof-section" aria-label="Recorded actual public-account evidence">
      <p className="eyebrow">ACTUAL ACCOUNT OBSERVATIONS · 23 DEC 2026</p>
      <h2>Real balances, independently checked deposits.</h2>
      <p>These records cover only actual available USDC and known Beans/Meru share positions. Both checks used Meru and the shared <a href={explorer+"contract/CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD"}>Blend Fixed pool</a>. Other assets and vaults were not measured. Percentages are display values; verdicts used exact ratios. No mainnet signature, submission or resize selection was reported.</p>
      <h3>Case A · Public demo account</h3>
      <p>25,971.5940877 USDC available · Beans and Meru share balances both zero · 2% cap.</p>
      <div className="panels evidence">
        <section className="card result-card result-over">
          <p className="eyebrow">ORIGINAL · EXPIRED</p>
          <h2>1,000 USDC</h2>
          <span className="status unknown">At check: Over cap</span>
          <p>Pool exposure <strong>0% → ≈3.86%</strong></p>
          <p>Checked 13:51:17 UTC · expired 13:52:07 UTC</p>
          <p className="muted">All reads at <a href={explorer+"ledger/66148491"}>ledger 66,148,491</a>.</p>
        </section>
        <section className="card result-card result-pass">
          <p className="eyebrow">INDEPENDENT REVISED SIMULATION · EXPIRED</p>
          <h2>519.4318817 USDC</h2>
          <span className="status unknown">At check: Within cap</span>
          <p>Pool exposure <strong>0% → ≈2.00%</strong></p>
          <p>Checked 13:51:22 UTC · expired 13:52:12 UTC</p>
          <p className="muted">All reads at <a href={explorer+"ledger/66148492"}>ledger 66,148,492</a>.</p>
        </section>
      </div>
      <h3>Case B · Anonymous public vault holder</h3>
      <p>0.8500999 USDC available · zero Beans shares · 58,032,206 Meru base share units (≈6.3373275 USDC) · measured total ≈7.1874274 USDC · 92% cap. Not a partner or user trial.</p>
      <div className="panels evidence">
        <section className="card result-card result-over">
          <p className="eyebrow">ORIGINAL · EXPIRED</p>
          <h2>0.5 USDC</h2>
          <span className="status unknown">At check: Over cap</span>
          <p>Pool exposure <strong>≈88.18% → ≈95.13%</strong></p>
          <p>4,578,602 simulated minted base share units · 0.5 USDC supplied to pool.</p>
          <p>Checked 13:57:09 UTC · expired 13:57:57 UTC</p>
          <p className="muted">Simulation <a href={explorer+"ledger/66148562"}>ledger 66,148,562</a> · share reads at 66,148,561; other reads at 66,148,562.</p>
        </section>
        <section className="card result-card result-pass">
          <p className="eyebrow">INDEPENDENT REVISED SIMULATION · EXPIRED</p>
          <h2>0.2751057 USDC</h2>
          <span className="status unknown">At check: Within cap</span>
          <p>Pool exposure <strong>≈88.18% → ≈92.00%</strong></p>
          <p>2,519,199 simulated minted base share units · 0.2751057 USDC supplied to pool.</p>
          <p>Checked 13:57:12 UTC · expired 13:58:02 UTC</p>
          <p className="muted">Simulation <a href={explorer+"ledger/66148562"}>ledger 66,148,562</a> · Meru config at 66,148,563; other reads at 66,148,562.</p>
        </section>
      </div>
      <p className="note">Historical only. Neither candidate is a current limit or eligible amount. Re-run a fresh live check to see what passes now; these observations cannot approve, select or sign anything.</p>
    </section>
    <section className="proof-section" aria-label="Recorded illustrative example">
    <p className="eyebrow">ILLUSTRATIVE PORTFOLIO · EARLIER RECORDING</p>
    <h2>The original sample check</h2>
    <p>Illustrative portfolio · 1,000 USDC in Beans, 1,000 USDC in cash and no Meru shares.
      With auto-invest on, Beans and Meru shared <a href={explorer+"contract/CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD"}>Blend Fixed</a>.
      The 80% cap allowed 1,600 USDC in that pool.</p>
    <div className="panels evidence">
      <section className="card result-card result-over">
        <p className="eyebrow">01 · ORIGINAL SIMULATION · 12:23:00 UTC</p>
        <h2>1,000 USDC into Meru</h2>
        <span className="status over">Over cap</span>
        <p>Projected pool exposure<br/><strong>1,999.9999999 USDC</strong></p>
        <p className="muted">Beans funds at ledger 66,147,431 · <a href={explorer+"ledger/66147432"}>Simulation ledger 66,147,432</a></p>
      </section>
      <section className="card result-card result-pass">
        <p className="eyebrow">02 · INDEPENDENT SIMULATION · 12:23:06 UTC</p>
        <h2>600 USDC into Meru</h2>
        <span className="status pass">Within cap</span>
        <p>Projected pool exposure<br/><strong>1,599.9999999 USDC</strong></p>
        <p className="muted">Beans funds and simulation at <a href={explorer+"ledger/66147433"}>ledger 66,147,433</a></p>
      </section>
    </div>
    <p>PoolTwice checked the exact smaller amount again before allowing selection in the preview.
      That left 400 USDC in sample cash. Both simulations were unsigned.</p>
    <p className="note">This pair expired on 23 Dec 2026 at 12:23:46 UTC. The links show ledger context.
      Unsigned simulations do not create transaction receipts.</p>
    </section>
    <div className="replay-strip"><div><strong>Get a current decision</strong><p>Replay evidence is historical only.</p></div><a className="button-link secondary" href="/">Run a fresh check</a></div><SiteFooter/>
  </main>;
}
