import { StrKey } from "@stellar/stellar-sdk";
import type { TestDollarsRefusal } from "@/lib/messages";
import { isSameOrigin, visitorOf } from "@/lib/server/http";
import { RateLimiter } from "@/lib/server/rate-limit";
import { type TestDollarsResult, sendTestDollars } from "@/lib/server/test-dollars";

/** One visitor can take at most a quarter of what is given out in a day. */
const limiter = new RateLimiter(10, 24 * 60 * 60 * 1000);

/** Sends test USDC to a wallet, once. Body: `{ address }`. Answers with a TestDollarsResult. */
export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) return new Response("Requests must come from this site", { status: 403 });
  if (!limiter.allow(visitorOf(request))) return refuse("rate_limited", 429);

  const body = (await request.json().catch(() => null)) as { address?: unknown } | null;
  const address = body?.address;
  if (typeof address !== "string" || !StrKey.isValidContract(address)) {
    return new Response("Expected a wallet address starting with C", { status: 400 });
  }

  try {
    const result = await sendTestDollars(address);
    return Response.json(result, { status: result.sent ? 200 : 409 });
  } catch (error) {
    console.error("[test-dollars]", error);
    return refuse("unavailable", 502);
  }
}

function refuse(refusal: TestDollarsRefusal, status: number): Response {
  return Response.json({ sent: false, refusal } satisfies TestDollarsResult, { status });
}
