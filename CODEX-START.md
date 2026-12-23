# Start PoolTwice with Codex CLI (Windows)

Continue from the existing **PoolTwice-release** Git checkout (the folder containing `package.json` and the published Git history), not a new ZIP or blank project. Keep uncommitted edits intact. This repo uses **Node.js 24 or newer** (release tested with Node 24.24.0), npm, and the committed lockfile.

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

## 3. Ship the current priority milestone (December 23)

P1–P5 local release preparation is complete at the verified `af2cf67` release checkpoint. Do not redo the old sample build. Continue P6 (MVP UX), P7 (actual supported-account portfolio), P8 (reusable real-input Earn example), P9 (public release and independent trials). [plan.md](./plan.md#next-task--p6-mvp-product-experience) overrides the old sequence; [docs/strategy.md](./docs/strategy.md) contains acceptance criteria and prompts.

Start with one small prompt for the next unfinished task; after success, checkpoint and move on. If P6's UX patch has been applied, review and verify it rather than rebuilding the interface:

> Read AGENTS.md and the current Next task in plan.md. Implement or finish P6 only, using the existing frontend and calculation/signing modules. Make PoolTwice a distinctive, accessible and responsive fintech MVP: clear shared-pool decision, original/revised deposit, live vs illustrative or replay evidence, separately labelled Testnet proof, and working developer example. Preserve verified behavior, exact integer math, mainnet read-only mode, and failure/expiry gates. Smoke-test the actual desktop and mobile browser routes; run npm run verify once. Update plan.md with actual results and stop. Do not add protocols, new contracts, unrelated features, push/deploy, sign or submit.

Use the P7–P9 prompts in [strategy.md](./docs/strategy.md) only after their predecessors are complete or truthfully cut. Keep the tested release fallback. Use `npm.cmd` and `codex.cmd` in PowerShell and one task per prompt; report the first actual blocker rather than spending another broad verification/research session. Target Dec 27 submission (deadline Dec 29, 21:00 Lagos), and never claim a guaranteed prize.
