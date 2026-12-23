import {Keypair, StrKey, Transaction, TransactionBuilder} from "@stellar/stellar-sdk";
import {UNIT} from "./decision.ts";
import {invocation} from "./deposit.ts";
import {freshnessMs, requireData, Unverified} from "./mainnet.ts";
import {ProtectionSession} from "./protection.ts";
import {checkedEnvelope, depositCall, hex, NATIVE, NETWORK, VAULT} from "./testnet.ts";
import {readTestPosition, simulateTestDeposit, type TestEvidence} from "./testnet-evidence.ts";

// Testnet caps allow seven decimal places for small positions in funded wallets.
const full = 100n * UNIT;
export function testIntent(account: string, amount: bigint, cap: bigint) {
  return Object.freeze({account, amount, cap, network: NETWORK, asset: NATIVE, vault: VAULT,
    minimum: amount, invest: false, policy: "vault-share-of-available-xlm-after-fee-v1"});
}
export type TestIntent = ReturnType<typeof testIntent>;

function matches(a: TestIntent, b: TestIntent) {
  return (Object.keys(b) as (keyof TestIntent)[]).every(k => a[k] === b[k]);
}

type Position = Pick<TestEvidence, "account" | "sequence" | "balance" | "reserve" | "selling" |
  "available" | "owned" | "supply" | "total" | "ledger" | "expiresAt">;

function samePosition(a: Position, b: Position) {
  return a.account === b.account && a.sequence === b.sequence && a.balance === b.balance &&
    a.reserve === b.reserve && a.selling === b.selling && a.available === b.available &&
    a.owned === b.owned && a.supply === b.supply && a.total === b.total && b.ledger >= a.ledger;
}

export function concentration(e: TestEvidence, cap: bigint) {
  const {amount, available, balance, reserve, selling, owned, supply, total, fee, minted} = e;
  requireData(cap >= 0n && cap <= full && amount > 0n && fee > 0n &&
    reserve >= 0n && selling >= 0n && available === balance - reserve - selling && available >= amount + fee &&
    supply > 0n && total > 0n && owned >= 0n && owned <= supply &&
    minted > 0n && minted === amount * supply / total, "Inconsistent Testnet position or fee.");
  // The whole vault counts, including idle XLM. Use the actual minted shares.
  const before = owned * total;
  const after = (owned + minted) * (total + amount);
  const remaining = available - fee - amount;
  const denominator = after + remaining * (supply + minted);
  const over = after * full > cap * denominator;
  // Budget every added stroop as vault exposure. The revised fee and share
  // rounding will be measured again by an independent exact simulation.
  const room = (cap * ((available - fee) * supply + before) - full * before) / (full * supply);
  return {status: over ? "over" as const : "pass" as const,
    before: before / supply, after: after / (supply + minted),
    beforePercent: before * full / (before + available * supply),
    afterPercent: after * full / denominator, remaining,
    candidate: over && room > 0n && room < amount ? room : null};
}

function exactTransaction(e: TestEvidence, intent: TestIntent) {
  const tx = TransactionBuilder.fromXDR(e.unsigned, NETWORK);
  requireData(tx instanceof Transaction && tx.signatures.length === 0 && tx.source === intent.account &&
    tx.sequence === (e.sequence + 1n).toString() && BigInt(tx.fee) === e.fee &&
    hex(tx.hash()) === e.hash && tx.operations.length === 1 &&
    tx.timeBounds && BigInt(tx.timeBounds.maxTime) * 1000n >= BigInt(e.expiresAt),
    "Testnet envelope, sequence, fee or validity window changed.");
  const op = tx.operations[0];
  requireData(op.type === "invokeHostFunction" && !op.source && op.func.type === "hostFunctionTypeInvokeContract" &&
    op.func.invokeContract.equals(invocation(depositCall(intent.account, intent.amount))),
    "Testnet transaction differs from the requested deposit.");
  return tx;
}

type Verified = {intent: TestIntent; evidence: TestEvidence; decision: ReturnType<typeof concentration>};
export type TestPreview = Verified | {intent: TestIntent; reason: string};
export type TestCheck = Readonly<{original: TestPreview; revised?: TestPreview; selected: boolean}>;

export function testDeadline(check: TestCheck) {
  const deadlines = [check.original, check.revised].flatMap(p =>
    p && "evidence" in p ? [p.evidence.expiresAt] : []);
  return deadlines.length ? Math.min(...deadlines) : null;
}

export function secondsLeft(check: TestCheck) {
  const deadline = testDeadline(check);
  return deadline === null ? null : Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
}

export const expiredMessage = "Testnet approval expired. Nothing was submitted. Re-simulate the selected amount before signing again.";

type WalletReading = {address?: string; networkPassphrase?: string; error?: unknown};

function fresh(e: TestEvidence) {
  const now = Date.now();
  return Number.isSafeInteger(e.checkedAt) && Number.isSafeInteger(e.expiresAt) &&
    e.checkedAt <= now && e.expiresAt > now && e.expiresAt <= e.checkedAt + freshnessMs + 5000;
}

export function testFailure(error: unknown) {
  return error instanceof Unverified ? error.message : "Couldn’t read or decode the Stellar Testnet response. Try again.";
}

type Simulate = (account: string, amount: bigint) => Promise<TestEvidence>;

export class TestnetProtection extends ProtectionSession<TestCheck> {
  // Freighter can emit an error with empty fields followed by a partial reading.
  // Both revoke approval. Only a positive mismatch requires a new connection.
  observeWallet(account: string, {address, networkPassphrase, error}: WalletReading) {
    if (!error && address === account && networkPassphrase === NETWORK) return "match";
    this.clear();
    if (networkPassphrase?.trim() && networkPassphrase !== NETWORK) return "network";
    if (address && StrKey.isValidEd25519PublicKey(address) && address !== account) return "account";
    return "unavailable";
  }

  async check(intent: TestIntent, simulate: Simulate = simulateTestDeposit) {
    const {account, amount, cap} = intent;
    this.clear();
    requireData(matches(intent, testIntent(account, amount, cap)) && StrKey.isValidEd25519PublicKey(account) &&
      amount > 0n && cap >= 0n && cap <= full, "Invalid Testnet account, amount or policy.");
    const inspect = async (n: bigint): Promise<TestPreview> => {
      const requested = testIntent(account, n, cap);
      try {
        const e = await simulate(account, n);
        requireData(e.account === account && e.amount === n && fresh(e), "Testnet simulation expired or mismatched.");
        exactTransaction(e, requested);
        return Object.freeze({intent: requested, evidence: e, decision: Object.freeze(concentration(e, cap))});
      } catch (error) {
        return {intent: requested, reason: testFailure(error)};
      }
    };
    return this.pair(amount, inspect, p => "decision" in p ? p.decision.candidate : null, (original, revised) => {
      if ("evidence" in original && revised && "evidence" in revised &&
          (!samePosition(original.evidence, revised.evidence) || revised.evidence.checkedAt < original.evidence.checkedAt)) {
        revised = {intent: revised.intent, reason: "The Testnet position changed between checks. Try again."};
      }
      return Object.freeze({original, revised, selected: false});
    });
  }

  useSmaller(check: TestCheck, intent: TestIntent) {
    const {original, revised} = check;
    if (check !== this.current || check.selected || !matches(intent, original.intent) ||
        !("evidence" in original) || !fresh(original.evidence) || !revised || !("evidence" in revised) ||
        original.decision.candidate !== revised.intent.amount || !fresh(revised.evidence) ||
        revised.decision.status !== "pass") return;
    this.current = Object.freeze({...check, selected: true});
    return this.current;
  }

  approved(check: TestCheck, intent: TestIntent) {
    const active = check.selected ? check.revised : check.original;
    if (check !== this.current || !active || !("evidence" in active) || !matches(intent, active.intent) ||
        !("evidence" in check.original) || !fresh(check.original.evidence) || !fresh(active.evidence) ||
        active.decision.status !== "pass") return;
    return active;
  }

  requireApproval(check: TestCheck, intent: TestIntent) {
    if (secondsLeft(check) === 0) {
      this.clear(check);
      throw new Unverified(expiredMessage);
    }
    const active = this.approved(check, intent);
    requireData(active, "No fresh within-cap Testnet approval. Re-simulate before signing.");
    return active;
  }

  // Recheck both sides of the wallet prompt. A slow wallet read can itself
  // outlast the deadline or overlap a change reported by the watcher.
  async prepareSigning<T>(check: TestCheck, intent: TestIntent, confirm: (account: string) => Promise<T>, read = readTestPosition) {
    const transaction = await this.recheck(check, intent, read);
    const wallet = await confirm(intent.account);
    this.requireApproval(check, intent);
    return {transaction, wallet};
  }

  async recheck(check: TestCheck, intent: TestIntent, read = readTestPosition) {
    const active = this.requireApproval(check, intent);
    try {
      const position = await read(intent.account);
      requireData(this.requireApproval(check, intent) === active && position.expiresAt > Date.now() &&
        samePosition(active.evidence, position), "Testnet balance, shares, sequence or approval changed. Check again.");
      return exactTransaction(active.evidence, active.intent);
    } catch (error) {
      this.clear(check);
      throw error;
    }
  }

  signedTransaction(check: TestCheck, intent: TestIntent, signed: string) {
    const active = this.requireApproval(check, intent);
    const tx = checkedEnvelope(exactTransaction(active.evidence, intent), signed);
    const signer = Keypair.fromPublicKey(intent.account);
    requireData(tx.signatures.length === 1 && signer.verify(tx.hash(), tx.signatures[0].signature.toBytes()),
      "The connected Testnet account didn’t sign the approved transaction.");
    // Consume this approval once, before handing the transaction to the RPC.
    this.requireApproval(check, intent);
    this.clear(check);
    return tx;
  }
}
