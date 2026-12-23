export const UNIT = 10_000_000n;
export const BPS = 10_000n;
export type Scenario = "shared" | "distinct" | "unknown";
export const SAVINGS = 1000n * UNIT;
export const CASH = 1000n * UNIT;
export const TOTAL = SAVINGS + CASH;
const capBudget = (cap: bigint) => cap * TOTAL / BPS;
const ceil = (n: bigint, d: bigint) => (n + d - 1n) / d;

export function units(value: string): bigint | null {
  const m = /^(\d{1,9})(?:\.(\d{1,7}))?$/.exec(value.trim());
  return m ? BigInt(m[1]) * UNIT + BigInt((m[2] || "").padEnd(7, "0")) : null;
}
export function format(n: bigint) {
  const fraction = (n % UNIT).toString().padStart(7, "0").replace(/0+$/, "");
  return (n / UNIT).toString() + (fraction ? "." + fraction : "");
}
export function evaluate(scenario: Scenario, amount: bigint, cap: bigint, autoInvest = true) {
  if (amount <= 0n || amount > CASH || cap < 0n || cap > BPS) {
    return {status:"invalid" as const};
  }
  if (scenario === "unknown") return {status:"unknown" as const};
  const allowedUnits = capBudget(cap);
  // In the idle fixture, the target starts with 1,000 fully invested USDC.
  // With no new investment, new shares get amount / (1,000 + amount) of that pool position.
  const room = allowedUnits - SAVINGS;
  const idleShared = scenario === "shared" && !autoInvest;
  const capacity = scenario === "distinct" ? allowedUnits :
    idleShared && room > 0n ? (room >= SAVINGS ? CASH : room * SAVINGS / (SAVINGS - room)) : room;
  const max = room < 0n || capacity < 0n ? 0n : capacity > CASH ? CASH : capacity;
  const newExposure = idleShared ? (amount*SAVINGS + SAVINGS+amount-1n)/(SAVINGS+amount) : amount;
  const after = scenario === "shared" ? SAVINGS + newExposure : SAVINGS;
  const target = scenario === "shared" ? after : amount;
  return {status: amount <= max ? "pass" as const : "over" as const, max, after, target};
}
export function percent(n: bigint) {
  const x = n * BPS / TOTAL;
  return (x / 100n).toString() + "." + (x % 100n).toString().padStart(2, "0");
}

type Funds = {supply: bigint; total: bigint; idle: bigint; invested: bigint};

// The sample owns a 1,000 USDC budget in Beans, cash and no existing Meru shares.
// Any fraction too small to buy one Beans share unit stays in the sample budget.
export function evaluateHoldings(beans: Funds, meru: Funds, amount: bigint, minted: bigint,
  supplied: bigint, shared: boolean, cap: bigint) {
  const invalid = [beans, meru].some(f =>
    ![f.total, f.supply, f.invested, f.idle].every(n => typeof n === "bigint") ||
    f.supply <= 0n || f.invested <= 0n || f.idle < 0n || f.total !== f.idle + f.invested);
  if (invalid || beans.total < SAVINGS || typeof cap !== "bigint" || cap < 0n || cap > BPS ||
      typeof amount !== "bigint" || amount <= 0n || amount > CASH ||
      typeof supplied !== "bigint" || supplied < 0n || supplied > amount ||
      typeof minted !== "bigint" || minted <= 0n || minted !== amount * meru.supply / meru.total) {
    return {status: "unknown" as const, reason: "Inconsistent vault funds, shares or sample inputs."};
  }
  const beansShares = SAVINGS * beans.supply / beans.total;
  if (!beansShares) return {status: "unknown" as const, reason: "Can’t represent the sample Beans position."};
  const post = {
    supply: meru.supply + minted, total: meru.total + amount,
    idle: meru.idle + amount - supplied, invested: meru.invested + supplied,
  };
  // Cash moves into shares once. Even with no new supply, the minted shares
  // participate in the vault's existing invested funds. Combine before rounding.
  const source = beansShares * beans.invested;
  const target = minted * post.invested;
  const before = ceil(source, beans.supply);
  const destination = ceil(target, post.supply);
  const combined = source * post.supply + target * beans.supply;
  const denominator = beans.supply * post.supply;
  const after = shared ? ceil(combined, denominator) : before;
  const budget = capBudget(cap);
  // Compare the exact ownership ratios. Rounding is only for display and sizing.
  const exceeds = (n: bigint, d: bigint) => n * BPS > cap * TOTAL * d;
  const over = shared ? exceeds(combined, denominator)
    : exceeds(source, beans.supply) || exceeds(target, post.supply);
  // Budget every candidate unit as exposed. Never scale a simulated route.
  const room = budget - (shared ? before : 0n);
  const candidate = over && before <= budget && room > 0n && room < amount ? room : null;
  return {status: over ? "over" as const : "pass" as const, shared, amount, cap, before, after,
    destination, beansShares, post, candidate, remainingCash: CASH - amount};
}
