import assert from "node:assert/strict";
import test from "node:test";
import {Networks, StrKey} from "@stellar/stellar-sdk";
import {units, TOTAL} from "../lib/decision.ts";
import {intentFor, usdcId} from "../lib/deposit.ts";
import {vaults} from "../lib/mainnet.ts";
import {evaluatePortfolio} from "../lib/portfolio.ts";

const id = n => StrKey.encodeContract(new Uint8Array(32).fill(n));
const cash = units("1000");
const now = 1_800_000_000_000;
function sample(amount = cash, invest = true) {
  return {
    beans: {network: Networks.PUBLIC, asset: usdcId, vault: vaults.Beans, strategy: id(1), pool: id(3),
      ledger: 100, configLedger: 101, supply: cash * 2n, total: cash * 4n, idle: 0n, invested: cash * 4n},
    deposit: {status: "Simulated", intent: intentFor(amount, invest), strategy: id(2), pool: id(3),
      referenceLedger: 100, ledger: 101, accountLedger: 100, configLedger: 102,
      checkedAt: now - 2000, expiresAt: now + 50000, shares: amount, supplied: invest ? amount : 0n,
      totalBefore: cash, idleBefore: 0n, investedBefore: cash, supplyBefore: cash},
  };
}
const check = (e, cap = 8000n) => evaluatePortfolio(e, e.deposit.intent.amount, e.deposit.intent.invest, cap, now);

test("same pool across different strategies counts existing shares and newly minted shares once", () => {
  const result = check(sample());
  assert.equal(result.status, "over");
  assert.equal(result.beansShares, cash / 2n);
  assert.equal(result.before, cash);
  assert.equal(result.after, TOTAL);
  assert.equal(result.remainingCash, 0n);
  assert.equal(result.candidate, units("600"));
  assert.equal(check(sample(units("600"))).status, "pass");
  assert.equal(check(sample(units("600") + 1n)).status, "over");
  assert.equal(check(sample(), 10000n).candidate, null);
});

test("distinct pools stay separate, including an unchanged Beans position already above the cap", () => {
  const e = sample();
  e.beans.pool = id(4);
  const result = check(e);
  assert.equal(result.status, "pass");
  assert.equal(result.after, result.before);
  assert.equal(result.destination, cash);
  const over = check(e, 4000n);
  assert.equal(over.status, "over");
  assert.equal(over.candidate, null);
  e.beans.invested = cash;
  e.beans.idle = cash * 3n;
  assert.equal(check(e, 4000n).candidate, units("800"));
});

test("idle deposit buys a share of existing invested funds, even when nothing reaches the pool", () => {
  const result = check(sample(cash, false), 7400n);
  assert.equal(result.after, units("1500"));
  assert.deepEqual(result.post, {supply: TOTAL, total: TOTAL, idle: cash, invested: cash});
  assert.equal(result.status, "over");
  assert.equal(result.candidate, units("480"));
});

test("source idle, target idle, share price and strategy refund enter the pro-rata calculation", () => {
  const e = sample();
  Object.assign(e.beans, {invested: cash * 3n, idle: cash});
  Object.assign(e.deposit, {supplyBefore: cash * 3n, shares: cash * 3n, supplied: cash - 2n,
    investedBefore: cash / 2n, idleBefore: cash / 2n});
  const result = check(e);
  assert.equal(result.before, units("750"));
  assert.equal(result.post.supply, cash * 6n);
  assert.equal(result.post.idle, cash / 2n + 2n);
  assert.equal(result.after, units("1500") - 1n);
});

test("combine fractional exposure before rounding and floor the room for a smaller candidate", () => {
  const e = sample();
  Object.assign(e.beans, {invested: cash * 4n - 2n, idle: 2n});
  e.deposit.supplied -= 1n;
  assert.equal(check(e).after, TOTAL - 1n);
  assert.equal(check(e).candidate, units("600"));
  e.deposit.supplied += 1n;
  assert.equal(check(e).after, TOTAL);
  assert.equal(check(e, 5000n).candidate, null);
});

test("changing the amount or investment flag invalidates the evidence, changing the cap recalculates", () => {
  const e = sample();
  assert.equal(evaluatePortfolio(e, cash - 1n, true, 8000n, now).status, "unknown");
  assert.equal(evaluatePortfolio(e, cash, false, 8000n, now).status, "unknown");
  assert.equal(check(e, 9000n).candidate, units("800"));
  assert.equal(evaluatePortfolio(e, cash, true, 8000n, e.deposit.expiresAt).status, "unknown");
});

for (const [name, change] of Object.entries({
  "missing Beans": e => delete e.beans,
  "missing Meru pool": e => delete e.deposit.pool,
  "missing Beans strategy": e => delete e.beans.strategy,
  "stale Beans ledger": e => e.beans.ledger = 99,
  "missing expiry": e => delete e.deposit.expiresAt,
  "wrong network": e => e.beans.network = Networks.TESTNET,
  "different asset": e => e.beans.asset = id(5),
  "wrong vault": e => e.beans.vault = vaults.Meru,
  "wrong depositor": e => e.deposit.intent.depositor = id(7),
  "wrong minimum": e => e.deposit.intent.minimum = 1n,
  "same strategy with conflicting pools": e => Object.assign(e.beans, {strategy: id(2), pool: id(4)}),
  "missing supply": e => delete e.beans.supply,
  "zero supply": e => e.deposit.supplyBefore = 0n,
  "inconsistent funds": e => e.deposit.idleBefore = 1n,
  "wrong shares": e => e.deposit.shares += 1n,
  "unexplained idle allocation": e => e.deposit.intent.invest = false,
  "unsupported simulation": e => e.deposit.status = "Unknown",
})) {
  test(`withhold decision and candidate for ${name}`, () => {
    const e = sample();
    change(e);
    const result = check(e);
    assert.equal(result.status, "unknown");
    assert.equal(result.candidate, undefined);
  });
}
