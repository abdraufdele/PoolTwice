<img src="app/icon.svg" alt="PoolTwice logo" width="64" height="64" />

# PoolTwice

**Two savings apps. One hidden risk.**

PoolTwice is a pre-deposit concentration checker for Stellar savers and Earn products. It reveals when different savings vaults send money to the same lending pool, estimates how much of a supported portfolio would depend on that pool after a proposed deposit, and independently checks a smaller amount against the user's chosen limit.

It turns an otherwise invisible dependency into a decision **before the user signs**.

[**Live app**](https://pooltwice.netlify.app/) Â· [Try an example](https://pooltwice.netlify.app/#example) Â· [Check an account](https://pooltwice.netlify.app/#account) Â· [Developer demo](https://pooltwice.netlify.app/earn/) Â· [Recorded proof](https://pooltwice.netlify.app/replay/) Â· [Testnet receipts](https://pooltwice.netlify.app/#receipts)

**Stellar Hacks: Full Orbit Â· Live Mainnet read-only checks Â· Confirmed Testnet execution Â· 127 automated tests passed Â· MIT**

[**Pitch deck (PDF)**](docs/pitchdeck.pdf) · [Animated PowerPoint](docs/pitchdeck.pptx)

[**Pitch deck (PDF)**](docs/pitchdeck.pdf) · [Animated PowerPoint](docs/pitchdeck.pptx)

## Judge summary

- **Problem:** two apparently different Earn products may expose savings to the exact same underlying lending pool. Different brands do not necessarily mean different risk.
- **Working product:** a public, wallet-optional application with live Stellar Mainnet simulations, actual supported USDC balances, before/after exposure, and an actionable smaller amount that is checked independently.
- **Design contribution:** contract-level look-through, exact share-based accounting, a user-defined cap and a second simulation tied to the same deposit intent, with expiry and invalidation.
- **Evidence:** live public deployment independently exercised on 24 December 2026; dated Mainnet ledger evidence; three confirmed, separate Stellar Testnet deposits; 127 automated tests and a production build on the [application release](https://github.com/abdraufdele/PoolTwice/commit/2b622d0dc054f3344e2a80557e9122ef84c698ea).
- **Boundaries:** Mainnet is read-only and limited to available USDC and known Beans/Meru vault positions. Testnet execution is a separate XLM, one-vault example. No Mainnet deposits, independent customer adoption or formal partnerships are claimed.

## Contents

1. [The problem](#1-the-problem)
2. [The solution and user journey](#2-the-solution-and-user-journey)
3. [Who benefits](#3-who-benefits)
4. [What is novel](#4-what-is-novel)
5. [Architecture and Stellar integrations](#5-architecture-and-stellar-integrations)
6. [Core mechanism](#6-core-mechanism)
7. [Security and evidence lifecycle](#7-security-and-evidence-lifecycle)
8. [Run the judge demo](#8-run-the-judge-demo)
9. [Verifiable evidence](#9-verifiable-evidence)
10. [Developer integration](#10-developer-integration)
11. [Code map, testing and setup](#11-code-map-testing-and-setup)
12. [Market fit, limitations and roadmap](#12-market-fit-limitations-and-roadmap)
13. [License](#13-license)

## 1. The problem

Imagine someone has 2,000 USDC. They put 1,000 USDC into Beans and keep 1,000 USDC in cash. To spread their savings around, they decide to put the remaining 1,000 USDC into Meru.

On the surface, they now use two different apps. Underneath, the supported Beans and Meru USDC vaults can both allocate to the same Blend Fixed lending pool. If both deposits are fully invested there, their exposure to that one pool rises from 50% to 100% rather than becoming diversified.

```mermaid
flowchart LR
    S["Saver: 2,000 USDC"] --> B["Beans: 1,000 USDC"]
    S --> M["Meru: proposed 1,000 USDC"]
    B --> P["Blend Fixed lending pool"]
    M --> P
    P --> R["Up to 100% in one pool"]
    classDef caution fill:#49341f,stroke:#f7bd72,color:#fff
    class P,R caution
```

The risk is not that Beans, Meru or Blend are inherently unsafe. The risk is that a problem in a dependency shared by both vaults could affect both savings positions.

A vault is a smart contract that holds assets and issues shares representing a user's stake. A vault can put those assets to work through a strategy in another protocol. A balance in a vault is therefore not necessarily a separate underlying investment.

This is a real composability issue, not just a hypothetical architecture. The [Stellar Development Foundation explains the Blend/DeFindex/Beans stack and its integrations](https://stellar.org/blog/developers/composability-on-stellar-from-concept-to-reality). [WhaleHub's 6 December 2026 comparison](https://whalehub.io/blog/stellar-vault-yields-december-2026) identifies Blend Fixed as the underlying USDC destination for Beans and Meru. PoolTwice verifies the supported contracts and proposed allocation afresh rather than relying solely on that publication.

## 2. The solution and user journey

PoolTwice acts like a concentration check at the point of deposit:

1. **Choose an account.** Try the illustrative portfolio without a wallet, enter a public Stellar G-address, or connect Varial on Mainnet to read its public address.
2. **Enter the proposed Meru USDC deposit and your limit.** A limit of 80% means that no more than 80% of measured savings should depend on a single supported pool.
3. **Check the route.** PoolTwice reads the supported vault positions and performs an unsigned simulation of the exact proposed deposit.
4. **See the resulting concentration.** It aggregates exposures by the verified underlying pool contract, not the app's name.
5. **Choose a checked smaller amount.** If the deposit exceeds the limit and there is room, PoolTwice calculates a conservative candidate and simulates that exact amount separately. It offers selection only if the new result passes with compatible, fresh evidence.
6. **Inspect proof.** Expand the result to inspect balances, shares, simulation evidence, contract addresses, timestamps and ledgers.

```mermaid
flowchart TD
    A["Enter account, amount and limit"] --> B["Read supported positions and simulate deposit"]
    B --> C{"Evidence complete and fresh?"}
    C -->|No| U["Cannot verify: no eligible amount"]
    C -->|Yes| D{"Projected exposure within limit?"}
    D -->|Yes| V["Within limit: preview only"]
    D -->|No| E["Over limit"]
    E --> F{"Smaller candidate available?"}
    F -->|No| X["Keep original warning"]
    F -->|Yes| G["Independently simulate candidate"]
    G --> H{"Fresh, compatible and within limit?"}
    H -->|No| X
    H -->|Yes| I["Offer smaller amount"]
    I --> J["User explicitly selects preview"]
    J --> V
    classDef pass fill:#153b32,stroke:#60e2b8,color:#fff
    classDef caution fill:#49341f,stroke:#f7bd72,color:#fff
    class V,I pass
    class U,E,X caution
```

### Worked example

For the illustrative 2,000 USDC portfolio and 80% limit:

| | Before | Proposed | Revised |
| --- | ---: | ---: | ---: |
| Existing Beans allocation | 1,000 | 1,000 | 1,000 |
| New Meru deposit | 0 | 1,000 | 600 |
| Remaining cash | 1,000 | 0 | 400 |
| Total exposure to Blend Fixed | 1,000 | 2,000 | 1,600 |
| Concentration | 50% | 100% | 80% |
| Decision | Within limit | **Over limit** | **Within limit** |

These are rounded illustrative amounts assuming full pool investment. The application derives actual post-deposit share value and invested amounts from the live simulation; it does not assume every deposit always invests entirely into the pool. Live candidate amounts can change.

**No money moves on Mainnet.** Selecting a smaller amount changes the preview. It does not authorize, sign or submit a transaction, and it is not investment advice.

## 3. Who benefits

| Beneficiary | Need | PoolTwice's value |
| --- | --- | --- |
| Stellar savers | Understand whether savings in multiple apps share the same underlying risk | See combined supported exposure and an amount that fits their own chosen limit before moving funds. |
| Wallet / Earn product developers | Make risk disclosures actionable at the deposit screen | Embed a reusable TypeScript checker with a verdict, reason, evidence, candidate and expiry instead of building the logic from scratch. |
| Fintechs offering stablecoin savings | Explain hidden protocol dependencies to non-technical customers | Present a comprehensible before/after decision within the supported Earn workflow. |
| Reviewers and integrators | Distinguish a real contract route from an assumed diagram | Inspect the exact pool ID, dated ledger context, simulation evidence and testable source. |

The first consumer segment is a saver with Beans/Meru USDC holdings. The first integration target is a Stellar wallet or Earn application that offers supported USDC vaults. The current MVP is not a general treasury risk platform; these are intended users, not claimed customers.

## 4. What is novel

PoolTwice's contribution is the combination of **look-through concentration accounting and a transaction-specific, independently checked corrective amount before signing**.

| Approach | Question it answers |
| --- | --- |
| Yield comparison | What rates do different products advertise? |
| Portfolio / vault analytics | What do I currently hold, and where is some of it allocated? |
| Transaction simulation | What would this particular contract invocation do? |
| PoolTwice | What would this deposit do to my combined supported pool exposure, would it break my limit, and what smaller exact amount passes a fresh second check? |

PoolTwice uses the identities of the underlying lending pool contracts to group existing positions and the proposed deposit. It accounts for the share supply, idle cash, invested funds and the exact allocation observed during simulation. It then makes the result usable in a consumer deposit form or a developer integration.

Existing disclosures and dashboards already identify shared protocol dependencies. For example, [WhaleHub's vault comparison](https://whalehub.io/blog/stellar-vault-yields-december-2026) documents the Beans/Meru overlap. PoolTwice does **not** claim to be the first project to discover that relationship or the first DeFi risk tool. The differentiation is the pre-deposit decision and independently simulated correction, rather than a static risk label.

## 5. Architecture and Stellar integrations

The application is a static Next.js / React frontend and a typed TypeScript decision engine. The browser communicates with Stellar RPC through the Stellar SDK. No custom PoolTwice smart contract, custody service, signing server or account database is required for the Mainnet preview.

```mermaid
flowchart TD
    S["Saver: homepage"] --> AP["AccountEarnProtection"]
    V["Optional Varial public address"] --> S
    D["Wallet / Earn developer demo"] --> AP
    E["Illustrative example"] --> EP["EarnProtection / ProtectionFlow"]
    AP --> A["Account reader + exact deposit simulation"]
    EP --> P["Sample portfolio + exact deposit simulation"]
    A --> RPC["Stellar Mainnet RPC"]
    P --> RPC
    RPC --> BE["Beans vault"]
    RPC --> ME["Meru vault"]
    BE --> BS["Beans strategy"]
    ME --> MS["Meru strategy"]
    BS --> BL["Blend pool contract identity"]
    MS --> BL
    A --> C["Exact exposure + intent / expiry gate"]
    P --> C
    C --> UI["Verdict â€¢ candidate â€¢ evidence"]
    T["Separate Testnet XLM flow"] --> TW["Varial sign + recheck"]
    TW --> TV["DeFindex Testnet vault"]
    TV --> TR["Confirmed transaction receipt"]
```

### Integration map

| Integration | Role in the working product |
| --- | --- |
| [Stellar RPC / Soroban](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/simulateTransaction) | Reads account/trustline and contract state; simulates precise unsigned invocations and returns authorization, result and diagnostic event evidence. |
| [DeFindex](https://github.com/defindex-io/stellar-contracts) | Existing supported vaults and strategies; share accounting, managed funds and deposit allocation. |
| [Blend](https://stellar.expert/explorer/public/contract/CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD) | The shared lending pool observed in verified Beans/Meru Mainnet checks. |
| [Stellar JavaScript SDK](https://github.com/stellar/js-stellar-sdk) | XDR, RPC, network and address validation, transaction construction and contract event interpretation. |
| [Freighter-compatible wallet API](https://github.com/stellar/freighter) | Varial public-address connection on Mainnet; separate wallet signing on Testnet. |
| Next.js, React, TypeScript, Node.js | Customer interface, typed integration, reusable decision logic, tests and static export. |

These are implemented integrations or dependencies, not endorsements or partnerships. PoolTwice deliberately reuses existing Stellar financial infrastructure rather than deploying a new vault.

## 6. Core mechanism

### 6.1 Resolve and verify the exact intent

The real-account flow in [account-evidence.ts](lib/account-evidence.ts) reads both known vault share balances before the simulated deposit. [deposit.ts](lib/deposit.ts) checks the actual account, authorized USDC trustline, available balance after selling liabilities, source/depositor, asset, amount and minimum. It inspects the simulated authorization tree, returned shares, strategy allocation and corresponding contract events. Vault and strategy configuration are checked against the reported allocation.

Ledger compatibility, freshness, network, account and all material deposit parameters are validated. Missing data is not silently interpreted as zero.

### 6.2 Count underlying exposure, not branded balances

For each supported vault:

```text
vault position value = owned shares Ã— total managed funds / total shares
pool exposure        = owned shares Ã— invested funds / total shares

measured portfolio = available USDC + Beans position value + Meru position value

exposure[pool ID] = sum of every supported position allocated to that pool
```

For a Meru deposit of amount `A`, simulated minted shares `M` and pool supply `S`, the engine projects:

```text
cash'           = cash - A
owned Meru'     = owned Meru + M
share supply'   = share supply + M
total managed'  = total managed + A
invested'       = invested + S
idle'           = idle + A - S
```

The original and projected portfolios are valued separately. Cash transferred into the vault is not counted twice. The calculation covers the measured positions only.

[account-decision.ts](lib/account-decision.ts) uses `bigint` and shared integer denominators rather than floating-point percentages. USDC has seven decimal places. Caps use basis points (8,000 = 80%). The verdict uses the exact inequality:

```text
overLimit = poolExposureNumerator Ã— 10,000 > capBps Ã— portfolioNumerator
```

Display rounding does not determine eligibility. Boundary tests cover the exact cap and a single base unit beyond it.

### 6.3 Recheck the smaller amount

When a supported pool would exceed the cap, the candidate conservatively budgets each additional token unit as exposed to the destination pool. It is not asserted to be the maximum. If existing exposure already exceeds the cap, the engine does not guess a deposit that will repair it.

The candidate is simulated independently. The original and revised checks must agree on account, intent scope, pool/strategy identities and compatible ledger/position evidence. Only a fresh passing candidate can be selected.

```mermaid
sequenceDiagram
    actor U as Saver
    participant F as AccountEarnProtection
    participant R as Stellar RPC
    participant M as Exposure engine
    U->>F: Check public account, deposit, cap
    F->>R: Read both vault share balances
    F->>R: Read funding, config and simulate exact deposit
    R-->>F: Position, route, ledger, allocation and shares
    F->>M: Evaluate before and after
    M-->>F: Verdict and possible conservative candidate
    alt Candidate is available
        F->>R: Independently read and simulate candidate
        R-->>F: New evidence
        F->>M: Check compatible evidence and cap
        M-->>F: Within limit or blocked
        F-->>U: Offer selection only if passing
    else No valid candidate
        F-->>U: Verdict and reason
    end
    Note over U,F: Mainnet preview only, no signatures or submission
```

## 7. Security and evidence lifecycle

| Control | Implemented behavior |
| --- | --- |
| Exact intent binding | Account, network, USDC asset, vault, amount, minimum, invest mode, portfolio and user cap belong to the same check. |
| Freshness | Evidence expires 60 seconds after the reference ledger closes. Compatible actual-account reads span no more than two ledger numbers; ownership must not postdate the simulated deposit. |
| Temporal retry | Up to three complete fresh attempts for qualifying transient ledger/time mismatch, with a 25-second retry-start budget; no mixing abandoned evidence or retrying semantic failures. |
| Edits and stale responses | Material edits, wallet-account/network changes, disconnection and expiry invalidate selection. Superseded async responses cannot revive an old result. |
| Fail closed | Unavailable, unauthorized, conflicting, unsupported or stale evidence yields **Can't verify**. Replay is historical only. |
| Mainnet separation | Public address access only; no seed phrase, transaction signature, auth-entry signature or Mainnet submission. Mainnet integration always returns `canSign: false`. |
| Separate Testnet policy | The XLM flow computes an actual one-vault position and checks the wallet, balance, reserve, liabilities, fee, expiry and transaction before the protected signing/submission steps. |

The cap is an application-level rule, not an on-chain constraint on the user's wallet. It cannot prevent actions outside PoolTwice.

## 8. Run the judge demo

### 60-second walkthrough (no wallet, no signup)

1. Open [pooltwice.netlify.app](https://pooltwice.netlify.app/) and select **Try an example**.
2. Keep 1,000 USDC, 80% limit and the default auto-invest setting. Click **Check 1000 USDC**.
3. See whether the two apps share a pool and compare the before/after exposure. On the 24 December public run, the proposed 1,000 USDC was over the limit; 600 USDC independently passed.
4. Click **Use smaller amount** if offered. The input and result change to the checked candidate. Expand **View proof and compare both checks** to inspect the evidence.
5. Open [Testnet proof](https://pooltwice.netlify.app/#receipts), then the confirmed ledger link. This is a separate real Testnet transaction, not an executed Mainnet USDC deposit.

If live data cannot be verified, use the [dated replay](https://pooltwice.netlify.app/replay/) to inspect historical observations. It does not enable signing or amount selection. The [25-second recorded backup](docs/pooltwice-2026-12-23.webm) is from the 23 December local release, not the newer interface.

### Real balances in a public account

Open [Check my savings](https://pooltwice.netlify.app/#account). No wallet is required. Copy an example address below and enter its listed amount and limit:

| Public account | Amount (USDC) | Limit |
| --- | ---: | ---: |
| `GB5YZBYYL2SQIBPF25H3MLSM3CKIHMVNC25FFIMFYXPE3ADTBOW4QPG3` | 1,000 | 2% |
| `GBAJXVN2AH43CJ2K3IVPRZAFIKQLXNR4LVQZLQO5E3DUG3CCGM4L2ASZ` | 0.5 | 92% |

The second account held existing Meru shares in the recorded checks. Both are public demonstration inputs, not private keys or customer accounts controlled by PoolTwice. Balances, allocation and live results may change; use the freshest output rather than expecting a fixed answer.

## 9. Verifiable evidence

### 9.1 Live public release (24 December 2026)

The application source was committed as [2b622d0](https://github.com/abdraufdele/PoolTwice/commit/2b622d0dc054f3344e2a80557e9122ef84c698ea), with 127 passing tests and a successful static production build. The deployed website was independently exercised from a signed-out browser at approximately 12:47 UTC on 24 December.

| Check on public deployment | Original result | Independently checked smaller amount | Selection |
| --- | --- | --- | --- |
| Illustrative 1,000 USDC / 80% cap | 50% â†’ â‰ˆ100%; over limit | 600 USDC â†’ â‰ˆ80% | Passed |
| Real public Meru holder 0.5 USDC / 92% cap | â‰ˆ88.18% â†’ â‰ˆ95.13%; over limit | 0.2751056 USDC â†’ â‰ˆ92% | Passed |

Homepage, developer page, replay and Testnet proof opened without a Netlify login. No Mainnet signature or transaction occurred. The browser's ledger IDs were not captured in that run. The separately recorded SDK and earlier browser ledger evidence below is not represented as the public run's ledger.

The local Varial extension was also exercised: the wrong network was rejected, Mainnet public address connection succeeded, and an account without a verifiable authorized USDC trustline correctly produced Can't verify. The later manual public-address check succeeded. This verifies the connection and failure behavior, not a Mainnet transaction.

### 9.2 Mainnet: exact unsigned simulation evidence

Example portfolio uses 1,000 USDC in Beans and 1,000 USDC cash; cap 80%.

| Check on 23 December | Amount | Exposure | Verdict at check | Ledger |
| --- | ---: | ---: | --- | --- |
| 12:23:00 UTC | 1,000 USDC | 50% â†’ â‰ˆ100% | Over cap | [66,147,432](https://stellar.expert/explorer/public/ledger/66147432) |
| 12:23:06 UTC | 600 USDC | 50% â†’ â‰ˆ80% | Within cap | [66,147,433](https://stellar.expert/explorer/public/ledger/66147433) |

The second simulation was separate, not a scaled-down first result. The first live route proof on 22 December simulated 1,000 USDC, minted 9,157,204,931 base share units and supplied 1,000 USDC to Blend Fixed ([ledger 66,129,995](https://stellar.expert/explorer/public/ledger/66129995)).

### 9.3 Mainnet: actual account evidence

On 23 December the first public account had 25,971.5940877 available USDC and zero Beans/Meru shares. The second public vault holder had 0.8500999 available USDC, zero Beans shares and 58,032,206 Meru base share units worth approximately 6.3373275 USDC (measured total â‰ˆ7.1874274 USDC).

| Case, UTC | Proposed / revised (USDC) | Cap | Projected exposure | Verdict at check | Simulation ledger |
| --- | ---: | ---: | ---: | --- | --- |
| A Â· 13:51:17 | 1,000 | 2% | â‰ˆ3.86% | Over | [66,148,491](https://stellar.expert/explorer/public/ledger/66148491) |
| A Â· 13:51:22 | 519.4318817 | 2% | â‰ˆ2% | Within | [66,148,492](https://stellar.expert/explorer/public/ledger/66148492) |
| B Â· 13:57:09 | 0.5 | 92% | â‰ˆ95.13% | Over | [66,148,562](https://stellar.expert/explorer/public/ledger/66148562) |
| B Â· 13:57:12 | 0.2751057 | 92% | â‰ˆ92% | Within | [66,148,562](https://stellar.expert/explorer/public/ledger/66148562) |

Case B's exact simulations minted 4,578,602 and 2,519,199 base share units respectively, and supplied the exact proposed amount in each check. [Recorded proof](https://pooltwice.netlify.app/replay/) and the [build plan](plan.md) include read ledgers, expiry and supported position details.

On 24 December, the SDK independently repeated the sample 1,000 â†’ 600 USDC checks at [66,164,499](https://stellar.expert/explorer/public/ledger/66164499) and [66,164,500](https://stellar.expert/explorer/public/ledger/66164500), and the real holder's 0.5 â†’ 0.2751056 USDC check across [66,164,500](https://stellar.expert/explorer/public/ledger/66164500)â€“[66,164,501](https://stellar.expert/explorer/public/ledger/66164501).

**All of these Mainnet observations are expired historical unsigned simulations.** An explorer ledger shows the observed ledger context, not a transaction receipt for a simulation. No historical amount is eligible for a current decision.

### 9.4 Stellar Testnet: confirmed execution

A separate protected XLM flow demonstrates that the application-level decision can lead to an actual wallet transaction. In the 22 December gate test, 0.1 test XLM exceeded the 0.001% user cap ([ledger 6,384,577](https://stellar.expert/explorer/testnet/ledger/6384577)); a separately simulated 0.0401036 test XLM fit ([ledger 6,384,578](https://stellar.expert/explorer/testnet/ledger/6384578)). Those checks expired. The following confirmed deposits are separate transaction records, including the later protected browser deposit.

| Confirmed transaction | Test XLM | Ledger | Explorer receipt |
| --- | ---: | ---: | --- |
| Protected Varial browser deposit, charged fee 0.0029841 test XLM | 0.0401186 | 6,400,913 | [bd245e91â€¦0985](https://stellar.expert/explorer/testnet/tx/bd245e91347d20f11bb2fa26ab0579e8f4ffcf8b77a6dcf48a80069202a30985) |
| Earlier Varial browser demo | 0.06 | 6,331,490 | [39e356a0â€¦054b](https://stellar.expert/explorer/testnet/tx/39e356a004771d5242ea9b70a79fc1832eef666582df272409425698093d054b) |
| Earlier temporary SDK signer | 0.06 | 6,330,666 | [053b414câ€¦f78da](https://stellar.expert/explorer/testnet/tx/053b414cfc4004bd846e215c9328ad9fa51434582f7c8e0f875bdde819af78da) |

The protected receipt was checked through Testnet RPC for success and the exact native XLM transfer to the vault. These are Testnet XLM deposits into one existing DeFindex vault, **not** execution of the Mainnet Beans/Meru USDC example.

### 9.5 Contract identities

All contracts below were already deployed by ecosystem protocols. PoolTwice does not claim to deploy or own them. Click to inspect the full address.

| Network | Contract | Explorer |
| --- | --- | --- |
| Mainnet | Circle USDC Stellar Asset Contract | [CCW67Tâ€¦MI75](https://stellar.expert/explorer/public/contract/CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75) |
| Mainnet | Beans USDC vault | [CBNKCUâ€¦B2S3](https://stellar.expert/explorer/public/contract/CBNKCU3HGFKHFOF7JTGXQCNKE3G3DXS5RDBQUKQMIIECYKXPIOUGB2S3) |
| Mainnet | Meru USDC vault | [CCA2ZJâ€¦F5HR](https://stellar.expert/explorer/public/contract/CCA2ZJP5BVRXYTQH4FAGHCAUMRYCXVC4CRYC2NXHWMR7TIVX36U7F5HR) |
| Mainnet | Meru strategy observed in simulation | [CDB2WMâ€¦VSAP](https://stellar.expert/explorer/public/contract/CDB2WMKQQNVZMEBY7Q7GZ5C7E7IAFSNMZ7GGVD6WKTCEWK7XOIAVZSAP) |
| Mainnet | Shared Blend Fixed lending pool | [CAJJZSâ€¦YBXBD](https://stellar.expert/explorer/public/contract/CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD) |
| Testnet | DeFindex XLM vault | [CCLV4Hâ€¦GSF6](https://stellar.expert/explorer/testnet/contract/CCLV4H7WTLJQ7ATLHBBQV2WW3OINF3FOY5XZ7VPHZO7NH3D2ZS4GFSF6) |

## 10. Developer integration

The [live developer example](https://pooltwice.netlify.app/earn/) uses the same checker as the homepage, with both illustrative and real-account intents. The typed API is available directly in [lib/earn.ts](lib/earn.ts); it is source-level integration, not a separately published package or REST endpoint.

```ts
import { AccountEarnProtection, accountEarnIntent } from "./lib/earn.ts";

const checker = new AccountEarnProtection(); // one instance per form

// Example public address; replace with the user's public G-address.
const publicAccount = "GBAJXVN2AH43CJ2K3IVPRZAFIKQLXNR4LVQZLQO5E3DUG3CCGM4L2ASZ";
const intent = accountEarnIntent(
  publicAccount,
  5_000_000n, // 0.5 USDC in base units
  true,       // auto-invest
  9_200n      // 92% in basis points
);

const result = await checker.check(intent);
if (result) {
  console.log(result.verdict, result.reason, result.expiresAt);
  console.log(result.original, result.revised);

  // Expose this action only while result.canUseSmaller is true.
  // On explicit user selection:
  // const selected = checker.useSmaller(result, intent);
  // if (selected.selected) updateForm(selected.intent);
}
```

Read `publicAccount` from your host form in a real integration. Use `clear()` on material edits and unmount; discard superseded responses, and call `review(currentIntent)` before using results or when expiry/visibility changes. The host must maintain its own user authorization and transaction validation. Mainnet `canSign` is always false. See the [integration guide](docs/earn-integration.md) for the full contract.

## 11. Code map, testing and setup

### Repository map

| Path | Purpose |
| --- | --- |
| [app/page.tsx](app/page.tsx), [app/account-preview.tsx](app/account-preview.tsx) | Main customer flow, example and real-account previews |
| [app/earn/page.tsx](app/earn/page.tsx), [lib/earn.ts](lib/earn.ts) | Developer example and typed integration interface |
| [lib/mainnet.ts](lib/mainnet.ts), [lib/deposit.ts](lib/deposit.ts) | RPC, contract configuration and simulation/event validation |
| [lib/account-evidence.ts](lib/account-evidence.ts), [lib/account-decision.ts](lib/account-decision.ts), [lib/account.ts](lib/account.ts) | Measured positions, exact exposure and account-bound eligibility |
| [lib/portfolio.ts](lib/portfolio.ts), [lib/decision.ts](lib/decision.ts), [lib/protection.ts](lib/protection.ts) | Illustrative exposure and independent resize logic |
| [lib/fresh-check.ts](lib/fresh-check.ts), [lib/read-only-wallet.ts](lib/read-only-wallet.ts) | Bounded temporal retry and wallet address/network verification |
| [app/wallet.tsx](app/wallet.tsx), [lib/testnet-protection.ts](lib/testnet-protection.ts) | Separate Testnet XLM protection and wallet execution |
| [app/replay/page.tsx](app/replay/page.tsx) | Historical, non-signable Mainnet replay |
| [test/](test/), [plan.md](plan.md) | Regression tests, implementation milestones and detailed chronological evidence |

### Testing and reproducibility

**24 December 2026:** 127 automated tests passed on Node.js 24.24.0, and the static production build passed. The local Windows production build also succeeded before the source was pushed. The current application release adds the optional read-only wallet, customer UX and fresh-ledger retry to the verified engine.

| Covered behavior | Where to inspect |
| --- | --- |
| Route, managed funds, authorization and contract events | [mainnet tests](test/mainnet.test.mjs), [deposit tests](test/deposit.test.mjs) |
| Exact ratios and conservative allocation | [decision tests](test/decision.test.mjs), [portfolio tests](test/portfolio.test.mjs), [account decision tests](test/account-decision.test.mjs) |
| Actual account binding, missing ownership, cap and incompatible evidence | [account tests](test/account.test.mjs) |
| Independent resize, expiry, input changes, retry, delayed results | [protection tests](test/protection.test.mjs) |
| Mainnet public-address wallet and network mismatch | [read-only wallet tests](test/read-only-wallet.test.mjs) |
| Testnet position, signing eligibility, transaction and receipt behavior | [Testnet protection tests](test/testnet-protection.test.mjs), [transaction tests](test/transaction.test.mjs) |

Local desktop and mobile layout/navigation smoke checks were performed. The deployed desktop browser was tested separately with live Mainnet RPC, including both smaller-amount selections. The tests include fixtures with holdings in both vaults; the public actual-account example with existing shares held Meru shares only. Tests are not a third-party audit or evidence of commercial adoption.

### Run locally

```bash
git clone https://github.com/abdraufdele/PoolTwice.git
cd PoolTwice
npm ci
npm run verify
npm run dev
```

Use Node.js 24.24.0 (the verified runtime) and the committed lockfile. On Windows PowerShell, use `npm.cmd` if scripts are restricted. Open http://localhost:3000/. The live Mainnet flows require browser access to Stellar RPC; replay works without it.

`npm run verify` runs `npm test` and the production build. Next.js exports a static site in `out/` with directory indexes for `/earn/` and `/replay/`. The separate `scripts/testnet-smoke.mjs` sends a Testnet transaction; it is not run by verification and is not required to reproduce the judge walkthrough.

## 12. Market fit, limitations and roadmap

Stellar already has meaningful wallet-native Earn integrations. The SDF [composability article](https://stellar.org/blog/developers/composability-on-stellar-from-concept-to-reality) reports that average deposits at Beans grew to nearly three times their earlier size following the vault integration, while over 70% of the users who tried Earn kept using it. DeFindex's [Seevcash integration case study](https://www.defindex.io/blog/seevcash-growth) illustrates how fintech teams can bring Stellar-native yield into existing customer applications. SDF's [DeFi security guidance](https://stellar.org/blog/ecosystem/stellar-defi-security-standards-and-best-practices) emphasizes managing concentration risk and understanding dependencies.

These are evidence of ecosystem relevance, not measured demand for PoolTwice. The adoption hypothesis is to embed the checker in an existing supported deposit flow, where a warning can change a choice at the right moment. Independent saver and Earn-builder trials, integration feedback and production adoption remain unverified.

| Built today | Not claimed today / next work |
| --- | --- |
| Public read-only Mainnet experience with real balances and a wallet-optional demo | Whole-wallet or all-protocol risk rating; all asset/strategy coverage |
| Beans/Meru comparison, underlying pool resolution and a passing smaller candidate when evidence permits | Guaranteed safety, optimal allocation, maximum deposit or yield recommendations |
| Reusable typed Earn checker | Production integration or commercial partner |
| Actual protected one-vault Testnet XLM deposit | Cross-vault Mainnet USDC execution, custody or wallet-wide on-chain enforcement |
| Public signed-out demo, dated replay, receipts, tests and reproducible build | Independent user validation, third-party audit and broader protocol coverage |

Next steps: validate the decision screen with independent savers and wallet developers; extend supported assets and strategy graphs only after contract semantics and valuation are verified; explore host-app signing integration after a security review. Current unsupported cases continue to fail closed.

## 13. License

PoolTwice is released under the [MIT License](LICENSE).

Copyright (c) 2026 abdraufdele.

Built on Stellar for Stellar Hacks: Full Orbit. **Know where your savings really go before you sign.**
