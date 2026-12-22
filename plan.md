# PoolTwice — build plan

**Goal:** PoolTwice protects Stellar savers from unknowingly doubling exposure to the same underlying lending pool across Earn apps. It previews a proposed deposit and calculates a smaller amount that fits the user's chosen exposure cap before signing.

**Success for the hackathon:** A judge enters an amount, sees fresh evidence of the actual route and post-deposit exposure, revises the amount, sees the revised simulation, and inspects the separate real Testnet transaction evidence. A wallet developer can reuse the same protection logic. No claim of proven market fit or guaranteed safety.

## Where we are (2026-12-22)
- [x] Next.js app, illustrative USDC over-cap/within-cap/unknown states, integer cap calculation.
- [x] Browser-signed Varial Testnet deposit: 0.06 test XLM, ledger 6,331,490. [Receipt](https://stellar.expert/explorer/testnet/tx/39e356a004771d5242ea9b70a79fc1832eef666582df272409425698093d054b). Separate SDK receipt: ledger 6,330,666. Do not repeat signing merely to reconfirm this milestone.
- [x] Live, read-only Beans/Meru holdings refresh (same Blend Fixed pool as checked Dec 19, ledger 66,081,018; evidence expires after 60 seconds; unresolved data becomes Unknown). This is evidence of current holdings, not an exact new-deposit route.
- [x] Public GitHub repo and judge walkthrough at commit 539fe0d; 19 tests and production build were reported passing.
- [ ] Exact proposed-deposit simulation tied to exposure decision; independent trial and public judge demo not yet verified.
- The existing $1,000 → $600 example uses illustrative balances; the testnet XLM receipt is not a Beans/Meru USDC deposit.

## Next task — P1: exact live deposit simulation
Continue from the release repository, not the starter ZIP. Implement a read-only unsigned Soroban simulation of the exact proposed USDC deposit in a supported DeFindex vault using the existing Stellar SDK and contract IDs. Reuse the mainnet evidence reader where appropriate.
- Use a designated funded public mainnet demo account, never a private key, signature or mainnet submission. Read the account/balance/sequence as needed. If no exact funded simulation works, show Unknown; keep dated replay and illustrative mode separate.
- Bind exact integer amount, network, vault, asset, source/depositor, minimum amounts, and invest flag to evidence. Verify actual returned deposit amount, minted shares and allocations; reconcile a matching successful deposit event and pre-deposit totals when supported. Confirm downstream strategy pool and asset as applicable. Do not treat current holdings or tiny probes as proof of the proposed deposit.
- Show checked time, ledger, contract links and exact result. Reject unsupported, missing, inconsistent, stale, reverted or mismatched data. Label compatible separate ledger results honestly; do not call them atomic.
- Add focused tests for successful exact result, mismatch, stale/failed/unsupported response. Run npm run verify once and report the actual live result or exact blocker. Keep the existing Testnet signing flow unchanged.
- Done: one exact amount can be simulated read-only and its evidence inspected, or the app explicitly reports why it cannot verify the amount. Never fabricate success. Stop after this deliverable; move P2 into Next task only once the result is known.

## Ship next, in priority order
1. [ ] **P1 — Simulate proposed deposit.** See Next task above. Use real contract responses, not another mock.
2. [ ] **P2 — Make the overlap decision depend on that evidence.** Resolve source/current and target exposure by pool contract; explicitly identify illustrative positions vs verified balances. For supported single-asset vaults, use share-based pro-rata exposure including idle funds and actual pre/post supply and allocation; account for existing target holdings only when supported. Avoid double-counting, retain integer precision, and show current → projected concentration, the user's cap, and a conservative smaller candidate. Withhold the verified verdict if evidence is incomplete. Test shared/distinct, missing routes, rounding and no-risk-increase cases.
3. [ ] **P3 — Re-simulate the changed amount and connect the user journey.** Run a second exact simulation using the smaller candidate, check that the recalculated concentration fits the cap, and make it actionable in the same UI. A verified candidate is not necessarily the mathematical maximum; don't claim it without proof. Show over-cap, revised within-cap and Unknown cases; disable the protected signing action after stale/mismatched data. On Testnet only, demonstrate the existing Varial flow and receipt with the correct approved intent; clearly label scaled XLM separately from mainnet USDC and do not imply the actual mainnet deposit can be signed here. Preserve the prior receipt as fallback.
4. [ ] **P4 — Make it useful to other Stellar Earn apps.** Expose the same typed TypeScript pre-deposit checker through one small integration example and UI/widget; include intent, verdict, checked data, revised amount and reason. Reuse one calculation/evidence engine, not duplicated logic. No new backend, paid service or protocol unless genuinely needed. An integration example is not a production partner.
5. [ ] **P5 — Public judge demo and independent feedback.** Publish a working signed-out demo and inspect it from a fresh session. Provide brief instructions, proof links, a real Testnet receipt, and a short backup video. Ask an independent Stellar wallet/Earn builder to try a supported scenario and record whether the decision changed (with user approval before contacting). Don't claim adoption if no trial happened. Confirm clean reproducible build, license choice, tests and accessible links. Target Dec 27 for rehearsal; official deadline Dec 29 at 21:00 Lagos. Submit before the deadline. Don't deploy or submit externally without user approval.

## Prize benchmark and scope
DoraHacks rules weight working product 30%, innovation 25%, market fit 25%, code quality 20%. DryTrigger's real-data-to-action design and Agent Guardrail's demonstrable rejection path are useful execution benchmarks. PoolTwice should beat a static dashboard by changing a real deposit decision with inspectable evidence. A narrowly working protection flow is worth more than disconnected features. No prize is guaranteed. Keep the existing stack, use one focused test/build gate per milestone, and maintain this checklist as work ships.
- [Official rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules)
- [DryTrigger repository](https://github.com/josiasdev/drytrigger)
- [Agent Guardrail demo](https://www.youtube.com/watch?v=110j8DubXd4)
- [DeFindex contracts](https://github.com/defindex-io/stellar-contracts) and [Stellar simulation RPC](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/simulateTransaction)

See [full implementation checklist](./docs/full-implementation-checklist.md) for supporting edge cases. When older docs disagree on priority or completion, this plan is current.
