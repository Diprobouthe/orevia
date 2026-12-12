import { describe, expect, it } from "vitest";
import { createVerificationCode, hashVerificationCode, verificationExpiry } from "./bookingVerification";
import { formatConfirmedBookingDetails } from "./routers/refuge";

describe("booking verification primitives", () => {
  it("creates a six-digit code that is stored only through a deterministic keyed hash", () => {
    const code = createVerificationCode();
    expect(code).toMatch(/^\d{6}$/);
    expect(hashVerificationCode(code)).toHaveLength(64);
    expect(hashVerificationCode(code)).toBe(hashVerificationCode(code));
    expect(hashVerificationCode(code)).not.toContain(code);
  });

  it("creates a short-lived verification window", () => {
    const expiry = verificationExpiry();
    expect(expiry.getTime()).toBeGreaterThan(Date.now() + 14 * 60_000);
    expect(expiry.getTime()).toBeLessThanOrEqual(Date.now() + 16 * 60_000);
  });

  it("formats all operator-required confirmed booking details for the operational email", () => {
    const text = formatConfirmedBookingDetails({ reference: "MR-VERIFY", organizerName: "Portable Test User", organizerEmail: "operator@example.test", organizerPhone: "+300000000000", arrivalDate: "2026-09-01", departureDate: "2026-09-02", accommodation: { beds: 2, sofas: 1, tents: 0 }, notes: "Late arrival" });
    expect(text).toContain("MR-VERIFY");
    expect(text).toContain("Portable Test User");
    expect(text).toContain("+300000000000");
    expect(text).toContain("operator@example.test");
    expect(text).toContain("2 κρεβάτια, 1 καναπέδες, 0 σκηνές");
    expect(text).toContain("Late arrival");
  });
});
