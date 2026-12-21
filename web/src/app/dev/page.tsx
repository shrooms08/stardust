import { notFound } from "next/navigation";
import { connection } from "next/server";
import { DebugPage } from "@/components/debug-page";

/** The debug page. On a live site it exists only if ENABLE_DEV_PAGE is set to "true". */
export default async function DevPage() {
  await connection(); // decide when the page is opened, not when the site is built
  const enabled =
    process.env.NODE_ENV !== "production" || process.env.ENABLE_DEV_PAGE === "true";
  if (!enabled) notFound();
  return <DebugPage />;
}
