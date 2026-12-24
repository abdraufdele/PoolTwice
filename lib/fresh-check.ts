// A retry may discard an entire short-lived observation and start fresh.
// It never changes a ledger or timestamp, relaxes a predicate, or reuses
// evidence from any earlier attempt.
export const MAX_FRESH_ATTEMPTS = 3;
const startRetryBudgetMs = 25_000;

export function isTemporalRetry(reason: string | undefined): boolean {
  if (!reason) return false;
  return reason === "Ledger readings disagree. Simulate again." ||
    reason.startsWith("Ledger readings disagree. Simulate again. Read ledgers:") ||
    reason === "Evidence expired or ledger readings disagree. Simulate again." ||
    reason === "Account or simulation evidence expired or ledger readings disagree." ||
    reason === "Ledger time is stale or unavailable." ||
    reason === "Evidence expired. Simulate again.";
}

// Only retry temporal consistency failures, never unsupported inputs,
// contradictory contract events, changed balances between checks, or a
// valid over-limit decision. Each factory invocation starts a whole check.
// A canceled generation cannot initiate another read or publish a result.
export async function retryFresh<T>(
  attempt: () => Promise<T | undefined>,
  shouldRetry: (value: T) => boolean,
  current: () => boolean,
): Promise<T | undefined> {
  const deadline = Date.now() + startRetryBudgetMs;
  for (let i = 0; i < MAX_FRESH_ATTEMPTS; i++) {
    if (!current()) return;
    const value = await attempt();
    if (!current() || value === undefined) return;
    if (!shouldRetry(value) || i === MAX_FRESH_ATTEMPTS - 1 || Date.now() >= deadline) return value;
  }
}
