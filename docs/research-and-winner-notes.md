# AGENTS.md — PoolTwice

## Explain it like I’m five

Imagine two shops with different piggy banks. You put coins in both so your money won’t all be in one place. But behind the counter, both shops pour the coins into the same big box. If something happens to that box, money from both piggy banks is affected.

**PoolTwice looks behind the counter before you add more money.** It says, “These look like two places to save, but they use the same box.” If you set a limit on how much you want in any one box, it shows how much more fits under that limit.

In Stellar terms, the piggy banks are savings vaults and the box is the underlying lending pool. PoolTwice traces supported vault positions to the actual pool or downstream vault contract, adds up exposure to shared destinations, and checks a proposed deposit before the user signs. Build first for a Stellar wallet or Earn-app developer; the person who benefits is a saver trying not to put too much in one place.

## What to borrow from the 2026 Stellar winners

These are strengths visible in the projects and organizer coverage, not claims about private judging.

| Winner | What made the entry strong | Apply it to PoolTwice |
| --- | --- | --- |
| **[Mono](https://www.risein.com/blog/stellar-pro-hackathon-153-builders-85-projects-and-a-path-to-enterprise)** · Istanbul Scale, 3rd | Live anchor checks helped wallet integrators decide which providers were working. | Make the verdict reusable. Return the vault addresses, shared destination, amounts and checked ledger in an API response as well as on screen. |
| **Bento Guard** · [APAC DeFi, 3rd](https://www.xitter.gq/bunkrfinance) · [Stellar SDK](https://www.npmjs.com/package/%40bentoguard/protocol-sdk) | Checked an agent’s proposed lending action before it was broadcast. | Put the cap check **before signing**. Don’t prepare an over-limit deposit in our flow; offer a smaller one. If data is stale or a relevant route is unresolved, say **Can’t verify**. Generic transaction guarding is not our novelty. |
| **[4ward](https://www.hackmeridian.com/2026)** · HackMeridian Genesis, 3rd | A specific user faced one recognizable decision: lock the exchange rate on an invoice due in 90 days. | Open with one question: **“I’m splitting my savings across two apps. Am I actually spreading the risk?”** Show the answer before explaining the technology. |
| **Pera Wallet** · [Istanbul Genesis, 1st](https://www.risein.com/blog/stellar-pro-hackathon-153-builders-85-projects-and-a-path-to-enterprise) · [README](https://github.com/feyyazcigim/pera-wallet/blob/main/README.md#check-everything) | Its testnet workflow demonstrated both a successful action and an explicit over-limit rejection. | Show both sides of the rule. Reject the requested amount in our app, then sign and submit the smaller testnet deposit. Do not present the app’s rule as a network-wide limit. |
| **Alloy** · [HackMeridian Scale, 1st](https://www.hackmeridian.com/2026) · [Repo](https://github.com/0xDanomite/alloy-stellar) | Judges could inspect mainnet evidence for actions such as a rebalance. | Close the loop with a receipt: requested amount, amount actually deposited, transaction hash, and observed destination. Separate the simulated route from what settled. |
| **[Olio](https://www.risein.com/blog/builder-spotlight-from-hackathon-curiosity-to-building-olio-on-stellar)** · APAC Payments & Consumer Applications, 1st | Its testnet integration held up when reviewers checked the code. | Publish a hosted demo and a README a judge can follow without the builder present. Use reproducible evidence and label every simulated, replayed or testnet step. |

## Build first

Use **4ward’s pitch, Pera’s pass/fail flow, and Alloy’s receipt**. One judge flow:

1. Show an illustrative portfolio with **1,000 USDC in Beans and 1,000 USDC in the wallet**. Propose depositing the wallet balance into Meru.
2. Trace both DeFindex vaults to the same Blend Fixed lending pool. Show modeled exposure rising from **50% to 100%**. Set an illustrative user-chosen **80%** cap and offer **600 USDC** instead.
3. On **testnet**, sign and submit the smaller deposit in a clearly labeled demo setup. Read the confirmed transaction back and show the receipt. If the testnet contracts differ from the mainnet examples, say so.
4. Include a second evidence case: two **different** strategy contracts pointed to the same [Gami/Upshift vault](https://stellar.expert/explorer/public/contract/CCL3WITWFFXIHV2I52ECV5DPIEOFSTU3PBPR53ILPLF2IP5KHECXRUTY). Label it a shared downstream vault, not a proven match for every lending pool underneath it.

## Evidence and launch guardrails

- **Verified:** At mainnet ledger **66,076,346**, the checked [Beans vault](https://stellar.expert/explorer/public/contract/CBNKCU3HGFKHFOF7JTGXQCNKE3G3DXS5RDBQUKQMIIECYKXPIOUGB2S3) and [Meru vault](https://stellar.expert/explorer/public/contract/CCA2ZJP5BVRXYTQH4FAGHCAUMRYCXVC4CRYC2NXHWMR7TIVX36U7F5HR) reported 100% of their managed USDC allocated via the same strategy to the same [Blend Fixed pool](https://stellar.expert/explorer/public/contract/CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD). At ledger **66,076,353**, unsigned simulations of **0.10** and **0.06 USDC** with auto-invest enabled routed both amounts to that pool. No mainnet deposit was submitted.
- **Model the shares, not just the new transfer.** Cash that initially stays idle in a vault can still buy a share of its existing pool exposure. Don’t count an unknown strategy as zero exposure.
- **Not yet verified:** The signed judge demo, wallet adoption, and coverage beyond the tested adapters. The 1,000/600 USDC example is illustrative. A user-set cap is not a safety rating, investment advice, or a guarantee against future reallocations.
- **Keep scope tight.** Ship the two evidence cases, one working deposit flow, and a verifiable receipt before adding a yield dashboard, extra assets, or AI. Ask one wallet or Earn-app developer to try the check before calling it market fit.

## How to make PoolTwice a prize contender

The goal is to prove that PoolTwice changes what someone is about to sign, not merely that two vaults overlap.

1. **Show one complete deposit decision.** Use the illustrative Beans-to-Meru example: 1,000 USDC requested, 600 USDC within the user’s example cap. Sign and submit the smaller deposit on testnet, then show the confirmed receipt. Put the real unsigned mainnet simulations one click away. Label the amounts and networks.
2. **Prove it isn’t a hard-coded warning.** Include the verified case where different strategy contracts lead to the same Gami/Upshift vault. Also show a missing or stale route returning **Can’t verify**, with no misleading pass or prepared deposit.
3. **Get specific feedback from one wallet developer.** Give them a demo they can run without the builder present. Ask what their app shows today when an Earn deposit adds to a pool the user already depends on, and where they would use this check. A concrete integration point is stronger evidence than praise. Do not describe feedback as a partnership or proven demand.
4. **Make it easy for judges to verify.** Provide a hosted demo, a README with one test command, testnet transaction links, and a short backup video. Bind the check to the exact amount, asset, destination vault, and network the user is asked to sign for. If those inputs or the quote change, rerun the check before signing. Show what settled separately from what was predicted.

**Build order:** Signed testnet flow first, wallet feedback in parallel, then polish. Skip AI, APY charts, and a new vault until the core demo works. A prize is not guaranteed.

**Pitch:** “Two apps, one pool. PoolTwice caught it before I signed.”

## What moves PoolTwice from contender to prize-favorite material

A complete demo makes it a contender. The strongest extra proof is **one independent Stellar wallet or Earn-app developer running PoolTwice on a vault pair they choose and changing a deposit decision because of the result**. It can be a proposed transaction or a testnet run; do not ask someone to risk real funds for the demo.

- **Start with their case, not ours.** Ask them to choose two supported vaults and say what they would show users today, before seeing our verdict. Run PoolTwice and record what they do next: keep the amount, reduce it, decline it, or explain why the warning is not useful.
- **Get a specific integration signal.** Ask which screen or API step would call it, what information they would show, and what would prevent adoption. A second useful signal is the developer calling the endpoint from their own test script or demo app. Invite them to share attributable feedback only with their permission. A friendly reply or a demo view is not validation. If nobody changes a decision, say so.
- **Show judges the evidence.** Publish the reproducible input, the ledger or transaction links, the before/after decision, and any caveats. Remove private wallet information from recordings or use test accounts. Distinguish independent testing, expressed integration interest, and an actual integration. None guarantees a prize.

## How to build that version

| Order | Build | Done when |
| --- | --- | --- |
| **1. Trace supported deposits** | Create a read-only adapter for the tested DeFindex vaults and the supported Blend strategy. Identify destinations by network and contract ID, not names. Keep provenance for each hop. Group the Gami/Upshift example by its shared downstream vault; do not infer unverified pools beneath it. | An API or CLI accepts the vault pair and returns the shared destination, paths, amounts, ledger, and coverage gaps. Both mainnet evidence cases replay without a hard-coded verdict. |
| **2. Turn the trace into a decision** | Compute the user’s look-through exposure before and after a proposed deposit. Model the shares acquired, not just the immediate token transfer. Use integer or fixed-point arithmetic and explicit rounding; never round an allowed amount up. Keep the user’s cap separate from any risk rating. | The example allows 600 USDC and refuses the full 1,000 USDC. Test the boundary, no-overlap, insufficient balance, stale data, and unknown routes. Missing evidence returns **Can’t verify** rather than a pass or an unsupported maximum. |
| **3. Put the decision before signing** | Build one page: choose a supported target and amount, see the trace, then use the smaller offer. Prepare a testnet transaction for the exact validated network, account, asset, vault, and amount. Invalidate the check if these inputs or the relevant chain data change. Verify the wallet-signed transaction matches the confirmed request before submitting it. Never request private keys. Keep mainnet evidence read-only. | A judge can trigger an over-cap rejection, accept the smaller offer, sign with a test wallet, and complete the deposit without help. The screen explains that this limit applies to deposits prepared through PoolTwice, not across other apps. |
| **4. Verify settlement** | Read the finalized transaction back from Stellar and verify it succeeded. Match the vault, asset, and deposit amount from the resulting ledger evidence. Show the downstream route as observed only if the events prove it; otherwise label it as a simulation or an unresolved route. | The receipt has a transaction link and distinguishes `Proposed`, `Simulated`, `Submitted`, `Confirmed`, and `Failed`. A simulation or returned hash alone never appears as confirmed. |
| **5. Package for an independent run** | Provide a hosted demo, one documented test command, pinned replay fixtures, and a small API example. Include a backup video and a passive evidence mode that does not require a wallet. Put setup, environment variables (no secrets), and testnet funding instructions in the README. | Someone outside the team can reproduce the overlap and the pass/fail cases, run the testnet flow, and inspect the transaction links without the builder’s laptop, account, or explanation. |

**Stop rule:** A signed testnet flow and one independent decision test come before new protocols, analytics charts, alerts, or AI. If access to a developer is blocked, ship the public demo and report that wallet adoption remains unverified. Do not fill the gap with an invented pilot, a hidden fixture, or a claim that a deposit was prevented outside the app.

## Near-perfect Full Orbit benchmark (98–99/100)

This is a stretch target, not an official score or prize prediction. A polished version of the current plan could score in the 90s by our estimate, but do not claim 98–99 without independent evidence that a wallet would use the check. Under the [reported Full Orbit rubric](https://www.hackathonradar.com/database/hackathon/stellar-hacks-full-orbit-2026), the targets below total 98–99 points.

| Criterion | Stretch target | Evidence to show |
| --- | ---: | --- |
| Working product | **30/30** | A judge completes the hosted flow without help: full deposit rejected by the app’s cap, smaller deposit signed on testnet, receipt verified from the ledger. Include a control that does not push shared exposure over the cap and passes. Prove the app knows when **not** to warn. |
| Innovation | **24–25/25** | Run a supported vault pair selected by someone outside the team. Show two distinct strategies converging on one destination and compute the smaller amount without a hard-coded verdict. Include the case where turning auto-invest off still buys exposure to the vault’s existing holdings. The contribution is the exact decision before signing, not a generic risk dashboard. |
| Market fit | **24/25** | An independent Stellar wallet or Earn-app developer selects the case and changes or declines their proposed deposit after seeing the verdict. Stronger evidence: they call PoolTwice from a test Earn screen and show where it fits their existing flow. Written interest alone is not equivalent to a tested integration. |
| Code quality | **20/20** | A developer can run from a clean checkout. Test shared and distinct destinations, stale data, unknown routes, rounding at the cap, and changes to the transaction before signing. Label every result as observed, simulated, or unknown; link the receipt to the finalized transaction. |

**Highest-value stretch task:** Help a wallet developer put PoolTwice into a test deposit screen. Capture the ordinary flow proposing the full amount, the same flow proposing the smaller amount after the check, and the confirmed testnet receipt. Use their vault pair and decision, with their permission to publish any attributable feedback. Keep all funds and write actions on testnet for this demonstration.

If that independent test does not happen before the deadline, ship the strongest honest demo and say what remains unverified. Do not add integrations or AI just to chase a score. The goal is to show **what changed, why, and how a judge can verify it**.
