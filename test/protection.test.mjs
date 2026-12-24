import test from "node:test";
import assert from "node:assert/strict";
import {Networks, StrKey} from "@stellar/stellar-sdk";
import {units, percent} from "../lib/decision.ts";
import {intentFor, usdcId} from "../lib/deposit.ts";
import {vaults} from "../lib/mainnet.ts";
import {ProtectionFlow, protectionIntent, review} from "../lib/protection.ts";
import {EarnProtection, earnIntent} from "../lib/earn.ts";

const full = units("1000"), smaller = units("600");
const original = protectionIntent(full, true, 8000n);
const revised = protectionIntent(smaller, true, 8000n);
const id = n => StrKey.encodeContract(new Uint8Array(32).fill(n));

function evidence(amount, invest, ledger = 101) {
  const checkedAt = Date.now();
  return {
    beans: {network: Networks.PUBLIC, asset: usdcId, vault: vaults.Beans, strategy: id(1), pool: id(3),
      ledger, configLedger: ledger, total: full, invested: full, idle: 0n, supply: full},
    deposit: {status: "Simulated", intent: intentFor(amount, invest), strategy: id(2), pool: id(3),
      referenceLedger: ledger, accountLedger: ledger, ledger, configLedger: ledger, checkedAt,
      expiresAt: checkedAt + 45000, supplied: invest ? amount : 0n, shares: amount,
      supplyBefore: full, idleBefore: 0n, investedBefore: full, totalBefore: full},
  };
}

// Substitute only the network reader. The public API still runs the full pair
// and the same selection gate used by the main page.
function earnExample(t, simulate = evidence) {
  const check = ProtectionFlow.prototype.check;
  t.mock.method(ProtectionFlow.prototype, "check", function(intent) {
    return check.call(this, intent, simulate);
  });
  return new EarnProtection();
}

test("Earn returns the exact live-check inputs, both verdicts and a read-only selected amount", async t => {
  const calls = [];
  const api = earnExample(t, (n, invest) => {
    calls.push(n);
    return evidence(n, invest, 100 + calls.length);
  });
  const result = await api.check(earnIntent(full, true, 8000n));
  assert.deepEqual(calls, [full, smaller]);
  assert.deepEqual(result.intent, original);
  assert.equal(result.verdict, "over");
  assert.match(result.reason, /exceeds/);
  assert.equal(result.eligibleAmount, null);
  assert.equal(result.canSign, false);
  assert.equal(result.original.evidence.deposit.ledger, 101);
  assert.equal(result.revised.evidence.deposit.ledger, 102);
  assert.equal(result.revised.decision.status, "pass");
  assert.equal(result.canUseSmaller, true);
  // Host display data must never become the basis for approval.
  result.revised.evidence.deposit.intent.amount++;
  result.revised.amount++;
  const chosen = api.useSmaller(result, original);
  assert.deepEqual(chosen.intent, revised);
  assert.equal(chosen.verdict, "pass");
  assert.equal(chosen.eligibleAmount, smaller);
  assert.equal(chosen.canSign, false);
  assert.equal(api.useSmaller(result, original).verdict, "unknown");
  assert.equal(api.review(revised).eligibleAmount, smaller);
});

test("Earn rejects unsupported input before reading and invalidates changed or replaced results", async t => {
  let reads = 0;
  const api = earnExample(t, (n, invest) => {reads++; return evidence(n, invest);});
  for (const change of [{amount: 1}, {invest: "yes"}, {cap: 8000}, {cap: 10001n}, {amount: full + 1n},
    {network: Networks.TESTNET}, {asset: id(5)}, {source: "other"}, {vault: vaults.Beans}, {cash: 0n}, {minimum: 1n},
    {portfolio: "different"}]) {
    const result = await api.check({...original, ...change});
    assert.equal(result.verdict, "unknown");
    assert.equal(result.canSign, false);
    assert.equal(result.canUseSmaller, false);
  }
  assert.equal(reads, 0);
  const old = await api.check(original);
  const fresh = await api.check(original);
  assert.equal(api.useSmaller(old, original).verdict, "unknown");
  assert.equal(api.useSmaller(fresh, {...original, cap: 9000n}).verdict, "unknown");
  assert.equal(api.review(original).verdict, "unknown");
});

test("Earn invalidates the entire selection at the earlier deadline", async t => {
  t.mock.timers.enable({apis: ["Date"], now: 1800000000000});
  const api = earnExample(t, (n, invest) => {
    const e = evidence(n, invest);
    if (n === smaller) e.deposit.expiresAt = Date.now() + 500;
    return e;
  });
  const pair = await api.check(original);
  assert.equal(pair.expiresAt, Date.now() + 500);
  const chosen = api.useSmaller(pair, original);
  t.mock.timers.tick(500);
  const expired = api.review(chosen.intent);
  assert.equal(expired.verdict, "unknown");
  assert.equal(expired.eligibleAmount, null);
  assert.equal(expired.canSign, false);
  assert.match(expired.reason, /expired/);
});

test("Earn never offers an unverified candidate or restores a cleared response", async t => {
  const gate = Promise.withResolvers();
  const api = earnExample(t, async (n, invest) => {
    if (n === smaller) throw new Error("RPC failed");
    if (!invest) await gate.promise;
    return evidence(n, invest);
  });
  const pair = await api.check(original);
  assert.equal(pair.verdict, "over");
  assert.equal(pair.revised.decision.status, "unknown");
  assert.equal(pair.canUseSmaller, false);
  assert.equal(api.useSmaller(pair, original).eligibleAmount, null);
  const pending = api.check(earnIntent(full, false, 8000n));
  api.clear();
  gate.resolve();
  assert.equal(await pending, undefined);
  assert.equal(api.review(original).verdict, "unknown");
});

test("resize uses a second exact simulation and requires explicit selection for the new amount", async () => {
  const flow = new ProtectionFlow();
  const calls = [];
  const run = await flow.check(original, async (amount, invest) => {
    calls.push([amount, invest]);
    return evidence(amount, invest, 100 + calls.length);
  });
  assert.deepEqual(calls, [[full, true], [smaller, true]]);
  const pair = review(run, original);
  assert.equal(pair.first.decision.status, "over");
  assert.equal(pair.second.decision.status, "pass");
  assert.equal(pair.second.decision.after, units("1600"));
  assert.equal(pair.canUse, true);
  assert.equal(flow.selectedAmount(run, original), null);
  const chosen = flow.useSmaller(run, original);
  assert.equal(flow.selectedAmount(chosen, original), null);
  assert.equal(flow.selectedAmount(chosen, revised), smaller);
  assert.equal(flow.useSmaller(run, original), undefined);
  flow.clear();
  assert.equal(flow.selectedAmount(chosen, revised), null);
});

test("one token base unit above the cap fails despite the same displayed percentage", async () => {
  const flow = new ProtectionFlow();
  const intent = protectionIntent(smaller + 1n, true, 8000n);
  const run = await flow.check(intent, evidence);
  const pair = review(run, intent);
  assert.equal(percent(pair.first.decision.after), percent(pair.second.decision.after));
  assert.equal(pair.first.decision.status, "over");
  assert.equal(pair.second.decision.status, "pass");
  assert.equal(flow.selectedAmount(run, intent), null);
});

test("an in-cap original uses only its own evidence, and preserves all seven decimals", async () => {
  const flow = new ProtectionFlow();
  const run = await flow.check(revised, evidence);
  assert.equal(run.revised, undefined);
  assert.equal(flow.selectedAmount(run, revised), smaller);
  const tiny = protectionIntent(smaller - 1n, true, 8000n);
  const next = await flow.check(tiny, evidence);
  assert.equal(flow.selectedAmount(next, tiny), tiny.amount);
  assert.equal(flow.selectedAmount(run, revised), null);
});

test("fresh revised holdings can still put the exact candidate over cap", async () => {
  const flow = new ProtectionFlow();
  const run = await flow.check(original, async (amount, invest) => {
    const e = evidence(amount, invest, amount === full ? 100 : 101);
    if (amount === full) Object.assign(e.beans, {invested: units("800"), idle: units("200")});
    return e;
  });
  const pair = review(run, original);
  assert.equal(pair.second.amount, units("800"));
  assert.equal(pair.second.decision.status, "over");
  assert.equal(pair.canUse, false);
  assert.equal(flow.useSmaller(run, original), undefined);
  assert.equal(flow.selectedAmount(run, original), null);
});

test("expiry of either result blocks selection and any pending selection", async t => {
  t.mock.timers.enable({apis: ["Date"], now: 1800000000000});
  for (const stale of [full, smaller]) {
    const flow = new ProtectionFlow();
    const simulate = async (amount, invest) => {
      const e = evidence(amount, invest);
      if (amount === stale) e.deposit.expiresAt = Date.now() + 1000;
      return e;
    };
    const run = await flow.check(original, simulate);
    assert.equal(review(run, original).canUse, true);
    t.mock.timers.tick(1000);
    assert.equal(flow.useSmaller(run, original), undefined);
    const selected = flow.useSmaller(await flow.check(original, simulate), original);
    t.mock.timers.tick(1000);
    assert.equal(flow.selectedAmount(selected, revised), null);
  }
});

test("all material inputs bind selection, including a one-unit edit", async () => {
  const flow = new ProtectionFlow();
  const run = await flow.check(original, evidence);
  for (const change of [{amount: full - 1n}, {minimum: 1n}, {asset: id(4)}, {vault: vaults.Beans},
    {source: "other"}, {depositor: "other"}, {network: Networks.TESTNET}, {cap: 8001n}, {invest: false},
    {cash: 1n}, {beansBudget: 1n}, {meruShares: 1n}, {beansVault: vaults.Meru}]) {
    assert.equal(flow.useSmaller(run, {...original, ...change}), undefined);
  }
  const selected = flow.useSmaller(run, original);
  assert.equal(flow.selectedAmount(selected, {...revised, cap: 9000n}), null);
});

for (const [name, change] of Object.entries({
  "RPC failure": () => {throw new Error("unavailable");},
  "wrong exact amount": e => e.deposit.intent.amount++,
  "conflicting route": e => e.deposit.pool = id(6),
  "same-ledger contradiction": e => e.beans.supply++,
  "missing holdings": e => delete e.beans,
  "expired response": e => e.deposit.expiresAt = Date.now(),
  "older snapshot": e => Object.assign(e.beans, {ledger: 100, configLedger: 100}),
})) {
  test("no approval after a revised " + name, async () => {
    const flow = new ProtectionFlow();
    const run = await flow.check(original, async (amount, invest) => {
      const e = evidence(amount, invest);
      if (amount === smaller) change(e);
      return e;
    });
    const pair = review(run, original);
    assert.equal(pair.first.decision.status, "over");
    assert.equal(pair.second.decision.status, "unknown");
    assert.equal(flow.useSmaller(run, original), undefined);
    assert.equal(flow.selectedAmount(run, original), null);
  });
}

test("delayed original and candidate responses cannot revive an edited or superseded check", async () => {
  for (const delayed of [full, smaller]) {
    const flow = new ProtectionFlow();
    const started = Promise.withResolvers(), finish = Promise.withResolvers();
    const pending = flow.check(original, async (amount, invest) => {
      if (amount === delayed) {
        started.resolve();
        await finish.promise;
      }
      return evidence(amount, invest);
    });
    await started.promise;
    flow.clear();
    const current = await flow.check(revised, evidence);
    finish.resolve();
    assert.equal(await pending, undefined);
    assert.equal(flow.selectedAmount(current, revised), smaller);
  }
});

test("temporal inconsistency retries the complete original and resize, not earlier evidence", async () => {
  const flow = new ProtectionFlow();
  const calls = [];
  const run = await flow.check(original, async (amount, invest) => {
    calls.push(amount);
    const e = evidence(amount, invest, 100 + calls.length);
    if (calls.length === 2) e.deposit.configLedger += 3;
    return e;
  });
  assert.deepEqual(calls, [full, smaller, full, smaller]);
  assert.equal(run.original.deposit.ledger, 103);
  assert.equal(run.revised.deposit.ledger, 104);
  assert.equal(review(run, original).canUse, true);
  assert.equal(flow.selectedAmount(flow.useSmaller(run, original), revised), smaller);
});

test("persistent ledger disagreement stops after three attempts and fails closed", async () => {
  const flow = new ProtectionFlow();
  let calls = 0;
  const run = await flow.check(original, async (amount, invest) => {
    calls++;
    return {deposit:{status:"Unknown", intent:intentFor(amount,invest), checkedAt:Date.now(), reason:"Ledger readings disagree. Simulate again."}};
  });
  assert.equal(calls, 3);
  assert.equal(review(run, original).first.decision.status, "unknown");
  assert.equal(flow.selectedAmount(run, original), null);
});

test("clearing a request during a retry cannot revive it or start another attempt", async () => {
  const flow = new ProtectionFlow();
  let calls=0;
  const started=Promise.withResolvers(), release=Promise.withResolvers();
  const pending=flow.check(original, async(amount,invest)=>{
    calls++;
    if(calls===2){started.resolve();await release.promise;}
    return {deposit:{status:"Unknown",intent:intentFor(amount,invest),checkedAt:Date.now(),reason:"Ledger readings disagree. Simulate again."}};
  });
  await started.promise;flow.clear();release.resolve();
  assert.equal(await pending,undefined);
  assert.equal(calls,2);
});

test("non-temporal failures do not retry",async()=>{
  let calls=0;
  const flow=new ProtectionFlow();
  const run=await flow.check(original,async(amount,invest)=>{
    calls++;return {deposit:{status:"Unknown",intent:intentFor(amount,invest),checkedAt:Date.now(),reason:"Insufficient available USDC after selling liabilities."}};
  });
  assert.equal(calls,1);
  assert.equal(review(run,original).canUse,false);
});
