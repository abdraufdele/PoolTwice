# PoolTwice

## 60-second judge walkthrough

Two Earn vaults can put your savings into the same lending pool. PoolTwice checks the proposed deposit against your exposure cap and independently simulates a smaller amount when there’s room. **No wallet or signature is needed for this walkthrough.**

1. **0–15 seconds · Simulate.** Open the [main preview](https://pooltwice.netlify.app/). Keep Meru, 1,000 USDC, an 80% cap and auto-invest on. Click **Try an example**, then **Check 1000 USDC**. If the RPC is unavailable, open the [dated replay](https://pooltwice.netlify.app/replay/) for the recorded comparison.
2. **15–30 seconds · Inspect the overlap.** Read the shared-pool diagram and before/after percentage. Open **View proof and compare both checks** to inspect pool IDs and exact calculations. In the recorded run, Beans and Meru both used [Blend Fixed](https://stellar.expert/explorer/public/contract/CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD). The illustrative portfolio held 1,000 USDC in Beans, 1,000 USDC cash and zero Meru shares. The cap allowed 1,600 USDC per pool.
3. **30–45 seconds · Compare the two checks.** The result offers a smaller amount only after its own check passes. Open **View proof and compare both checks**, then **Simulation evidence** on both cards. On 23 Dec 2026, 1,000 USDC was **Over cap**. A second, exact 600 USDC simulation was **Within cap**. Live amounts can change. Choose **Use smaller amount** only if offered. This updates the preview and leaves mainnet signing disabled.
4. **45–60 seconds · Inspect proof.** Open [Receipts](https://pooltwice.netlify.app/#receipts) and follow the protected Varial ledger link. This is a separate real Testnet XLM deposit. Stop before connecting a wallet.

**Actual public-account check (additional judge proof).** Open [the account preview](https://pooltwice.netlify.app/#account), enter the public demo address `GB5YZBYYL2SQIBPF25H3MLSM3CKIHMVNC25FFIMFYXPE3ADTBOW4QPG3`, 1,000 USDC and 2% cap; keep auto-invest on. On Dec 23, 2026, the live browser returned Over cap at ≈3.86%, and independently verified 519.4318817 USDC Within cap. A second anonymous public vault-holder example included existing Meru shares and independently verified 0.2751057 USDC instead of 0.5 USDC at a 92% cap. See [recorded proof](https://pooltwice.netlify.app/replay/) for exact snapshots and ledgers. Fresh results may differ. Neither historical candidate is selectable or signable.

**Offline backup** · [Download the 25-second judge clip](./docs/pooltwice-2026-12-23.webm). It uses browser captures from 23 Dec 2026. The simulation evidence has expired.

## Demo routes

**Public-account preview:** the homepage and Earn example also include a read-only account check at `#account`. Enter a public G-address, never a secret key. Its bounded scope is actual available USDC and known Beans/Meru share positions; unsupported assets and vaults are not covered. The illustrative sample remains separate. Both mainnet previews have signing disabled and return Can’t verify for missing, stale or conflicting data.


| Live route | What to try |
| --- | --- |
| [`/`](https://pooltwice.netlify.app/) | Live unsigned mainnet checks. In **Change example settings**, choose **Example vault · route unavailable** to see **Can’t verify**. |
| [`/earn/`](https://pooltwice.netlify.app/earn/) | Try **Check deposit** with the same inputs. The [TypeScript integration guide](./docs/earn-integration.md) covers intent, verdicts, expiry and signing eligibility. |
| [`/replay/`](https://pooltwice.netlify.app/replay/) | Recorded, expired mainnet results from 23 Dec 2026: two actual-account examples and the earlier illustrative check. No RPC required. No selection, approval or signing. |
| [`/#receipts`](https://pooltwice.netlify.app/#receipts) | Confirmed protected Testnet deposit and earlier receipts. |

The illustrative checks use a public demo account for simulation and sample portfolio balances. The actual-account checks use the entered public address and measured supported positions. Evidence expires 60 seconds after the reference ledger closes. Edits invalidate the result. If actual-account evidence expires, its last verified cards remain clearly historical, without an eligible amount or selection control. If evidence expires, conflicts or is incomplete, run a fresh check. The recorded comparison is always separate. A passing amount meets the selected in-app cap for that check only.

## Run locally

Tested with **Node.js 24.24.0** and the committed npm lockfile. From the project directory run

```sh
npm ci
npm run verify
npm run dev
```

On Windows PowerShell, use `npm.cmd` if script execution is restricted. For local development, open http://localhost:3000/. `npm run verify` runs the tests and production build. The static site is in **`out/`**. Serve that directory over HTTP with directory indexes enabled for `/earn/` and `/replay/`. The live flows need browser access to Stellar RPC. The replay works without that connection.

## Confirmed Stellar Testnet deposits

Three separate deposits into the [DeFindex Testnet vault](https://stellar.expert/explorer/testnet/contract/CCLV4H7WTLJQ7ATLHBBQV2WW3OINF3FOY5XZ7VPHZO7NH3D2ZS4GFSF6). The protected flow checked the connected account’s test XLM and vault shares under its own cap.

| Run | Test XLM deposited | Ledger and receipt |
| --- | ---: | --- |
| Protected Varial browser deposit · charged fee 0.0029841 test XLM | 0.0401186 | [6,400,913](https://stellar.expert/explorer/testnet/tx/bd245e91347d20f11bb2fa26ab0579e8f4ffcf8b77a6dcf48a80069202a30985) |
| Earlier Varial browser demo | 0.06 | [6,331,490](https://stellar.expert/explorer/testnet/tx/39e356a004771d5242ea9b70a79fc1832eef666582df272409425698093d054b) |
| Earlier temporary Node SDK signer | 0.06 | [6,330,666](https://stellar.expert/explorer/testnet/tx/053b414cfc4004bd846e215c9328ad9fa51434582f7c8e0f875bdde819af78da) |

The optional `scripts/testnet-smoke.mjs` sends a new Testnet transaction. It is excluded from verification and the walkthrough. See the [build plan](./plan.md) for dated evidence and remaining release work.

## License

PoolTwice is released under the [MIT License](./LICENSE). Copyright (c) 2026 abdraufdele.
