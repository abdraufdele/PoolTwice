# Check a deposit in an Earn form

Run `npm run dev` and open [the example](http://localhost:3000/earn). The [form](../app/earn/page.tsx) uses the [TypeScript API](../lib/earn.ts) directly. No wallet or backend is needed for mainnet previews.

Create one checker per form. Amounts are bigint token units (10,000,000 per USDC). The cap is in basis points (8,000 means 80%). The second argument controls auto-invest.

```ts
import {EarnProtection, earnIntent} from "./lib/earn.ts";

const checker = new EarnProtection();
const intent = earnIntent(1_000n * 10_000_000n, true, 8_000n);
const result = await checker.check(intent);
if (result) {
  console.log(result.verdict, result.reason, result.expiresAt, result.canSign);
  console.log(result.original, result.revised);
}
```

- Use `earnIntent` for the supported mainnet Meru deposit. It binds the USDC asset, minimum equal to amount, public demo account and illustrative portfolio of 1,000 USDC in Beans, 1,000 liquid USDC and zero Meru shares. Unsupported inputs return `unknown`. The portfolio does not represent the depositor’s actual holdings.
- Display `pass`, `over` or `unknown` (Can’t verify). Each preview includes its `decision`, Beans holdings and exact `evidence.deposit` with checked time, route and ledger when available. A failed resize can leave the original over cap.
- Offer a smaller amount only when `result.canUseSmaller` is true. On explicit selection call `checker.useSmaller(result, intent)` with the latest result and unchanged form intent. Use the returned `intent` and update the field only if `selected` is true. The candidate passed an independent simulation. It is not a maximum.
- Call `checker.clear()` on each edit and unmount. Ignore superseded responses (`undefined`). Results are snapshots. At `expiresAt` (Unix milliseconds), on visibility changes and before acting, replace the snapshot with `checker.review(currentIntent)`. Run a fresh check after expiry.
- `eligibleAmount` identifies a passing amount under the sample cap. Mainnet always has `canSign: false`. For the separate [Varial Testnet flow](../app/wallet.tsx), `testnetSigningEligibility(flow, check, intent)` checks a live `TestnetProtection` session using its own XLM units and policy. A true result allows wallet preparation only. Keep the existing wallet, position, transaction and receipt checks.

## Actual public-account input (mainnet preview, supported slice only)

The same reusable checker is used by the homepage's **Check a public Stellar account** section and the developer example at [/earn/#account](http://localhost:3000/earn/#account). This is distinct from the illustrative checker above.

```ts
import {AccountEarnProtection, accountEarnIntent} from "./lib/earn.ts";

const checker = new AccountEarnProtection();
// publicAccount is a valid public Stellar G-address entered by the user.
const intent = accountEarnIntent(publicAccount, 100n * 10_000_000n, true, 8_000n);
const result = await checker.check(intent);
if (result) {
  console.log(result.scope, result.verdict, result.reason, result.expiresAt);
  console.log(result.original?.evidence.portfolio, result.original?.decision);
  // Only after an explicit resize choice and review of the separate simulation:
  if (result.canUseSmaller) {
    const selected = checker.useSmaller(result, intent);
    // Update host inputs only when selected.selected is true.
    console.log(selected.intent, selected.eligibleAmount, selected.canSign);
  }
}
```

- Coverage is **available USDC plus the known Beans and Meru USDC vault share positions only**. The available balance subtracts selling liabilities. Actual share tokens are read from each supported vault, then valued from its reported managed funds and share supply. Other wallet assets and vault positions are excluded, never silently treated as zero.
- The entered public account is the exact deposit source/depositor. The checker verifies both share balance responses and compatible fresh ledger data (including ownership reads before or at the simulated deposit ledger). Insufficient cash, incomplete ownership or conflicting evidence gives `unknown`. It never falls back to sample values.
- The exact calculation includes both existing vault positions, considers idle vs invested funds, aggregates by the verified underlying pool contract, and moves cash into share value once. Cap verdicts compare unrounded integer ratios. Valuation display is rounded. A proposed smaller amount is conservative, not asserted to be the maximum.
- Use `clear()` on all material edits and unmount, discard superseded responses, and `review(currentIntent)` before a host decision and when expiry arrives. `useSmaller` only accepts the current result and unchanged intent, independently verified with compatible positions. Its returned `intent` includes the newly selected amount and the same account and policy.
- `eligibleAmount` describes the measured preview only; `canSign` is **always false** on mainnet. Never send an account seed or use the preview as a whole-portfolio safety guarantee. The separately protected Testnet flow is unchanged.

## Recorded actual-account proof

The same account checker on the homepage was exercised with actual balances on Dec 23, 2026. The public demo account's 1,000 USDC deposit (2% cap) was over cap and an independently simulated 519.4318817 USDC passed; a separate anonymous existing Meru holder's 0.5 USDC deposit (92% cap) was over cap and 0.2751057 USDC independently passed. These were unsigned simulations, not executions or confirmed selections, and all evidence expired. See [the replay](http://localhost:3000/replay/) and [build plan](../plan.md) for measured amounts, times and ledgers. The separate local `/earn/#account` browser repeated the existing-holder 0.5 USDC / 92% check at about 14:03 UTC and independently returned the same 0.2751057 USDC candidate; evidence expired at 14:03:47 UTC. No ledger identifier or selection was captured for that separate run. The Earn form reuses the same API; do not treat historical data or a passing cap as signing permission.
