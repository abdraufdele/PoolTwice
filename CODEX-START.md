# Start PoolTwice with Codex CLI (Windows)

Start from **this ZIP**, not a blank project. Extract to a new folder so you don't overwrite any local edits. Open PowerShell in the extracted `PoolTwice` folder (the one containing `package.json`). This repo uses **Node.js 24 or newer**, npm, and the committed lockfile.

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

## 3. One copyable prompt, only if the signing flow fails

> Read AGENTS.md and only the Next task section of plan.md. Continue the existing PoolTwice page. Fix the Stellar testnet Varial signing problem in app/wallet.tsx and lib/testnet.ts as needed. Here is the exact error: [paste error]. Preserve the exposure preview and mainnet read-only behavior. Verify the exact approved transfer, or report the precise manual wallet step still needed. Run npm run verify; list changed files and what was actually tested. Do not rebuild or add features.

If signing works, skip that prompt. Save the receipt and use the next unchecked milestone in `plan.md`. Give Codex one task per prompt and send Dot the first error plus relevant files or diff if it stalls. Don't paste an entire chat transcript.
