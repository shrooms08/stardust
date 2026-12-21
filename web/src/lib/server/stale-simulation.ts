/**
 * Whether a transaction failed only because its simulation had gone out of date: the network stopped
 * it for want of fee for storage rent or resources, not because the contract refused it. `result` is
 * the transaction's result as the RPC returns it.
 */
export function failedFromStaleSimulation(result: unknown): boolean {
  const text = JSON.stringify(result ?? null, (_, value) =>
    typeof value === "bigint" ? value.toString() : value,
  );
  return /insufficient_?refundable_?fee|resource_?limit_?exceeded/i.test(text);
}
