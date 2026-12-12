import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function createAdminContext(): TrpcContext {
  return {
    user: {
      id: 99,
      openId: "smtp-verification-admin",
      name: "SMTP Verification Admin",
      email: "admin@example.com",
      loginMethod: "manus",
      role: "admin",
      operationalRecipient: false,
      operationalPushEnabled: true,
      operationalEmailEnabled: false,
      visitVisibility: "friends",
      avatarUrl: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { headers: {}, protocol: "https" } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("admin SMTP verification", () => {
  it("calls the SMTP verification endpoint without sending email", async () => {
    const result = await appRouter.createCaller(createAdminContext()).refuge.admin.verifySmtp();
    expect(["verified", "skipped"]).toContain(result.status);
  }, 15_000);
});
