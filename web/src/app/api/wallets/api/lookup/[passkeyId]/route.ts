import { visitorOf } from "@/lib/server/http";
import { RateLimiter } from "@/lib/server/rate-limit";
import { lookUpWallet } from "@/lib/server/wallet-lookup";

const limiter = new RateLimiter(60, 10 * 60 * 1000);

/** Finds a wallet from its passkey id (hex). The kit adds `/api/lookup/<id>` to our `/api/wallets`. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ passkeyId: string }> },
): Promise<Response> {
  if (!limiter.allow(visitorOf(request))) return new Response("RATE_LIMITED", { status: 429 });
  const { passkeyId } = await params;
  if (!/^([0-9a-f]{2}){1,1023}$/.test(passkeyId)) {
    return new Response("Expected a passkey id in hex", { status: 400 });
  }
  try {
    return Response.json(await lookUpWallet(Buffer.from(passkeyId, "hex")));
  } catch (error) {
    console.error("[wallets]", error);
    return new Response("The lookup failed", { status: 502 });
  }
}
