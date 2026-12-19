# PoolTwice: implementation plan

Use this plan with [research and winner notes](./research-and-winner-notes.md). This is a build checklist, not a claim that the milestones are already complete.

**Goal:** Before a saver signs a Stellar Earn deposit, show whether it increases their exposure to a pool they already depend on, offer a smaller amount that fits their chosen cap, and verify what actually settled.

## Summary: what’s best for PoolTwice

**Build one thing exceptionally well:** show a saver how much they can deposit without exceeding their own shared-pool exposure limit, then let them sign that smaller amount.

1. **Preview:** In the illustrative demo, two vaults use the same pool. Depositing 1,000 USDC takes modeled shared exposure from 50% to 100%; 600 USDC fits the user’s 80% cap.
2. **Prove it:** A **Why?** button shows both routes, the shared contract, and what the percentage is measured against. Missing or stale data says **Can’t verify**.
3. **Finish it:** Sign the smaller deposit on testnet and show a ledger-verified receipt. Include one normal deposit that passes so judges see it isn’t a hard-coded warning.
4. **Validate it:** Once the flow works, let one wallet developer choose a supported pair and see whether the check changes their proposed deposit.

**Stack:** TypeScript, Next.js, and the Stellar SDK. **First milestone:** one signed testnet deposit with a verified receipt.

## What ships, in priority order

1. **Deposit preview with a usable smaller amount.** Show current shared exposure, exposure at the requested amount, and what fits the user's cap. Put **Use smaller amount** in the same signing flow.
2. **One-click Why?** Show both vault routes, the shared contract, checked ledger, and coverage gaps. Prove that an idle deposit can still buy pool exposure through the shares minted.
3. **Verified testnet receipt.** Reject an over-cap request in this app, sign the smaller deposit, and link the finalized transaction. Show what settled separately from what was modeled or simulated.
4. **One drop-in Earn integration.** Once the signed flow works, ship a typed endpoint and a small example widget for a wallet's existing Deposit screen.

## Stack

- **TypeScript, React and Next.js:** one repository for the web app, server API and thin CLI. All three use the same decision engine.
- **Stellar JS SDK and Soroban RPC:** read vault balances, allocations and strategy configuration; simulate exact deposits; submit signed testnet transactions; verify finalized results. Reuse the [DeFindex TypeScript SDK](https://github.com/defindex-io/defindex-sdk) where useful; use RPC or [typed contract bindings](https://developers.stellar.org/docs/build/guides/dapps/soroban-contract-init-template) for missing evidence.
- **Varial (formerly Freighter):** start with one browser wallet for testnet signing. Never ask for or store private keys. See the [Stellar signing guide](https://developers.stellar.org/docs/build/guides/freighter/sign-soroban-xdrs).
- **Rust only if needed for a testnet fixture.** Prefer an existing or redeployed DeFindex testnet setup. No new production contract, Python backend, or database for v1.
- **Vitest, Playwright and GitHub Actions:** deterministic tests in ordinary PRs; live smoke tests are separate.

Keep the calculation independent of RPC, UI and wallet libraries. Put on-chain reads and protocol adapters in one layer, deposit preparation and signing validation in another, and receipt verification in its own layer. Share typed request and response schemas between the API, CLI and interface.

## Milestones

### 1. Prove one testnet deposit before building the UI
- [ ] From a documented test account and supported vault, simulate an unsigned deposit, sign it with a test wallet, submit it, and retrieve the finalized transaction.
- [ ] Verify the vault, asset and actual deposit amount in the ledger. Save a sanitized fixture and explorer link. Document how a judge can fund or initialize their own account. If using controlled testnet fixtures, label them clearly.

### 2. Trace both mainnet evidence cases
- [ ] Trace Beans and Meru through DeFindex to the same Blend Fixed pool. Trace two distinct strategies to the same Gami/Upshift downstream vault as evidence only, not a second transaction demo. Do not infer pools below that vault without evidence.
- [ ] Key destinations by network and contract ID. Return paths, ledger/time, allocations, and coverage gaps through the API and CLI. Reject stale or materially inconsistent snapshots; keep mainnet read-only.

### 3. Turn the trace into a decision
- [ ] Start with USDC and supported positions. Compute before/after exposure using pro-rata ownership of the vault's existing and projected holdings, not just the transfer created by the new deposit. Show the denominator next to the percentage: checked USDC positions plus in-scope wallet cash, not the user's entire portfolio. Surface positions the check could not evaluate.
- [ ] Use integer base units and explicit rounding. Recommend no more than the cap permits, and re-evaluate the exact proposed amount before signing. Return **Within cap**, **Over cap**, or **Can't verify**; unknown exposure isn't zero. If unresolved exposure could change the decision, return **Can't verify** and withhold the maximum and signing action.
- [ ] Replay the illustrative portfolio: 1,000 USDC in Beans plus 1,000 USDC in the wallet; full Meru deposit raises modeled shared exposure from 50% to 100%; 600 USDC fits an 80% user-set cap. Add a clear no-overlap pass and an auto-invest-off case that still buys exposure to existing holdings. Label illustrative numbers separately from on-chain observations.

### 4. Connect the verdict to signing and settlement
- [ ] Build one screen: choose vault and amount, see the shared destination and change in exposure, choose **Use smaller amount**, then sign on testnet. A one-click **Why?** shows both vault paths, contract IDs, the checked ledger, coverage and the distinction between observed data and modeled exposure.
- [ ] Do not prepare an over-cap, stale, or unverifiable deposit in this app. Bind the checked account, network, asset, vault, amount and relevant settings to the prepared transaction. Recheck when inputs or materially relevant state change. Verify the returned signed transaction matches the prepared transaction before submission. The cap is app-level, not network-wide.
- [ ] Track Proposed → Simulated → Submitted → Confirmed/Failed; keep an unresolved hash pending/unknown rather than calling it confirmed or failed. Show requested and deposited amounts, network, transaction link and observed destination only when the events prove it. Label modeled or simulated routes separately. If the signed demo uses different contracts from the mainnet examples, show both networks and clearly identify the testnet setup. See [Stellar's transaction guide](https://developers.stellar.org/docs/learn/fundamentals/transactions/operations-and-transactions).

### 5. Make it reproducible and validate the user workflow
- [ ] Ship a hosted demo, wallet-free evidence replay, short backup video, pinned fixtures, and a clean-checkout README with prerequisites, funding instructions and no secrets.
- [ ] After the signed flow works, ship one typed deposit-check endpoint and a sample Earn widget beside an existing Deposit button. Return the verdict, smaller amount only when verifiable, evidence, and coverage gaps. Drive both from the same decision engine.
- [ ] Have an independent wallet or Earn-app developer pick a supported pair and state the original proposed action before seeing the result. Record whether they keep, resize or decline the deposit and where they would call the check. Stretch: call it from their test Earn screen and verify the testnet receipt. Publish attributable feedback only with permission; no pilot or adoption claim if none happened.

## Code-quality gate

- [ ] Enable strict TypeScript, validate external input and RPC responses at runtime, and pin Node, pnpm and the lockfile. Keep the decision deterministic with recorded fixtures; use exact units instead of floating-point amounts.
- [ ] Make `pnpm verify` run formatting checks, lint, type checks and deterministic tests in CI. Include a production build check. Keep testnet checks separate so transient RPC outages don't break ordinary PRs.
- [ ] Cover the exact cap and one base unit over, no overlap, distinct strategies sharing a destination, auto-invest off, insufficient balance, stale or missing data, malformed inputs, a changed transaction, wallet rejection, failed submission and a hash that never confirms. Assert outcomes, not just coverage percentage.
- [ ] In Playwright, verify an over-cap proposal, the smaller offer, a normal pass and the visible receipt/error states. Use a controlled wallet stub for deterministic browser tests, and separately record a real wallet-signed testnet run.
- [ ] Require a clean checkout and an unaided end-to-end test before calling it judge-ready. If the independent trial is missing, say so.

**First Codex task:** get one testnet vault deposit from unsigned transaction to verified receipt and turn that receipt into a fixture.
