# PoolTwice — build plan

**Goal:** PoolTwice protects Stellar savers from unknowingly doubling exposure to the same underlying lending pool across Earn apps. It previews a proposed deposit and calculates a smaller amount that fits the user's chosen exposure cap before signing.

**Success for the hackathon:** A judge enters an amount, sees fresh evidence of the actual route and post-deposit exposure, revises the amount, sees the revised simulation, and inspects the separate real Testnet transaction evidence. A wallet developer can reuse the same protection logic. No claim of proven market fit or guaranteed safety.

## Where we are (2026-12-23)
- [x] Next.js app, illustrative USDC over-cap/within-cap/unknown states, integer cap calculation.
- [x] Browser-signed Varial Testnet deposit: 0.06 test XLM, ledger 6,331,490. [Receipt](https://stellar.expert/explorer/testnet/tx/39e356a004771d5242ea9b70a79fc1832eef666582df272409425698093d054b). Separate SDK receipt: ledger 6,330,666. Do not repeat signing merely to reconfirm this milestone.
- [x] Live, read-only Beans/Meru holdings refresh (same Blend Fixed pool as checked Dec 19, ledger 66,081,018; evidence expires after 60 seconds; unresolved data becomes Unknown). This is evidence of current holdings, not an exact new-deposit route.
- [x] Public GitHub repo and judge walkthrough at commit 539fe0d; 19 tests and production build were reported passing.
- [x] P1 live unsigned Meru USDC simulation with inspectable deposit, strategy and pool evidence.
- [x] P2 connects the exact Meru simulation and Beans holdings to the sample portfolio’s per-pool cap.
- [x] P3 independently re-simulates a smaller mainnet candidate and compares the verdicts.
- [x] P3b protects actual Testnet XLM deposits using the connected account’s position in the existing DeFindex vault. The separate Testnet policy replaces the scaled demo.
- [x] Protected Varial Testnet deposit of 0.0401186 test XLM confirmed at ledger 6,400,913. See the separate receipt below.
- [x] P4 exposes the typed Earn checker and a working read-only example at `/earn`.
- [x] P5 local judge release prepared and browser-tested from `out/`. See the [60-second walkthrough](./README.md) and [Earn guide](./docs/earn-integration.md).
- [ ] Independent trial and public judge demo remain unverified.
- The existing $1,000 → $600 example uses illustrative balances; the testnet XLM receipt is not a Beans/Meru USDC deposit.

## Next task — P5 publication and independent feedback
Local release preparation is complete. Publication, a fresh signed-out check of the public URL and independent feedback are still pending. External publication and outreach require approval.

## P5 local release — 2026-12-23

- **Backup.** The [25-second WebM clip](./docs/pooltwice-2026-12-23.webm) uses dated browser captures from the local release, including the live comparison, Earn form and separate receipts. Checked playback in Chrome at 1280 × 720.

- **Build.** On Node 24.24.0, `npm run verify` passed 100 tests with zero failures, TypeScript and the production build. The static export contains `out/index.html`, `out/earn/index.html` and `out/replay/index.html`. Directory indexes and direct links fixed missing route and prefetch files on a plain static server.
- **Live browser checks.** Fresh headless Chrome 159 contexts used the exported site, the real Stellar mainnet RPC, the illustrative 2,000 USDC portfolio, auto-invest on and an 80% cap. The desktop main preview used ledgers 66,147,595 and 66,147,597. The mobile Earn example used 66,147,595 and 66,147,596. Decoding the outgoing deposit requests confirmed independent 1,000 and 600 USDC simulations, matching minimums and zero signatures in each flow. Projected shared exposure was 1,999.9999999 USDC (over cap) and 1,599.9999999 USDC (within cap). Both accepted explicit selection of 600 USDC. Mainnet offered no signing action. The results have expired.
- **Failure paths.** After actual expiry both pages showed Can’t verify, preserved the 600 USDC input and removed approval. An unsupported route on the main page and an out-of-range deposit on Earn blocked selection. Blocking the RPC on each route also produced Can’t verify. The [dated replay](./app/replay/page.tsx) displays the earlier 12:23 UTC P4 pair without RPC, transaction data for signing, selectable amounts or approval controls.
- **Layout and navigation.** Tested 1366 × 900 desktop and 390 × 844 mobile browser emulation. Both layouts passed checks for horizontal overflow and clipped controls. Verified direct loads, links between pages, replay reload, receipt navigation and all three Testnet transaction links against the recorded hashes. No wallet connection, new signature or submission was needed.
- **Release boundaries.** A local pattern scan found no suspected Stellar seeds, private keys, embedded credentials or common access tokens in the tracked files, index or new source files. This was a current-tree check, not a history audit. The release includes local edits and new files that have not been committed. No push, deployment, outreach or submission occurred. A clean checkout of these changes and public access remain unverified.

## P4 result — 2026-12-23
The [TypeScript API](./lib/earn.ts), [Earn form](./app/earn/page.tsx) and [integration guide](./docs/earn-integration.md) reuse the mainnet evidence reader, exact integer exposure calculation and independent resize check. The example uses the illustrative Beans and cash balances. It is an integration example with no production partner claim.

- **Live API check.** At 12:23:00 UTC, the unsigned 1,000 USDC Meru simulation on [ledger 66,147,432](https://stellar.expert/explorer/public/ledger/66147432) projected 1,999.9999999 USDC of sample exposure to Blend Fixed. The 80% cap was 1,600 USDC. Verdict **Over cap**. Beans funds were read at ledger 66,147,431.
- **Verified resize.** At 12:23:06 UTC, a separate 600 USDC simulation and Beans funds read on [ledger 66,147,433](https://stellar.expert/explorer/public/ledger/66147433) projected 1,599.9999999 USDC. Verdict **Within cap**. Explicit selection returned 600 USDC as eligible under the sample policy. Both mainnet results had `canSign: false`. The pair expired at 12:23:46 UTC. No transaction was signed or submitted.
- **Signing eligibility.** The separate Testnet helper uses the existing connected account session. Only a fresh, selected, within-cap intent can proceed to wallet preparation. The wallet and submission rechecks remain in place.
- **Verification.** `npm run verify` passed on Node 24.24.0 with 100 tests and a production static export including `/` and `/earn`. Five focused Earn tests cover resize selection, unsupported and changed inputs, expiry, failed and superseded checks, and Testnet signing eligibility. The live run exercised the TypeScript API. Browser interaction was not independently tested for P4.

## Protected Varial Testnet receipt — recorded 2026-12-23
The user signed a protected deposit of **0.0401186 test XLM** into the existing DeFindex Testnet vault. A read-only Testnet RPC lookup confirmed ledger success, the matching transaction hash, one exact native transfer from the source to the vault, and a charged fee of **0.0029841 test XLM** (29,841 stroops) on **ledger 6,400,913**. [Transaction bd245e91347d20f11bb2fa26ab0579e8f4ffcf8b77a6dcf48a80069202a30985](https://stellar.expert/explorer/testnet/tx/bd245e91347d20f11bb2fa26ab0579e8f4ffcf8b77a6dcf48a80069202a30985).

Earlier receipts remain separate. The [prior browser deposit](https://stellar.expert/explorer/testnet/tx/39e356a004771d5242ea9b70a79fc1832eef666582df272409425698093d054b) was 0.06 test XLM at ledger 6,331,490. The [SDK deposit](https://stellar.expert/explorer/testnet/tx/053b414cfc4004bd846e215c9328ad9fa51434582f7c8e0f875bdde819af78da) was 0.06 test XLM at ledger 6,330,666.

## P3b result — 2026-12-22
The repository identifies one compatible [Testnet XLM vault](https://stellar.expert/explorer/testnet/contract/CCLV4H7WTLJQ7ATLHBBQV2WW3OINF3FOY5XZ7VPHZO7NH3D2ZS4GFSF6). This check measures concentration in that vault, including idle XLM. It makes no cross-vault overlap claim. Mainnet remains a separate read-only example.

- **Live unsigned check.** The public source of the previous Varial receipt had 9,999.7586944 test XLM, a 1 XLM reserve and 359 share units worth about 0.0598694 XLM. Available XLM excludes reserves and selling liabilities. The projection uses the maximum fee and the simulated post-deposit share value. The cap comparison uses integer ratios.
- **Over cap.** At 13:35:51 UTC on [ledger 6,384,577](https://stellar.expert/explorer/testnet/ledger/6384577), 0.1 test XLM minted 599 simulated share units and projected approximately 0.001598% against a 0.001% cap. Signing was blocked.
- **Within cap.** At 13:35:54 UTC on [ledger 6,384,578](https://stellar.expert/explorer/testnet/ledger/6384578), an independent 0.0401036 test XLM simulation minted 240 share units and projected approximately 0.0009992%. The fee limit was 1.5103063 test XLM. A fresh balance and share recheck passed with zero signatures. Both results have expired. Intermittent RPC read failures blocked earlier attempts.
- **Wallet handoff.** Connect Varial on Stellar Testnet, check an amount and cap, then select the smaller amount if it passes. Review the fee before signing. Changes to the account, network, policy, amount, transaction, balances, share position or sequence and expired evidence block the protected action. The browser rechecks before requesting a signature and before submitting. Protection applies inside PoolTwice.
- **Receipts.** The verifier matched the exact 0.06 test XLM transfer in the prior [Varial receipt](https://stellar.expert/explorer/testnet/tx/39e356a004771d5242ea9b70a79fc1832eef666582df272409425698093d054b). The later protected receipt is recorded separately above.
- **Verification.** `npm run verify` passed on Node 24 with 90 tests and a production static export.

## P3 result — 2026-12-22
Two unsigned mainnet Meru simulations used the public demo depositor, USDC, auto-invest on and a minimum equal to each requested amount. Each checked fresh Beans holdings and the route to [Blend Fixed](https://stellar.expert/explorer/public/contract/CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD). The illustrative portfolio held 1,000 USDC in Beans, 1,000 USDC cash and zero Meru shares. Its 80% cap was 1,600 USDC.

| Check (UTC) | Simulation ledger | Deposit and pool supply | Minted share units | Sample pool exposure (USDC) | Verdict |
| --- | --- | --- | --- | --- | --- |
| Original 12:45:14 | [66,130,421](https://stellar.expert/explorer/public/ledger/66130421) | 1,000 USDC | 9,157,204,928 | 1,000 → 1,999.9999999 | Over cap |
| Revised 12:45:21 | [66,130,422](https://stellar.expert/explorer/public/ledger/66130422) | 600 USDC | 5,494,322,957 | 1,000 → 1,600 | Within cap |

- The exposure amounts above round up to token units. The verdict compares exact integer ratios. The original Beans configuration read landed on ledger 66,130,422. The remaining Beans and Meru configuration and funds reads matched their respective simulation ledgers. These were separate reads and the evidence has expired.
- **Use smaller amount** requires a fresh passing second simulation and explicit selection. Edits, expiry, conflicting routes, stale responses and failed checks block approval. An earlier attempt rejected inconsistent ledger data for the revised amount. The 600 USDC result applies only to this sample and check.
- P3 originally used a scaled Testnet demo. P3b replaced that mapping with an independent check of actual test XLM balances and vault shares.
- `npm run verify` passed on Node 24 with 84 tests and the production static export. Tests include one base unit over the cap, a revised amount still over cap, expired and changed inputs, failed simulations and delayed responses.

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
3. [x] **P3 — Re-simulate the changed amount and connect the user journey.** See the P3 results and separate Testnet receipts above.
4. [x] **P4 — Make it useful to other Stellar Earn apps.** See the [integration guide](./docs/earn-integration.md) and recorded live API check above.
5. [ ] **P5 — Public judge demo and independent feedback.** Publish a working signed-out demo and inspect it from a fresh session. Provide brief instructions, proof links, a real Testnet receipt, and a short backup video. Ask an independent Stellar wallet/Earn builder to try a supported scenario and record whether the decision changed (with user approval before contacting). Don't claim adoption if no trial happened. Confirm clean reproducible build, license choice, tests and accessible links. Target Dec 27 for rehearsal; official deadline Dec 29 at 21:00 Lagos. Submit before the deadline. Don't deploy or submit externally without user approval.

## Prize benchmark and scope
DoraHacks rules weight working product 30%, innovation 25%, market fit 25%, code quality 20%. DryTrigger's real-data-to-action design and Agent Guardrail's demonstrable rejection path are useful execution benchmarks. PoolTwice should beat a static dashboard by changing a real deposit decision with inspectable evidence. A narrowly working protection flow is worth more than disconnected features. No prize is guaranteed. Keep the existing stack, use one focused test/build gate per milestone, and maintain this checklist as work ships.
- [Official rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules)
- [DryTrigger repository](https://github.com/josiasdev/drytrigger)
- [Agent Guardrail demo](https://www.youtube.com/watch?v=110j8DubXd4)
- [DeFindex contracts](https://github.com/defindex-io/stellar-contracts) and [Stellar simulation RPC](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/simulateTransaction)

See [full implementation checklist](./docs/full-implementation-checklist.md) for supporting edge cases. When older docs disagree on priority or completion, this plan is current.
