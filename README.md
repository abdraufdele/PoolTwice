# PoolTwice

PoolTwice shows Stellar savers when two Earn vaults use the same underlying pool, then calculates a smaller deposit that fits their chosen exposure cap before they sign.

Wallets and Earn apps are the integration audience; savers are the users. See [Codex CLI setup](./CODEX-START.md) and the [current build plan](./plan.md).

## Run

Use Node 24+. Run `npm ci`, then `npm run dev`. `npm run verify` runs the test suite and produces the static export in `out/`.

## Judge walkthrough

1. The screen opens at an illustrative 1,000 USDC request with 1,000 already in Beans, 1,000 wallet cash, and an 80% cap.
2. Click **Use 600 USDC**. Switch destinations to see a distinct-pool pass or an unknown route. Switch off auto-invest to see how idle cash may buy exposure through a share of already-invested money.
3. Open **Why?** for the recorded mainnet overlap. This is read-only evidence, not a live position quote.
4. In a desktop browser, connect Varial on Stellar Testnet and fund its public address with [Stellar Lab](https://lab.stellar.org/account/fund) if needed. The default passing amount maps to **0.06 test XLM** for a separate proof against the [documented DeFindex testnet vault](https://github.com/defindex-io/privy-defindex-guide/blob/main/src/shared/config.ts). It is not a Beans/Meru or USDC deposit. The app verifies the exact native XLM transfer to the testnet vault; it makes no downstream routing claim.
5. If you have no wallet, use the recorded SDK-signed transaction linked on screen. The app's browser-wallet button uses the same preparation and receipt functions, but the SDK smoke is not proof of an extension signing run.

To run the live integration smoke test: `node scripts/testnet-smoke.mjs`. It creates an ephemeral funded testnet wallet, submits 0.06 test XLM, and fails unless the exact on-chain transfer is matched. No secret is persisted. Do not run it as part of offline CI.

## Scope

The preview uses a deterministic illustration, not full live portfolio discovery or a general risk assessment. No mainnet writes, private key collection, wallet partnership, or production adoption is claimed.
