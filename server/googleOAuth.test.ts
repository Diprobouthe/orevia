import { describe, expect, it } from "vitest";
import { googleIdentity, matchingState, safeReturnPath } from "./_core/oauth";
describe("independent Google identity", () => {
  it("accepts verified identity with matching nonce", () => {
    expect(googleIdentity({ sub: "123", email: "Visitor@Example.com", email_verified: true, nonce: "n" }, "n")).toMatchObject({ openId: "google:123", email: "visitor@example.com" });
  });
  it("rejects unverified and mismatched identity", () => {
    expect(() => googleIdentity({ sub: "123", email: "a@example.com", email_verified: false, nonce: "n" }, "n")).toThrow();
    expect(() => googleIdentity({ sub: "123", email: "a@example.com", email_verified: true, nonce: "other" }, "n")).toThrow();
  });
  it("rejects invalid OAuth state", () => {
    expect(matchingState("abc", "abc")).toBe(true);
    expect(matchingState("abc", "abd")).toBe(false);
    expect(matchingState("abc", "")).toBe(false);
  });
  it("only allows local post-login destinations", () => {
    expect(safeReturnPath("/shelters/mainalo-refuge/me?x=1")).toBe("/shelters/mainalo-refuge/me?x=1");
    expect(safeReturnPath("//example.com")).toBe("/");
    expect(safeReturnPath("/api/auth/google")).toBe("/");
    expect(safeReturnPath("https://example.com")).toBe("/");
  });
});
