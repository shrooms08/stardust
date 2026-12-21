/**
 * Whether a request comes from this site. Browsers always send an Origin header with POST requests,
 * so this keeps other sites from using our server. It works on any address: the Host header names
 * it, or the proxy does if it rewrites that header, or Railway's own variable.
 */
export function isSameOrigin(
  request: Request,
  publicDomain: string | undefined = process.env.RAILWAY_PUBLIC_DOMAIN,
): boolean {
  const origin = request.headers.get("origin") ?? "";
  if (!URL.canParse(origin)) return false;
  const ownHosts = [
    request.headers.get("host"),
    request.headers.get("x-forwarded-host"),
    publicDomain,
  ];
  return ownHosts.includes(new URL(origin).host);
}

/**
 * The visitor's IP address. Railway sets X-Real-IP on every request. X-Forwarded-For is ignored,
 * because visitors can send their own. Locally there is neither.
 */
export function visitorOf(request: Request): string {
  return request.headers.get("x-real-ip") ?? "local";
}
