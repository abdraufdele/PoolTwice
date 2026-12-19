# PoolTwice

PoolTwice shows Stellar savers when two Earn vaults use the same underlying pool, then calculates a smaller deposit that fits their chosen exposure cap before they sign.

Wallets and Earn apps are the integration audience; savers are the users. See [Codex CLI setup](./CODEX-START.md) and the [current build plan](./plan.md).

## Windows setup

Install Node.js 24 or newer. Open PowerShell in the PoolTwice folder containing `package.json` and run

```powershell
node --version
npm.cmd ci
npm.cmd run verify
npm.cmd run dev
```

`verify` runs the tests and builds the static export in `out/`. Open the local URL printed by `dev`, usually [http://localhost:3000](http://localhost:3000).

## 60-second wallet-free walkthrough

No wallet, account, or signature is required. The mainnet check is read-only. The USDC example uses a fixed illustrative portfolio.

1. **0–15 seconds · Refresh the evidence.** Under **Beans and Meru**, click **Refresh mainnet evidence**. Read the verdict and checked-at time. Missing, conflicting, or expired evidence shows **Unknown**. Refresh to check again. Evidence expires 60 seconds after ledger close.
2. **15–30 seconds · Inspect the routes.** Follow each vault’s strategy and pool links to Stellar Expert. Compare the two pool contract IDs. In the recorded run, both pointed to [Blend Fixed](https://stellar.expert/explorer/public/contract/CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD), so the verdict was **Both share a pool**. Both allocations came from [ledger 66,081,169](https://stellar.expert/explorer/public/ledger/66081169) and the route snapshot came from [ledger 66,081,170](https://stellar.expert/explorer/public/ledger/66081170). A fresh check will show its own ledger numbers.
3. **30–45 seconds · See why 1,000 USDC exceeds the cap.** In **Preview a deposit**, keep Meru selected, auto-invest on, and the cap at **80%**. The example starts with 1,000 USDC in Beans and 1,000 USDC in cash. Investing all the cash through Meru puts 2,000 of 2,000 USDC in the shared pool. Exposure rises from 50% to **100%**, so the preview shows **Over cap**.
4. **45–60 seconds · Resize to 600 USDC.** The cap allows 80% × 2,000 = 1,600 USDC in the pool. Beans already accounts for 1,000 USDC, leaving **600 USDC** of room. Click **Use 600 USDC**. Exposure reaches **80%** with 400 USDC left in cash. **Within cap** applies only to this illustration. Stop here without signing.

## Separate Stellar Testnet receipts

Each receipt records a separate **0.06 test XLM** deposit into a [DeFindex testnet vault](https://stellar.expert/explorer/testnet/contract/CCLV4H7WTLJQ7ATLHBBQV2WW3OINF3FOY5XZ7VPHZO7NH3D2ZS4GFSF6). Neither transaction deposited USDC into Beans or Meru. Both receipts can be inspected without a wallet.

| Signer | Testnet ledger | Receipt |
| --- | ---: | --- |
| Varial browser wallet | 6,331,490 | [Browser-signed deposit](https://stellar.expert/explorer/testnet/tx/39e356a004771d5242ea9b70a79fc1832eef666582df272409425698093d054b) |
| Temporary Node SDK signer | 6,330,666 | [Older SDK deposit](https://stellar.expert/explorer/testnet/tx/053b414cfc4004bd846e215c9328ad9fa51434582f7c8e0f875bdde819af78da) shown under **Recorded testnet proof** in the app |

The optional integration script `node scripts/testnet-smoke.mjs` creates a temporary funded testnet wallet and submits a new 0.06 test XLM deposit. It checks the exact transfer and persists no secret. Skip it for this walkthrough and offline CI.

## Scope

The preview uses a deterministic illustration, not full live portfolio discovery or a general risk assessment. No mainnet writes, private key collection, wallet partnership, or production adoption is claimed.
