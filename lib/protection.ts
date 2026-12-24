import {isTemporalRetry, retryFresh} from "./fresh-check.ts";
import {BPS, CASH, SAVINGS} from "./decision.ts";
import {intentFor} from "./deposit.ts";
import {vaults} from "./mainnet.ts";
import {evaluatePortfolio, simulatePortfolio, type PortfolioEvidence} from "./portfolio.ts";

export function protectionIntent(amount: bigint, invest: boolean, cap: bigint) {
  return Object.freeze({...intentFor(amount, invest), cap,
    beansVault: vaults.Beans, beansBudget: SAVINGS, cash: CASH, meruShares: 0n});
}
type Intent = ReturnType<typeof protectionIntent>;
type Simulate = (amount: bigint, invest: boolean) => Promise<PortfolioEvidence>;
export type Check = Readonly<{
  intent: Intent;
  original: PortfolioEvidence;
  revised?: PortfolioEvidence;
  selected: boolean;
}>;

function matches(intent: Intent, expected: Intent) {
  const keys = Object.keys(expected) as (keyof Intent)[];
  return Object.keys(intent).length === keys.length && keys.every(key => intent[key] === expected[key]);
}

export function supportedIntent(intent: Intent) {
  if (!intent) return false;
  const {amount, invest, cap} = intent;
  return typeof amount === "bigint" && amount > 0n && amount <= CASH &&
    typeof invest === "boolean" && typeof cap === "bigint" && cap >= 0n && cap <= BPS &&
    matches(intent, protectionIntent(amount, invest, cap));
}

function compatible(a: PortfolioEvidence, b: PortfolioEvidence) {
  const x = a.deposit, y = b.deposit, p = a.beans, q = b.beans;
  if (x.status !== "Simulated" || y.status !== "Simulated" || !p || !q) return false;
  // Each simulation already has its own validated two-ledger window. Reject
  // regressing snapshots, route changes and contradictory reads of one ledger.
  return y.checkedAt >= x.checkedAt && y.referenceLedger >= x.referenceLedger &&
    y.ledger >= x.ledger && y.configLedger >= x.configLedger && y.accountLedger >= x.accountLedger &&
    q.ledger >= p.ledger && q.configLedger >= p.configLedger &&
    x.strategy === y.strategy && x.pool === y.pool && p.strategy === q.strategy && p.pool === q.pool &&
    (x.ledger !== y.ledger || (x.totalBefore === y.totalBefore && x.idleBefore === y.idleBefore &&
      x.supplyBefore === y.supplyBefore)) &&
    (p.configLedger !== q.configLedger || p.supply === q.supply) &&
    (p.ledger !== q.ledger || (p.total === q.total && p.idle === q.idle && p.supply === q.supply));
}

async function simulateExact(simulate: Simulate, amount: bigint, invest: boolean): Promise<PortfolioEvidence> {
  try {
    return await simulate(amount, invest);
  } catch {
    return {deposit: {status: "Unknown", intent: intentFor(amount, invest), checkedAt: Date.now(),
      reason: "The mainnet simulation failed. Try again."}};
  }
}

export type Preview = {
  amount: bigint;
  evidence: PortfolioEvidence;
  decision: ReturnType<typeof evaluatePortfolio>;
};

function preview(evidence: PortfolioEvidence, amount: bigint, intent: Intent, now: number): Preview {
  return {amount, evidence, decision: evaluatePortfolio(evidence, amount, intent.invest, intent.cap, now)};
}

export function review(check: Check, current: Intent, now = Date.now()) {
  const {intent, original, revised, selected} = check;
  const first = preview(original, intent.amount, intent, now);
  const candidate = first.decision.status === "over" ? first.decision.candidate : null;
  const second = candidate !== null && revised ? preview(revised, candidate, intent, now) : undefined;
  const active = selected ? candidate : intent.amount;
  if (active === null || !matches(current, protectionIntent(active, intent.invest, intent.cap)) ||
      !matches(intent, protectionIntent(intent.amount, intent.invest, intent.cap))) {
    return null;
  }
  if (second && second.decision.status !== "unknown" && !compatible(original, second.evidence)) {
    second.decision = {status: "unknown", reason: "The two checks disagree. Simulate again."};
  }
  const verified = second?.decision.status === "pass";
  const approved = selected ? verified : first.decision.status === "pass" && !revised;
  const expiries = [original.deposit, revised?.deposit].flatMap(d => d?.status === "Simulated" ? [d.expiresAt] : []);
  return {first, second, canUse: !selected && verified, approved: approved ? active : null,
    expiresAt: expiries.length ? Math.min(...expiries) : undefined};
}

// Both networks use independent simulations and discard superseded results.
export class ProtectionSession<T> {
  private generation = 0;
  protected current?: T;

  clear(expected?: T) {
    if (expected && expected !== this.current) return false;
    this.generation++;
    this.current = undefined;
    return true;
  }

  protected async pair<E>(amount: bigint, simulate: (amount: bigint) => Promise<E>,
      candidate: (original: E) => bigint | null, finish: (original: E, revised?: E) => T,
      shouldRetry: (value: T) => boolean = () => false) {
    this.clear();
    const generation = this.generation;
    const current = () => generation === this.generation;
    const result = await retryFresh(async () => {
      const original = await simulate(amount);
      if (!current()) return;
      const smaller = candidate(original);
      const revised = smaller !== null && smaller > 0n && smaller < amount ? await simulate(smaller) : undefined;
      if (!current()) return;
      return finish(original, revised);
    }, shouldRetry, current);
    if (!current() || result === undefined) return;
    this.current = result;
    return this.current;
  }
}

export class ProtectionFlow extends ProtectionSession<Check> {
  isCurrent(check: Check) {
    return check === this.current;
  }

  async check(intent: Intent, simulate: Simulate = simulatePortfolio) {
    if (!supportedIntent(intent)) {
      this.clear();
      return;
    }
    const {amount, invest, cap} = intent;
    const snapshot = protectionIntent(amount, invest, cap);
    return this.pair(amount, n => simulateExact(simulate, n, invest), original => {
      const decision = evaluatePortfolio(original, amount, invest, cap);
      return decision.status === "over" ? decision.candidate : null;
    }, (original, revised) => Object.freeze({intent: snapshot, original, revised, selected: false}), attempt => {
      const pair = review(attempt, snapshot);
      return [pair?.first.decision, pair?.second?.decision].some(d => d?.status === "unknown" && isTemporalRetry(d.reason));
    });
  }

  useSmaller(check: Check, intent: Intent) {
    if (check !== this.current || !review(check, intent)?.canUse) return;
    this.current = Object.freeze({...check, selected: true});
    return this.current;
  }

  selectedAmount(check: Check, intent: Intent) {
    return check === this.current ? review(check, intent)?.approved ?? null : null;
  }
}
