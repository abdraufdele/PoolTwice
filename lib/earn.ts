import {ProtectionFlow, protectionIntent, review, supportedIntent, type Check, type Preview} from "./protection.ts";
import {testDeadline, type TestCheck, type TestIntent, type TestnetProtection} from "./testnet-protection.ts";

export {protectionIntent as earnIntent};
export type EarnIntent = ReturnType<typeof protectionIntent>;
export type EarnResult = Readonly<{
  intent: EarnIntent | null;
  verdict: "pass" | "over" | "unknown";
  reason: string;
  original?: Preview;
  revised?: Preview;
  selected: boolean;
  canUseSmaller: boolean;
  eligibleAmount: bigint | null;
  expiresAt: number | null;
  canSign: false;
  signingReason: string;
}>;

const readOnly = {
  canSign: false,
  signingReason: "Mainnet is read-only. This check uses an illustrative portfolio.",
} as const;

function unknown(reason: string): EarnResult {
  return {...readOnly, intent: null, verdict: "unknown", reason, selected: false,
    canUseSmaller: false, eligibleAmount: null, expiresAt: null};
}

// One instance per form. Only the private session owns selectable evidence.
export class EarnProtection {
  #flow = new ProtectionFlow();
  #current?: {check: Check; result: EarnResult};

  clear() {
    this.#current = undefined;
    this.#flow.clear();
  }

  // A superseded request returns undefined so late responses cannot replace newer UI.
  async check(intent: EarnIntent): Promise<EarnResult | undefined> {
    this.clear();
    if (!supportedIntent(intent)) return unknown("Unsupported Meru USDC intent, sample portfolio or cap.");
    const check = await this.#flow.check(intent);
    if (!check || !this.#flow.isCurrent(check)) return;
    return this.#report(check, intent);
  }

  review(intent: EarnIntent): EarnResult {
    if (!this.#current) return unknown("Run a fresh check for this deposit.");
    return this.#report(this.#current.check, intent);
  }

  useSmaller(result: EarnResult, intent: EarnIntent): EarnResult {
    if (!this.#current || this.#current.result !== result)
      return unknown("This result has been replaced. Check the current deposit.");
    const selected = supportedIntent(intent) && this.#flow.useSmaller(this.#current.check, intent);
    if (!selected || !selected.revised) {
      this.clear();
      return unknown("The smaller amount is unverified, expired or changed. Check again.");
    }
    const {amount} = selected.revised.deposit.intent;
    return this.#report(selected, protectionIntent(amount, intent.invest, intent.cap));
  }

  #report(check: Check, intent: EarnIntent): EarnResult {
    const pair = supportedIntent(intent) && review(check, intent);
    if (!pair || (pair.expiresAt !== undefined && pair.expiresAt <= Date.now())) {
      this.clear();
      return unknown("Evidence expired or the deposit changed. Check again.");
    }
    const decision = (check.selected ? pair.second! : pair.first).decision;
    const reason = decision.status === "unknown" ? decision.reason
      : decision.status === "pass" ? "The simulated deposit fits the selected per-pool cap."
      : "The simulated deposit exceeds the selected per-pool cap.";
    // Expose data for rendering, never the objects used by the selection gate.
    const result: EarnResult = Object.freeze({...readOnly, intent: protectionIntent(intent.amount, intent.invest, intent.cap),
      verdict: decision.status, reason, original: structuredClone(pair.first), revised: structuredClone(pair.second),
      selected: check.selected, canUseSmaller: pair.canUse, eligibleAmount: pair.approved,
      expiresAt: pair.expiresAt ?? null});
    this.#current = {check, result};
    return result;
  }
}

// Eligibility to start the existing wallet preparation only. That flow still
// rechecks the live position, wallet and envelope before any submission.
export function testnetSigningEligibility(flow: TestnetProtection, check: TestCheck, intent: TestIntent) {
  const active = flow.approved(check, intent);
  return active
    ? {canSign: true as const, active, expiresAt: testDeadline(check)}
    : {canSign: false as const, active: undefined, expiresAt: null};
}

// Real-input counterpart to the illustrative EarnProtection. Each host gets
// its own private session; both the homepage and developer example use this.
export {accountIntent as accountEarnIntent, type AccountEarnResult, type AccountIntent} from "./account.ts";
import {AccountProtection} from "./account.ts";
import {simulateAccount} from "./account-evidence.ts";
export class AccountEarnProtection extends AccountProtection {
  constructor(){super(simulateAccount);}
}
