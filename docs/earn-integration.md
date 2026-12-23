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
