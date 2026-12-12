import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function createUserContext(): TrpcContext {
  return {
    user: {
      id: 98,
      openId: "push-verification-user",
      name: "Push Verification User",
      email: "push@example.com",
      loginMethod: "manus",
      role: "user",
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

describe("browser-push VAPID configuration", () => {
  it("exposes an enabled public VAPID configuration through the protected status procedure", async () => {
    const status = await appRouter.createCaller(createUserContext()).refuge.push.status();
    expect(status.configured).toBe(true);
    expect(status.publicKey).toMatch(/^[A-Za-z0-9_-]{80,}$/);
  });

  it("rejects administrator guest-slot updates from a non-admin account", async () => {
    const caller = appRouter.createCaller(createUserContext());
    await expect(caller.refuge.admin.updateBookingGuest({ guestId: 1, name: "Guest", accommodationType: "bed" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
