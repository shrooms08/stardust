/** A transaction as Horizon lists it for an account. */
export type AccountTransaction = { source_account: string; created_at: string };

/**
 * How many test-dollar claims were paid on `day` (YYYY-MM-DD, UTC): the transactions the sponsor
 * sent itself. Ones sent to it by others, such as top-ups, are not counted. The few it sends for its
 * own upkeep (a trustline, a Blend loan) are, so on such a day the count is a little high.
 */
export function claimsOn(records: AccountTransaction[], sponsor: string, day: string): number {
  return records.filter(
    (record) => record.source_account === sponsor && record.created_at.startsWith(day),
  ).length;
}
