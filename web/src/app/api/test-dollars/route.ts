import { Address, Contract, StrKey, nativeToScVal } from "@stellar/stellar-sdk";
import { USDC, USDC_UNIT } from "@/lib/config";
import { errorResponse, isSameOrigin, sponsorKeypair, submitSponsored } from "@/lib/sponsor";

/** Sends 10 test USDC from the sponsor account to a wallet. */
export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) return errorResponse("Requests must come from this site", 403);

  const body = (await request.json().catch(() => null)) as { address?: unknown } | null;
  const address = body?.address;
  if (typeof address !== "string" || !StrKey.isValidContract(address)) {
    return errorResponse("Expected a wallet address starting with C", 400);
  }

  try {
    const hash = await submitSponsored(
      new Contract(USDC).call(
        "transfer",
        new Address(sponsorKeypair().publicKey()).toScVal(),
        new Address(address).toScVal(),
        nativeToScVal(10n * USDC_UNIT, { type: "i128" }),
      ),
    );
    return Response.json({ success: true, data: { hash } });
  } catch (error) {
    console.error("[test-dollars]", error);
    return errorResponse(error, 502);
  }
}
