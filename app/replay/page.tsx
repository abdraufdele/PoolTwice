// Presentation only. These dated P4 observations never enter a protection session.
const explorer = "https://stellar.expert/explorer/public/";

export default function Replay() {
  return <main>
    <header><a href="/" className="brand">◉ PoolTwice</a>
      <nav aria-label="Demo"><a href="/">Main preview</a><a href="/earn/">Earn example</a></nav>
    </header>
    <section className="intro replay">
      <p className="eyebrow">RECORDED REPLAY · 23 DEC 2026 · STELLAR MAINNET</p>
      <h1>One pool, two checks.</h1>
      <p>Expired evidence · Signing disabled. This recording can’t approve or resize a live deposit.</p>
    </section>
    <p>Illustrative portfolio · 1,000 USDC in Beans, 1,000 USDC in cash and no Meru shares.
      With auto-invest on, Beans and Meru shared <a href={explorer+"contract/CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD"}>Blend Fixed</a>.
      The 80% cap allowed 1,600 USDC in that pool.</p>
    <div className="panels evidence">
      <section className="card">
        <p className="eyebrow">01 · ORIGINAL SIMULATION · 12:23:00 UTC</p>
        <h2>1,000 USDC into Meru</h2>
        <span className="status over">Over cap</span>
        <p>Projected pool exposure<br/><strong>1,999.9999999 USDC</strong></p>
        <p className="muted">Beans funds at ledger 66,147,431 · <a href={explorer+"ledger/66147432"}>Simulation ledger 66,147,432</a></p>
      </section>
      <section className="card">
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
    <footer><a href="/">Run a fresh check</a> · <a href="/#receipts">See separate Testnet receipts</a></footer>
  </main>;
}
