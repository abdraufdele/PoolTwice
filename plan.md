# PoolTwice — build plan

**Goal:** PoolTwice protects Stellar savers from unknowingly doubling exposure to the same underlying lending pool across Earn apps. It previews a proposed deposit and calculates a smaller amount that fits the user's chosen exposure cap before signing.

**Success for the hackathon:** A judge enters an amount, sees fresh evidence of the actual route and post-deposit exposure, revises the amount, sees the revised simulation, and inspects the separate real Testnet transaction evidence. A wallet developer can reuse the same protection logic. No claim of proven market fit or guaranteed safety.

## Where we are (2026-12-22)
- [x] Next.js app, illustrative USDC over-cap/within-cap/unknown states, integer cap calculation.
- [x] Browser-signed Varial Testnet deposit: 0.06 test XLM, ledger 6,331,490. [Receipt](https://stellar.expert/explorer/testnet/tx/39e356a004771d5242ea9b70a79fc1832eef666582df272409425698093d054b). Separate SDK receipt: ledger 6,330,666. Do not repeat signing merely to reconfirm this milestone.
- [x] Live, read-only Beans/Meru holdings refresh (same Blend Fixed pool as checked Dec 19, ledger 66,081,018; evidence expires after 60 seconds; unresolved data becomes Unknown). This is evidence of current holdings, not an exact new-deposit route.
- [x] Public GitHub repo and judge walkthrough at commit 539fe0d; 19 tests and production build were reported passing.
- [x] P1 live unsigned Meru USDC simulation with inspectable deposit, strategy and pool evidence.
- [x] P2 connects the exact Meru simulation and Beans holdings to the sample portfolio’s per-pool cap.
- [ ] Re-simulate the smaller candidate. Independent trial and public judge demo remain unverified.
- The existing $1,000 → $600 example uses illustrative balances; the testnet XLM receipt is not a Beans/Meru USDC deposit.

## Next task — P3: re-simulate the smaller candidate
Use a second exact simulation and fresh holdings to check the candidate against the selected cap. Keep the separate Varial Testnet flow and receipt clearly labeled. See P3 below.

## P2 result — 2026-12-22
- At 12:27:56 UTC, the unsigned 1,000 USDC Meru simulation and Beans funds read both reported [ledger 66,130,213](https://stellar.expert/explorer/public/ledger/66130213). Separate configuration reads at ledger 66,130,214 confirmed both paths to [Blend Fixed](https://stellar.expert/explorer/public/contract/CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD). The evidence has expired.
- The illustrative 2,000 USDC portfolio starts with 1,000 USDC budgeted for Beans, 1,000 USDC cash and zero Meru shares. This run modeled 9,977,802,561 Beans share units. The Meru simulation minted 9,157,204,930 share units, supplied 999.9999999 USDC and returned 0.0000001 USDC to the vault. The demo account supplies only the simulation intent and funding check.
- Rounded shared exposure rose from **1,000 USDC (50%) to 2,000 USDC (100%)**. At an **80% cap** the result was **Over cap**. The **600 USDC candidate is unverified** until P3. It budgets every additional token unit as exposed.
- The checker multiplies each vault’s invested funds by the sample’s fraction of the share supply. It derives Meru’s post-deposit supply and funds from the P1 events, combines matching mainnet pool IDs before rounding exposure up, and rounds the remaining deposit budget down. A separate unsigned idle simulation at ledger 66,130,131 minted shares with no new allocation. Idle deposits still participate in existing holdings.
- RPC failures, expired evidence, inconsistent ledgers, missing positions and unsupported allocations yield **Can’t verify**. P1 evidence stays inspectable if only the Beans read fails. No mainnet signing or submission occurred. The Varial Testnet flow was unchanged.
- `npm run verify` passed on Node 24 with 70 tests and the production static export.

## P1 result — 2026-12-22
- At 12:09:42 UTC the live checker simulated exactly 1,000 [USDC](https://stellar.expert/explorer/public/contract/CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75) into [Meru](https://stellar.expert/explorer/public/contract/CCA2ZJP5BVRXYTQH4FAGHCAUMRYCXVC4CRYC2NXHWMR7TIVX36U7F5HR) on [ledger 66,129,995](https://stellar.expert/explorer/public/ledger/66129995). The minimum was 1,000 USDC with auto-invest on. The [public example account](https://stellar.expert/explorer/public/account/GB5YZBYYL2SQIBPF25H3MLSM3CKIHMVNC25FFIMFYXPE3ADTBOW4QPG3) served as source and depositor for simulation only. No signature or submission occurred.
- The simulation returned 9,157,204,931 share units and allocated 1,000 USDC to the [strategy](https://stellar.expert/explorer/public/contract/CDB2WMKQQNVZMEBY7Q7GZ5C7E7IAFSNMZ7GGVD6WKTCEWK7XOIAVZSAP). The simulated transfer and supply events agreed on 1,000 USDC reaching [Blend Fixed](https://stellar.expert/explorer/public/contract/CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD). An earlier simulation returned one token unit to Meru. The UI reports the actual pool amount for each run.
- Account and configuration reads separately reported the same ledger. This dated result has expired. Select Meru, enable auto-invest and use **Simulate** for a fresh check. Evidence expires 60 seconds after the reference ledger close. RPC timeouts, insufficient available demo funds, unsupported routes or conflicting evidence yield **Can’t verify**. The cap example and Varial Testnet flow remain separate.
- `npm run verify` passed on Node 24 with 44 tests and the production static export.

## Ship next, in priority order
1. [x] **P1 — Simulate proposed deposit.** See the recorded live result above.
2. [x] **P2 — Make the overlap decision depend on that evidence.** See the P2 result above. The sample assumes no existing Meru shares.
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
