# PoolTwice — build plan

**Goal:** PoolTwice shows Stellar savers when two Earn vaults use the same underlying pool, then calculates a smaller deposit that fits their chosen exposure cap before they sign.

**Success for the hackathon:** A judge checks a wallet deposit, sees the shared pool and a smaller amount that fits their cap, signs a clearly labeled testnet transaction, and can independently inspect the receipt.

## Where we are
- **Built:** Private hosted Next.js preview; deterministic USDC scenarios (over cap, pass, unknown), integer limit calculation, and recorded Beans/Meru mainnet evidence.
- **Verified:** Browser resize and evidence states, five local tests and production build. A separate SDK signer deposited **0.06 test XLM** in a DeFindex testnet vault; the transfer matched at ledger **6,330,666**. [Receipt](https://stellar.expert/explorer/testnet/tx/053b414cfc4004bd846e215c9328ad9fa51434582f7c8e0f875bdde819af78da).
- **Not yet verified:** Signing through the Varial browser extension. The preview is not connected to a live USDC portfolio. The testnet XLM demonstration is not the illustrative Beans/Meru transaction.

## Next task
1. **Before using Codex:** Try the existing page in a desktop browser with a funded Stellar Testnet wallet. Use **600 USDC** in the illustrative panel, then select **Sign 0.06 test XLM**. If it passes, save the explorer link and move directly to the live read-only trace below.
2. **Only if signing fails:** Use the exact error and the first prompt in [CODEX-START.md](./CODEX-START.md). Limit edits to the wallet and transaction flow. Done means a real Varial-signed transfer matches on the ledger, or the remaining manual blocker is precisely documented.

## Ship next, in order
- [ ] Verify Varial signing and receipt in the page without the builder's terminal.
- [ ] Trace Beans/Meru live read-only; prove different strategies can share a destination with the Gami/Upshift case. Return contract paths, ledger and coverage; stale or unresolved routes fail closed.
- [ ] Feed verified positions into the decision engine for supported USDC positions. Keep the preview, app-level cap and normal pass; validate exact amounts and the confirmed deposit.
- [ ] Ship one typed API/CLI example and a small Earn widget after the verified flow. Have an independent wallet developer pick a supported pair, try it, and say whether it changed their decision.
- [ ] Prepare reproducible judge access, full CI/browser checks, wallet-free evidence and a short backup video. Do not claim adoption if the independent trial didn't happen.

See [full implementation checklist](./docs/full-implementation-checklist.md) for acceptance tests and edge cases.
