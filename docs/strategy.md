# PoolTwice — Full Orbit MVP and prize strategy

Updated 2026-12-23. This strategy extends [plan.md](../plan.md); it does not erase the completed P1–P5 technical evidence or assert any future milestone has passed. Deadline: **Dec 29, 2026, 21:00 Africa/Lagos**; target submission Dec 27.

## Product and distribution

**Promise:** Know where your savings really go, before you deposit. Two Earn apps may feed the same underlying lending pool; PoolTwice shows their combined supported exposure, compares your proposed deposit against your chosen cap, and independently checks a smaller amount.

**Initial user:** a Stellar saver with Beans/Meru USDC positions considering a Meru deposit. **Initial buyer/integrator:** a Stellar wallet or Earn product developer adding a pre-sign cap check. The product is an advisory check and an example integration, not a wallet, new vault, yield-ranking service, financial recommendation, universal risk rating, or audit. The mainnet experience neither signs nor moves funds. The Testnet proof is a separate one-vault XLM policy demonstration, not real-money or cross-vault USDC execution.

The MVP has one coherent action path:
1. Choose illustrative example or look up a valid public account (only when P7 is complete).
2. Enter a deposit and cap; see the supported portfolio's exposure and clear current/after states.
3. If over cap, inspect the exact independently simulated smaller amount. Explicitly choose it only when the evidence is fresh and passing.
4. Inspect expandable contract, ledger and time evidence; unresolved reads say Can’t verify, not safe. A dated replay is historical and never eligible for selection/signing.
5. Developer can open the Earn integration example and reuse the identical checker. Testnet proof and signing are separate and unmistakably labelled.

Design for comprehension before decoration: a brand mark, plain-language labels, obvious primary CTA, visible mainnet read-only state and consistent navigation. Do not use brand marks to imply partnership or endorsement. User testing and current-code proof matter more than adding pages.

## What actually earns points

| Official rubric | Existing credible evidence | Highest-value next step |
| --- | --- | --- |
| Working product (30; tie-breaker) | Exact live mainnet simulations, verified smaller candidate and confirmed 0.0401186 test XLM transfer (separate Testnet use case); local browser tests passed | Signed-out current deployment plus real-account read-only case; replay fallback |
| Innovation (25) | Resolve exposure by exact pool ID across supported vaults, before an intended deposit; calculate and re-check the reduced amount | Actual public account portfolio and expiry-safe result; no broad analytics |
| Market fit (25) | Real ecosystem composability and saver/Earn integrator persona, **not** validated demand | Three independent saver trials, one developer scenario and integration feedback |
| Code quality (20) | Typed modules, integer precision, changing-intent guards, tests (100 passed on existing release), MIT license and export | Complete focused tests and browser entry-point checks; preserve fail-closed state and reproducibility |

[Full Orbit organizer overview](https://www.risein.com/programs/stellar-hacks-full-orbit) confirms the top ten share $10,000 in XLM and welcomes developer tooling. See [official competition rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules). The 30/25/25/20 rubric was checked earlier; complete submission contents are not publicly available. No claim of official ranking, guaranteed prize, percentage chance, or exclusive category. The sample below is a set of independently findable public artifacts, not a verified exhaustive entrant list or test of every competitor.

### Relevant prior winners (2026)

- [Olio, APAC Payments & Consumer first place](https://www.risein.com/blog/builder-spotlight-from-hackathon-curiosity-to-building-olio-on-stellar): familiar private payment flow and distinctive design; organizer checked working code against demos. Testnet won the hackathon, but later grant application needed traction. Borrow the practical product journey and honest execution evidence, not another privacy feature.
- [HackMeridian official results](https://www.hackmeridian.com/2026): Genesis winner Nest unified Stellar DeFi research and execution; third-place 4ward made a specific invoice FX risk understandable; Scale second-place TroqPay put yield in existing business payments. Make PoolTwice's one consequential decision easy to grasp, rather than matching their breadth.
- [Stellar Pro organizer recap](https://www.risein.com/blog/stellar-pro-hackathon-153-builders-85-projects-and-a-path-to-enterprise): Genesis first-place Pera Wallet integrated DeFindex into a wallet; Scale third-place Mono tested live anchor reliability. Focused composability and live developer checks can be award-worthy.

### Public current-competition benchmarks

- [Stellar Gatecheck](https://github.com/mohamad824/stellar-gatecheck): builder reports recipient preflight, concrete repair plans, 12 seeded Testnet repair→payment cases, accessible demo and multiple integration surfaces. It explicitly discloses zero external pilots. Strongest analogy: precise pre-sign decision + correction + proof, so make PoolTwice equally easy to run. It solves recipient readiness rather than shared-pool concentration.
- [Orbitra public proof package](https://orbitra.zerovant-labs.tech/docs/hackathon/overview): builder documents policy-controlled cross-chain settlement, historical Testnet proofs, pending fresh R3 browser-signing verification and scope limitations. Learn from dated release proofs; avoid copying its scope.
- [Stellar OrbitGuard](https://github.com/boowenchen/stellar-orbitguard): builder documents browser simulation of policy-rejected payments and nine Testnet lifecycle transactions. Show PoolTwice's blocked and permitted paths in the same demo; do not imply PoolTwice's cap is enforced on-chain.
- [DryTrigger](https://github.com/josiasdev/drytrigger): separates live dual-source rainfall data from simulated drought-triggered Testnet settlement. Preserve equivalent live-versus-replay/Testnet labels.
- [BountyEscrow](https://github.com/bebek22-jpg/bounty-escrow-stellar): small specific problem and contract state machine. Product clarity can outrank feature count.

### Market evidence, not claimed product-market fit

- SDF's [composability article](https://stellar.org/blog/developers/composability-on-stellar-from-concept-to-reality) documents the Blend/DeFindex/Beans stack and several wallet integrations, near-tripling of Beans average deposit and over 70% retained users among those who tried Earn. This supports relevance of saver UX and composability, **not** demand for PoolTwice.
- SDF's [DeFi security standards](https://stellar.org/blog/ecosystem/stellar-defi-security-standards-and-best-practices) encourages protocol-level concentration limits and clear disclosures of dependencies and risk. PoolTwice's bounded saver-level check is aligned with this concern, not an endorsement, audit, or compliance guarantee.
- [WhaleHub's Dec 6 snapshot](https://whalehub.io/blog/stellar-vault-yields-december-2026) independently documented Beans and Meru sharing Blend Fixed. Do not claim to invent visibility into overlap. The distinct workflow is an exact **proposed-deposit** simulation, user's cap, independently re-simulated correction and inspectable freshness.
- [DeFindex's Seevcash case study](https://www.defindex.io/blog/seevcash-growth) identifies a real wallet integration path. Seevcash or a known Stellar wallet/Earn builder are useful trial candidates, not current customers or partners. Contact only with user approval. No dependence on a reply.

## Implementation and acceptance

### P6: MVP UX

Keep existing calculations, signatures, RPC behavior and proof routes. Review the logo and color/type system, landing hierarchy, main action and responsive decision views. Above the fold, show the problem in one sentence, a primary interactive CTA and clear distinction between example and mainnet read-only use. Show original and revised amount, projected shared exposure and cap, why blocked, freshness, supporting evidence, and next action. Verify keyboard/phone layout, error/unavailable/expiry paths and direct exported routes. No fake dashboard statistics or decorative empty sections; avoid migrating frameworks.

**Done when:** actual desktop and mobile browser smoke test passes current home, Earn, replay and Testnet proof; existing live mainnet checker and Testnet gate still work, and `npm run verify` passes. Keep same P5 release fallback until public deployment succeeds.

### P7: Actual supported-account portfolio, read-only

Do not infer user wallet balances from a public demo account or ask for a seed. A valid public Stellar address is enough to read the supported slice. Use existing network, verified USDC asset and known Beans and Meru contracts. The simulation source/depositor must be this same account and exact intended deposit. Use current readable available USDC (including any relevant restrictions/liabilities), both actual share balances, total supply, managed funds and idle vs invested positions. Match known strategy/asset and exact underlying pool ID. Count total supported valuation and combined shared-pool exposure once: transferring USDC into a vault moves from cash into share value, not additive portfolio value; idle shares may participate in existing invested holdings. Keep exact integer ratios and conservative rounding; do not round into a false pass.

Label scope **USDC + known Beans/Meru only**. Unsupported other positions are excluded, not shown as zero or assumed absent; this is not the complete wallet balance or diversification proof. An actual zero needs a verified read establishing zero under the contract/account semantics. Missing balance or unreadable share amount, inconsistent asset/account, stale evidence, unsupported route/config or incomplete valuation must return Unknown. A valid account with insufficient USDC should not be simulated using a different funded account. If unsupported inputs would prevent a truthful verdict, return Unknown. Mainnet signing remains disabled even for a passing result.

Show before/after concentration, selected cap, exact cash and share values, timestamp/ledger and supported coverage. Use an independently re-simulated smaller candidate with fresh compatible ledger and position evidence. Bind account/network/asset/vault/amount/portfolio/cap/invest mode/expiry. Every edit, delayed response, expired or conflicting check invalidates previous eligibility. Never assert maximum; do not claim to prevent a transaction outside this product.

**Done when:** at least one real public-account live result is documented with exact measured cash/shares, address, pool and vault contracts, ledger/time, scope and verdict; show over-cap→independently verified smaller amount on an actually supported live account if available. Report any missing live edge case honestly instead of treating a fixture as live. Test fixtures include real zero vs unknown, nonzero shares in both vaults, insufficient cash, unsupported routes, one token unit above cap, changed account/intent, stale/conflicting/superseded result, original/revised independently simulated pass/over/unknown. Browser show sample vs actual with read-only safeguards; `npm run verify` passes. If an actual account is unfunded, unavailable or unsupported, no public account is to be funded by us, and no mainnet writes may be performed. Report precise blocker and cut unfinished real-account UI if it cannot meet the gate.

### P8: Reusable real-input API

Keep `lib/earn.ts` and its protected-session semantics, exposing one typed real-account API used by both main app and actual-account Earn example. Inputs include network, public account, supported asset/vaults, amount, mode and cap. Results include coverage, exact values/reasons/proof, freshness, pass/over/unknown, optional independently verified smaller candidate and eligibility. Session selection/review uses current evidence bound to current intent; avoid trusting a caller-modified verdict. No mainnet signing (always false); existing connected Testnet signing requires its own session/checks. Adapt docs to actual input and show wallet developers where a pre-sign decision is read. No partner claim.

**Done when:** a distinct consumer uses the same real-input checker and reflects the same fresh decision; verify actual entry point and cover stale/unsupported/mismatched/changed states, successful resize and disabled mainnet signing. Preserve illustrative example and separately labelled Testnet path. Run `npm run verify`.

### P9: Release, adoption proof and submission

Release the tested commit and matching static output to a public URL only with user approval. Fresh signed-out desktop/mobile browser test loads home, Earn, replay and proof pages without login, secret setup or wallet; runs live example, and shows honest unavailable/expired state. The real-account route is only present if it meets P7/P8 gates. A dated replay can show previous verified simulation as historical, but must never enable selection or signing. Retain Node version, exact scope and run instructions; update README top with public URL, MIT, 60-second walkthrough and links. Keep the existing Dec 23 Testnet receipt distinct from older 0.06 XLM receipts: [0.0401186 test XLM, ledger 6,400,913, fee 0.0029841 test XLM](https://stellar.expert/explorer/testnet/tx/bd245e91347d20f11bb2fa26ab0579e8f4ffcf8b77a6dcf48a80069202a30985). Default RPC getTransaction history can age out after about seven days ([Stellar RPC docs](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getTransaction)); preserve dated receipt/event evidence and working indexed explorer link. Do not repeat signing merely for video.

Record three saver trials and one developer trial if completed, with consent. Ask a saver unaided to enter a scenario, interpret shared exposure before/after, explain the proposed change, and identify what the checker does **not** prove. Ask a developer to choose a supported scenario and use the reusable example; record whether it changes a decision and if the required other-vault positions would be accessible in their workflow. Document date, role, scenario, observed result, limitations and actual trial count; no private wallet balance publication without consent, fabricated traction, or partner claims. Fix concrete blockers only. Do not delay submission awaiting external feedback.

**Release go/no-go:** working public current release with honest example/wallet modes, a reproducible exact decision changed by evidence in at least one fresh live check, independently verified resize, correct Unknown handling, linked separate Testnet receipt, public open-source code with build instructions, and accurate limitations. If real-account feature not passing, cut it rather than expose a misleading incomplete feature. If feedback is incomplete, say how many actual trials happened and submit without claiming validated demand. No public outreach/deployment/submission without user authorization. Target **Dec 27**, final deadline **Dec 29 at 21:00 Lagos**.

## Short sequential Codex prompts (one task per session)

**P6:** Use the P6 prompt in [CODEX-START.md](../CODEX-START.md). Implement only outstanding UX changes and preserve the tested engine. Verify one final time and stop.

**P7:** Read AGENTS.md and plan.md and P7 in docs/strategy.md. Implement actual-account read-only USDC + Beans/Meru portfolio using existing Stellar SDK and evidence readers: validated public address, actual readable available cash, both known vault shares, current total supply and managed funds, exact scope-bound exposure and independently re-simulated smaller candidate. Never use other demo funds, guess unknown positions, claim full wallet coverage, sign on mainnet or make any mainnet writes. Preserve demo, Testnet, freshness and integer guards. Add focused tests, run a real read-only case if supported, smoke-test through UI, run npm run verify, record actual results or precise blocker in plan.md and stop. No unrelated refactoring.

**P8:** Read AGENTS.md, plan.md and P8. Reuse P7's checker in a typed Earn API/example using actual supported inputs. Include covered assets, result evidence and expiry, rejection/failure reasons, independently confirmed selection and disabled mainnet signing. Preserve separate Testnet signing. Add short integration guide and focused tests; exercise actual example, run npm run verify, update plan.md, stop.

**P9 local prep:** Read AGENTS.md, plan.md and P9. Prepare the tested judge release with current scope, public-source-ready README, 60-second walkthrough, dated non-signable replay, exact receipt links, tested Node version and static output. Verify browser desktop/mobile direct routes, live and unavailable evidence, and current scope. Run npm run verify. Update plan.md honestly with results and blockers. Do not push, deploy, contact testers or submit without explicit authorization; stop with the tested output ready.

Prefer one focused build per milestone (no speculative research or unnecessary repeated verification), then freeze feature scope and finish. There is no guarantee of a prize.
