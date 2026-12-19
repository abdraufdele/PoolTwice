export const UNIT = 10_000_000n;
export const BPS = 10_000n;
export type Scenario = "shared" | "distinct" | "unknown";
export const SAVINGS = 1000n * UNIT;
export const CASH = 1000n * UNIT;
export const TOTAL = SAVINGS + CASH;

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
  const allowedUnits = cap * TOTAL / BPS;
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
