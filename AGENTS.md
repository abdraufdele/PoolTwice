# PoolTwice — contributor instructions

**Goal:** PoolTwice shows Stellar savers when two Earn vaults use the same underlying pool, then calculates a smaller deposit that fits their chosen exposure cap before they sign.

**Build for:** Stellar wallets and Earn apps offering multiple USDC vaults. The saver is the beneficiary. This is an exposure check, not a safety score or investment recommendation.

## How to work
- Start at [plan.md](./plan.md), section **Next task**. Ship the next unfinished milestone in priority order. Do not redo completed milestones, rewrite the app, or spend sessions on verification without delivering a usable feature. Use focused acceptance tests and one final verify run per milestone.
- Priority: exact live deposit simulation → shared-pool exposure and resized amount → second simulation and integrated protection flow → reusable Earn integration → public demo, independent feedback and judge handoff. No generic dashboard, extra protocols, AI, or new contract unless required for the current milestone.
- A current vault allocation is not a future deposit route. Never extrapolate a small probe, invent wallet balances, or call a modeled amount verified. Bind the result to the exact deposit intent, network, asset, vault, account and fresh ledger evidence. Testnet signing stays clearly separate from mainnet simulation.
- Stack: TypeScript, Next.js, Stellar JS SDK, Node 24, npm and the committed lockfile. Keep calculation, protocol reads, signing and receipt verification separate.
- Mainnet stays read-only. Write and sign only on Stellar testnet. Never collect or commit private keys. Clearly label illustrative, recorded, simulated and confirmed results.
- Use integer token units and round an allowed deposit down. Identify pools by network plus contract ID. If data is stale, unknown or insufficient for the decision, return **Can’t verify** and withhold signing. A cap applies only inside PoolTwice.
- Recheck material inputs before submission and verify the signed transaction matches the one approved. A hash alone is not a receipt; confirm on the ledger and match the exact transfer before claiming it.
- Before handing off, run `npm run verify` or say precisely why not. Report changed files, verified behavior and remaining gaps. Only open detailed reference docs when the task needs them.

References: [research and winner notes](./docs/research-and-winner-notes.md) · [full implementation checklist](./docs/full-implementation-checklist.md).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
