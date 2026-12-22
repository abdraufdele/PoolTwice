import {Networks, StrKey} from "@stellar/stellar-sdk";
import {BPS, CASH, evaluateHoldings} from "./decision.ts";
import {expireDeposit, intentFor, simulateDeposit, type DepositEvidence} from "./deposit.ts";
import {freshnessMs, mainnetReader, readBeans, Unverified, vaults} from "./mainnet.ts";

type Beans = Awaited<ReturnType<typeof readBeans>>;
export type PortfolioEvidence = {deposit: DepositEvidence; beans?: Beans; reason?: string};

export async function simulatePortfolio(amount: bigint, invest: boolean, reader = mainnetReader()): Promise<PortfolioEvidence> {
  // Establish the network before starting the time-sensitive ledger reads.
  const network = await reader.getNetwork().catch(() => null);
  if (network?.passphrase !== Networks.PUBLIC) {
    return {deposit: {status: "Unknown", intent: intentFor(amount, invest), checkedAt: Date.now(),
      reason: "Couldn’t verify Stellar mainnet."}};
  }
  const paired = {
    getNetwork: async () => network,
    getHealth: reader.getHealth.bind(reader),
    getLedgerEntries: reader.getLedgerEntries.bind(reader),
    simulateTransaction: reader.simulateTransaction.bind(reader),
  };
  // A failed Beans read must not hide a successful Meru simulation.
  const [deposit, source] = await Promise.all([
    simulateDeposit(amount, paired, invest),
    readBeans(paired).then(beans => ({beans}), error => ({
      reason: error instanceof Unverified ? error.message : "Couldn’t read the Beans position. Try again.",
    })),
  ]);
  return {deposit: expireDeposit(deposit), ...source};
}

const unknown = (reason: string) => ({status: "unknown" as const, reason});

export function evaluatePortfolio(evidence: PortfolioEvidence, amount: bigint, invest: boolean, cap: bigint, now = Date.now()) {
  const {deposit: d, beans: b} = evidence;
  if (d?.status !== "Simulated") return unknown(d?.reason || "Missing Meru simulation.");
  if (!b || evidence.reason) return unknown(evidence.reason || "Missing Beans holdings.");
  if (typeof cap !== "bigint" || cap < 0n || cap > BPS) return unknown("Enter a cap from 0 to 100% with up to two decimal places.");
  if (amount > CASH) return unknown("This deposit exceeds the 1,000 USDC sample cash balance.");

  const expected = intentFor(amount, invest);
  const matches = (Object.keys(expected) as (keyof typeof expected)[]).every(k => d.intent?.[k] === expected[k]);
  if (!matches || b.network !== expected.network || b.asset !== expected.asset || b.vault !== vaults.Beans ||
      (invest ? !(d.supplied > 0n) : d.supplied !== 0n)) {
    return unknown("The evidence doesn’t match this USDC deposit.");
  }

  const ledgers = [d.referenceLedger, d.accountLedger, d.ledger, d.configLedger, b.ledger, b.configLedger];
  if (![now, d.checkedAt, d.expiresAt].every(Number.isSafeInteger) || d.checkedAt > now ||
      d.expiresAt <= now || d.expiresAt > d.checkedAt + freshnessMs + 5000 ||
      !ledgers.every(n => Number.isSafeInteger(n) && n > 0) ||
      Math.max(...ledgers) - Math.min(...ledgers) > 2 || b.configLedger < b.ledger ||
      Math.max(d.accountLedger, d.referenceLedger) > d.ledger || d.configLedger < d.ledger) {
    return unknown("Evidence expired or ledger readings disagree. Simulate again.");
  }

  const strategies = [b.strategy, d.strategy];
  const pools = [b.pool, d.pool];
  if (![...strategies, ...pools].every(id => typeof id === "string" && StrKey.isValidContract(id) &&
        id !== expected.asset && !Object.values(vaults).includes(id)) ||
      pools.some(pool => strategies.includes(pool)) || (b.strategy === d.strategy && b.pool !== d.pool)) {
    return unknown("Pool or strategy evidence is incomplete or conflicting.");
  }
  // Both pool IDs have been bound to the same public network above.
  return evaluateHoldings(b, {total: d.totalBefore, invested: d.investedBefore,
    supply: d.supplyBefore, idle: d.idleBefore}, amount, d.shares, d.supplied, b.pool === d.pool, cap);
}
