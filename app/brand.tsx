import type {ReactNode} from "react";

export function BrandMark({size = 40}: {size?: number}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 48 48" fill="none">
    <rect width="48" height="48" rx="14" fill="#17352f"/>
    <path d="M19 9a12 12 0 1 0 0 24h9" stroke="#61e7b6" strokeWidth="4" strokeLinecap="round"/>
    <path d="M29 15a12 12 0 1 1 0 24H19" stroke="#61e7b6" strokeWidth="4" strokeLinecap="round"/>
    <path d="M19 24h10" stroke="#e9fff4" strokeWidth="4" strokeLinecap="round"/>
  </svg>;
}

export function SiteHeader({active}: {active: "check" | "earn" | "replay"}) {
  return <header className="site-header">
    <a className="brand" href="/" aria-label="PoolTwice home"><BrandMark/><span>Pool<span className="brand-accent">Twice</span></span></a>
    <nav className="site-nav" aria-label="Main navigation">
      <a href="/" aria-current={active === "check" ? "page" : undefined}>Home</a>
      {active==="check" && <a href="/#account">My savings</a>}
      <a href="/earn/" aria-current={active === "earn" ? "page" : undefined}>For developers</a>
      <a href="/replay/" aria-current={active === "replay" ? "page" : undefined}>Proof &amp; replay</a>
      <a className="nav-source customer-hide" href="https://github.com/abdraufdele/PoolTwice" target="_blank" rel="noopener noreferrer">GitHub</a>
    </nav>
  </header>;
}

export function SiteFooter() {
  return <footer className="site-footer">
    <div><a className="brand mini-brand" href="/"><BrandMark size={28}/><span>Pool<span className="brand-accent">Twice</span></span></a>
      <p>See what your deposits share before you sign.</p></div>
    <div className="footer-links"><a href="/#receipts">Testnet proof</a><a href="/earn/">Developer example</a><a href="https://github.com/abdraufdele/PoolTwice" target="_blank" rel="noopener noreferrer">Open source</a>
      <p>Built on Stellar · Pilot preview<br/>A chosen cap is not a safety rating.</p></div>
  </footer>;
}

export function SamplePortfolio() {
  return <section className="portfolio" aria-label="Illustrative portfolio">
    <div className="portfolio-heading"><span>Example savings</span><span className="sample-pill">Example</span></div>
    <div className="portfolio-balance"><strong>2,000 <span>USDC</span></strong><span className="muted">total</span></div>
    <div className="portfolio-track" role="img" aria-label="1,000 USDC in Beans and 1,000 USDC in cash"><span/><span/></div>
    <div className="portfolio-items">
      <span><i className="legend-beans"/> Beans <strong>1,000</strong></span>
      <span><i className="legend-cash"/> Cash <strong>1,000</strong></span>
    </div>
    <p className="muted tiny">Example balances, not your own money.</p>
  </section>;
}

function short(id: string) { return id.slice(0, 6) + "…" + id.slice(-5); }
const blendFixed = "CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD";
function PoolLink({id,simple=false}: {id: string;simple?:boolean}) {
  return <a className="diagram-pool" href={"https://stellar.expert/explorer/public/contract/" + id}
    title={id} target="_blank" rel="noopener noreferrer"><span>{id === blendFixed ? "Blend Fixed" : "Lending pool"}</span>{!simple && <small>{short(id)}</small>}</a>;
}

export function RouteDiagram({beans, meru, shared, historical=false, simple=false}: {beans?: string; meru?: string; shared?: boolean; historical?:boolean;simple?:boolean}) {
  const verified = !!beans && !!meru && shared !== undefined;
  if (verified && !shared) return <div className="route-diagram distinct-routes">
    <p className="diagram-label">{historical?"Separate pool routes at check time":simple?"Separate lending pools":"Verified separate pool routes"}</p>
    <div className="distinct-row"><span className="diagram-vault">Beans</span><span aria-hidden="true">→</span><PoolLink id={beans} simple={simple}/></div>
    <div className="distinct-row"><span className="diagram-vault">Meru</span><span aria-hidden="true">→</span><PoolLink id={meru} simple={simple}/></div>
  </div>;
  return <div className={"route-diagram " + (verified ? "verified-route" : "illustration-route")}>
    <p className="diagram-label">{verified ? (historical?"Shared pool at check time":simple?"Both apps use the same lending pool":"Verified shared pool") : simple?"Possible shared destination":"Illustration · actual route pending"}</p>
    <div className="route-graph">
      <div className="route-sources"><span className="diagram-vault">Beans</span><span className="diagram-vault">Meru</span></div>
      <svg className="route-lines" aria-hidden="true" viewBox="0 0 88 100" preserveAspectRatio="none">
        <path d="M0 25H18Q35 25 35 42V50H82M0 75H18Q35 75 35 58V50" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="m76 44 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
      {verified ? <PoolLink id={beans} simple={simple}/> : <span className="diagram-pool pending-pool">Possible shared pool<small>Run a check to verify</small></span>}
    </div>
  </div>;
}

function ratio(value: bigint, total: bigint) {
  if (total <= 0n || value <= 0n) return 0;
  return Number(value >= total ? 10000n : value * 10000n / total) / 100;
}
export function ExposureBars({before, after, total, cap, pass, beforeLabel, afterLabel, simple=false}: {
  before: bigint; after: bigint; total: bigint; cap: bigint; pass: boolean; beforeLabel: string; afterLabel: string; simple?:boolean;
}) {
  const capValue = ratio(cap, total);
  return <div className="exposure-bars">
    <div className="bar-caption"><span>{simple?"Savings in one pool":"Pool exposure"}</span><span>{simple?"Your limit":"Cap"} <strong>{capValue}%</strong></span></div>
    {([{label:"Before", value:before, text:beforeLabel, style:"before"}, {label:"After", value:after, text:afterLabel, style:pass ? "within" : "over"}]).map(row =>
      <div className="bar-row" key={row.label}>
        <div className="bar-caption"><span>{row.label}</span><strong>{row.text}</strong></div>
        <div className="bar-track" role="img" aria-label={row.label + ": " + row.text + ", selected cap " + capValue + "%"}>
          <div className={"bar-fill " + row.style} style={{width: ratio(row.value, total) + "%"}}/>
          <span className="cap-marker" style={{left: capValue + "%"}}/>
        </div>
      </div>)}
    {!simple && <p className="tiny muted">Bars are rounded for display; verdicts use exact integer ratios.</p>}
  </div>;
}

export function SectionHeading({eyebrow, title, children}: {eyebrow: string; title: string; children?: ReactNode}) {
  return <div className="section-heading"><div><p className="eyebrow">{eyebrow}</p><h2>{title}</h2></div>{children}</div>;
}
