/** Browsers always send an Origin header with POST requests, so this keeps other sites out. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin") ?? "";
  return URL.canParse(origin) && new URL(origin).host === request.headers.get("host");
}

/** The visitor's IP address. Hosts put it first in this header; locally it is missing. */
export function visitorOf(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
}
