import { describe, expect, it } from "vitest";

import { parsePublicHttpsUrl } from "../../../src/features/common/urlHelper.js";

describe("parsePublicHttpsUrl", () => {
  it("accepts clean public https URLs and strips trailing slashes", () => {
    expect(parsePublicHttpsUrl("https://arena.example.com")).toBe("https://arena.example.com");
    expect(parsePublicHttpsUrl("https://arena.example.com///")).toBe("https://arena.example.com");
    expect(parsePublicHttpsUrl("  https://arena.example.com/app/  ")).toBe(
      "https://arena.example.com/app",
    );
    expect(parsePublicHttpsUrl("HTTPS://Arena.Example.com:8443/")).toBe(
      "https://arena.example.com:8443",
    );
  });

  it("returns undefined for missing or blank input", () => {
    expect(parsePublicHttpsUrl(undefined)).toBeUndefined();
    expect(parsePublicHttpsUrl("")).toBeUndefined();
    expect(parsePublicHttpsUrl("   ")).toBeUndefined();
  });

  it("rejects non-https schemes and malformed URLs", () => {
    expect(parsePublicHttpsUrl("http://arena.example.com")).toBeUndefined();
    expect(parsePublicHttpsUrl("javascript:alert(1)")).toBeUndefined();
    expect(parsePublicHttpsUrl("https://")).toBeUndefined();
    expect(parsePublicHttpsUrl("https://not a valid url")).toBeUndefined();
  });

  it("rejects embedded credentials, query strings, and fragments", () => {
    expect(parsePublicHttpsUrl("https://user:pass@arena.example.com")).toBeUndefined();
    expect(parsePublicHttpsUrl("https://user@arena.example.com")).toBeUndefined();
    expect(parsePublicHttpsUrl("https://arena.example.com?room=123")).toBeUndefined();
    expect(parsePublicHttpsUrl("https://arena.example.com#section")).toBeUndefined();
  });

  it("rejects localhost, IP literals, and single-label hosts", () => {
    expect(parsePublicHttpsUrl("https://localhost")).toBeUndefined();
    expect(parsePublicHttpsUrl("https://app.localhost")).toBeUndefined();
    expect(parsePublicHttpsUrl("https://127.0.0.1")).toBeUndefined();
    expect(parsePublicHttpsUrl("https://0.0.0.0")).toBeUndefined();
    expect(parsePublicHttpsUrl("https://192.168.1.10")).toBeUndefined();
    expect(parsePublicHttpsUrl("https://8.8.8.8")).toBeUndefined();
    expect(parsePublicHttpsUrl("https://[::1]")).toBeUndefined();
    expect(parsePublicHttpsUrl("https://intranet")).toBeUndefined();
  });
});
