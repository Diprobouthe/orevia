import { createHmac, randomInt } from "node:crypto";
import { ENV } from "./_core/env";

export const BOOKING_HOLD_MINUTES = 15;
export const MAX_BOOKING_VERIFICATION_ATTEMPTS = 5;

export function createVerificationCode() {
  return String(randomInt(100000, 1_000_000));
}

export function hashVerificationCode(code: string) {
  return createHmac("sha256", ENV.cookieSecret || "mainalo-booking-verification").update(`booking-verification:${code}`).digest("hex");
}

export function verificationExpiry() {
  return new Date(Date.now() + BOOKING_HOLD_MINUTES * 60_000);
}
