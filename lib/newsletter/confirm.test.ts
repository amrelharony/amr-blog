import { describe, it, expect } from "vitest";
import {
  isValidConfirmToken,
  confirmationSucceeded,
} from "@/lib/newsletter/confirm";

describe("isValidConfirmToken", () => {
  it("accepts URL-safe tokens within the length cap", () => {
    expect(isValidConfirmToken("abc-DEF_123")).toBe(true);
    expect(isValidConfirmToken("a".repeat(500))).toBe(true);
  });
  it("rejects missing, oversized, and out-of-charset tokens", () => {
    expect(isValidConfirmToken(null)).toBe(false);
    expect(isValidConfirmToken("")).toBe(false);
    expect(isValidConfirmToken("a".repeat(501))).toBe(false);
    for (const bad of ["a b", "a;b", "a%20b", "../etc", "a.b", "a/b", "⟦x⟧"]) {
      expect(isValidConfirmToken(bad)).toBe(false);
    }
  });
});

describe("confirmationSucceeded", () => {
  it("fails only on an explicit false body (the PostgREST 200-on-false subtlety)", () => {
    expect(confirmationSucceeded(true, false)).toBe(false);
    expect(confirmationSucceeded(true, true)).toBe(true);
    // any non-false shape must NOT regress a valid confirmation
    expect(confirmationSucceeded(true, null)).toBe(true);
    expect(confirmationSucceeded(true, undefined)).toBe(true);
    expect(confirmationSucceeded(true, "garbage")).toBe(true);
    expect(confirmationSucceeded(true, { ok: false })).toBe(true);
  });
  it("fails when the HTTP call itself failed", () => {
    expect(confirmationSucceeded(false, true)).toBe(false);
    expect(confirmationSucceeded(false, false)).toBe(false);
  });
});
