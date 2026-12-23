import {BPS} from "./decision.ts";

export type AccountVault = Readonly<{vault: string; pool: string; total: bigint; invested: bigint; idle: bigint; supply: bigint; owned: bigint}>;
export type PoolExposure = Readonly<{pool: string; before: bigint; after: bigint; beforeBps: bigint; afterBps: bigint; over: boolean}>;
export type AccountDecision = {status: "unknown"; reason: string} | {
  status: "over" | "pass"; cap: bigint; amount: bigint; remainingCash: bigint;
  totalBefore: bigint; totalAfter: bigint; beansValue: bigint; meruValue: bigint;
  beansValueAfter: bigint; meruValueAfter: bigint; pools: PoolExposure[]; candidate: bigint | null;
};
const ceil = (n: bigint, d: bigint) => (n + d - 1n) / d;
const validVault = (v: AccountVault) => v && typeof v.vault === "string" && typeof v.pool === "string" &&
  [v.total,v.invested,v.idle,v.supply,v.owned].every(x => typeof x === "bigint") &&
  v.total > 0n && v.invested >= 0n && v.idle >= 0n && v.total === v.invested + v.idle &&
  v.supply > 0n && v.owned >= 0n && v.owned <= v.supply;
const invalid = (reason: string): AccountDecision => ({status:"unknown", reason});

// Use exact integer fractions over a joint share denominator before and after.
// Floors/ceilings are presentation only. The cap uses unrounded ratios.
export function assessAccount(cash: bigint, beans: AccountVault, meru: AccountVault, amount: bigint,
  minted: bigint, supplied: bigint, cap: bigint): AccountDecision {
  if (![cash,amount,minted,supplied,cap].every(x=>typeof x === "bigint") || !validVault(beans) || !validVault(meru) ||
      beans.vault === meru.vault || cash < 0n || amount <= 0n || amount > cash || cap < 0n || cap > BPS ||
      minted <= 0n || minted !== amount * meru.supply / meru.total || supplied < 0n || supplied > amount) {
    return invalid("Inconsistent supported portfolio, available cash or simulated shares.");
  }
  const afterMeru = {...meru, owned:meru.owned+minted, supply:meru.supply+minted,
    total:meru.total+amount, invested:meru.invested+supplied, idle:meru.idle+amount-supplied};
  function snapshot(b: AccountVault,m: AccountVault,free:bigint) {
    const denominator=b.supply*m.supply;
    const beansValue=b.owned*b.total*m.supply;
    const meruValue=m.owned*m.total*b.supply;
    const total=free*denominator+beansValue+meruValue;
    const pools=new Map<string,bigint>();
    for (const [pool,value] of [[b.pool,b.owned*b.invested*m.supply],[m.pool,m.owned*m.invested*b.supply]] as const)
      pools.set(pool,(pools.get(pool)??0n)+value);
    return {denominator,total,beansValue,meruValue,pools};
  }
  const before=snapshot(beans,meru,cash), after=snapshot(beans,afterMeru,cash-amount);
  if (before.total <= 0n || after.total <= 0n) return invalid("Supported portfolio value is unavailable.");
  const over=(n:bigint,total:bigint)=>n*BPS>cap*total;
  const pools=[...before.pools].map(([pool,b])=>{
    const a=after.pools.get(pool)!;
    return {pool,before:ceil(b,before.denominator),after:ceil(a,after.denominator),
      beforeBps:ceil(b*BPS,before.total),afterBps:ceil(a*BPS,after.total),over:over(a,after.total)};
  });
  const exceeds=pools.some(p=>p.over);
  // Conservative sizing only: budget every new token as exposed in destination.
  // Existing over-cap positions require a different decision, not a guessed resize.
  const room=cap*before.total-(before.pools.get(meru.pool)??0n)*BPS;
  const size=room>0n?room/(BPS*before.denominator):0n;
  const candidate=exceeds && ![...before.pools.values()].some(n=>over(n,before.total)) && size>0n && size<amount ? size : null;
  return {status:exceeds?"over":"pass",cap,amount,remainingCash:cash-amount,
    totalBefore:before.total/before.denominator,totalAfter:after.total/after.denominator,
    beansValue:before.beansValue/before.denominator,meruValue:before.meruValue/before.denominator,
    beansValueAfter:after.beansValue/after.denominator,meruValueAfter:after.meruValue/after.denominator,pools,candidate};
}
