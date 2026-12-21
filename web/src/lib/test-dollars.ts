import type { TestDollarsRefusal } from "./messages";
import type { TestDollarsResult } from "./server/test-dollars";

/** Asks the server for test dollars. Returns null when they were sent, or why they were not. */
export async function claimTestDollars(wallet: string): Promise<TestDollarsRefusal | null> {
  const response = await fetch("/api/test-dollars", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address: wallet }),
  });
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error(`Test dollars: ${response.status} ${await response.text()}`);
  }
  const result = (await response.json()) as TestDollarsResult;
  return result.sent ? null : result.refusal;
}
