# Start PoolTwice with Codex CLI (Windows)

Continue from the existing **PoolTwice-release** Git checkout (the folder containing `package.json` and the published Git history), not a new ZIP or blank project. Keep uncommitted edits intact. This repo uses **Node.js 24 or newer**, npm, and the committed lockfile.

## 1. Verify without spending Codex allowance

```powershell
node --version
npm.cmd ci
npm.cmd run verify
npm.cmd run dev
```

Open the localhost URL printed in PowerShell. A Varial browser extension on Stellar Testnet and a [funded test account](https://lab.stellar.org/account/fund) are needed for signing. The preview itself needs no wallet.

## 2. Launch Codex only when there's a task

If Codex CLI is not installed, [follow OpenAI's CLI setup guide](https://learn.chatgpt.com/docs/codex/cli) or, with npm installed:

```powershell
npm.cmd install -g @openai/codex
codex.cmd --version
codex.cmd
```

If you installed with the standalone Windows installer instead of npm, use `codex` rather than `codex.cmd`. Sign in with ChatGPT on the account whose allowance you want to use. Run in this folder so Codex loads `AGENTS.md` automatically. If you use Git, initialize and commit this baseline before editing. Start with Sol/Medium for a straightforward fix; use Astra/High for a stubborn signing bug or review of amount calculations.

## 3. Start the next priority milestone

The browser-signed Varial receipt and live holdings refresh are already complete. Do not rerun them as standalone build tasks.

> Read AGENTS.md and the Next task and priority order in plan.md. Implement P1 (exact live unsigned USDC deposit simulation) in the existing app. Reuse the Stellar SDK and current mainnet evidence reader; show exact intent, result, ledger and checked time; return Unknown on missing/stale/conflicting or unsupported evidence. No mainnet writes, no keys or signing, no extrapolating small probes. Keep the existing Varial Testnet flow and illustrative example intact. Add focused tests, run npm run verify, report the exact live result or blocker, update plan.md status truthfully, and stop. Don't begin P2 yet.

After the milestone passes, continue P2–P5 in order; give Codex one task per prompt. Use `npm.cmd` and `codex.cmd` in PowerShell. Report the first actual blocker rather than starting another broad verification or research session.
