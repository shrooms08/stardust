import { readHealth } from "@/lib/server/health";

export const dynamic = "force-dynamic";

/** For Railway's health check, and for a quick look at the live site. Contains no keys. */
export async function GET(): Promise<Response> {
  return Response.json(await readHealth(), { headers: { "Cache-Control": "no-store" } });
}
