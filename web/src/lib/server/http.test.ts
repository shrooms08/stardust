import { describe, expect, it } from "vitest";
import { isSameOrigin, visitorOf } from "./http";

const request = (headers: Record<string, string>) =>
  new Request("http://0.0.0.0:8080/api/relay", { method: "POST", headers });

describe("isSameOrigin", () => {
  it("accepts the address the site is served on, whatever it is", () => {
    for (const [origin, host] of [
      ["http://localhost:3100", "localhost:3100"],
      ["https://stardust-demo.up.railway.app", "stardust-demo.up.railway.app"],
    ]) {
      expect(isSameOrigin(request({ origin, host }), undefined)).toBe(true);
    }
  });

  it("accepts the public address when a proxy changes the Host header", () => {
    const origin = "https://stardust-demo.up.railway.app";
    const host = "10.0.0.7:8080";
    const forwarded = { "x-forwarded-host": "stardust-demo.up.railway.app" };
    expect(isSameOrigin(request({ origin, host, ...forwarded }), undefined)).toBe(true);
    expect(isSameOrigin(request({ origin, host }), "stardust-demo.up.railway.app")).toBe(true);
  });

  it("refuses other sites, and requests that do not say where they come from", () => {
    const host = "stardust-demo.up.railway.app";
    expect(isSameOrigin(request({ host, origin: "https://evil.example" }), host)).toBe(false);
    expect(isSameOrigin(request({ host, origin: `https://${host}.evil.example` }), host)).toBe(false);
    expect(isSameOrigin(request({ host, origin: "null" }), host)).toBe(false);
    expect(isSameOrigin(request({ host }), host)).toBe(false);
  });
});

it("tells visitors apart by the address Railway reports, not one they can make up", () => {
  expect(visitorOf(request({ "x-real-ip": "203.0.113.9" }))).toBe("203.0.113.9");
  expect(visitorOf(request({ "x-forwarded-for": "1.2.3.4" }))).toBe("local");
});
