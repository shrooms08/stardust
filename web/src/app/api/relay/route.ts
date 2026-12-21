import { Operation, xdr } from "@stellar/stellar-sdk";
import { RATE_LIMITED } from "@/lib/messages";
import { isSameOrigin, visitorOf } from "@/lib/server/http";
import { RateLimiter } from "@/lib/server/rate-limit";
import { whyNotSponsored } from "@/lib/server/relay-policy";
import { submitForUser } from "@/lib/server/submit";

const limiter = new RateLimiter(30, 10 * 60 * 1000);

/**
 * Pays the network fee for a call the user has already signed with their passkey.
 *
 * smart-account-kit posts `{ func, auth }` here and expects `{ success, data: { hash } }` back,
 * the same format as OpenZeppelin's hosted relayer.
 */
export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) return refuse("Requests must come from this site", 403);
  if (!limiter.allow(visitorOf(request))) return refuse(RATE_LIMITED, 429);

  let func: xdr.HostFunction;
  let auth: xdr.SorobanAuthorizationEntry[];
  try {
    const body = (await request.json()) as { func: string; auth: string[] };
    func = xdr.HostFunction.fromXdr(body.func, "base64");
    auth = body.auth.map((entry) => xdr.SorobanAuthorizationEntry.fromXdr(entry, "base64"));
  } catch {
    return refuse("Expected a body with base64 `func` and `auth`", 400);
  }
  const refusal = whyNotSponsored(func, auth);
  if (refusal) return refuse(refusal, 403);

  try {
    const hash = await submitForUser(Operation.invokeHostFunction({ func, auth }));
    return Response.json({ success: true, data: { hash, status: "confirmed" } });
  } catch (error) {
    console.error("[relay]", error);
    return refuse(error instanceof Error ? error.message : String(error), 502);
  }
}

function refuse(error: string, status: number): Response {
  return Response.json({ success: false, error }, { status });
}
