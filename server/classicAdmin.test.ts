import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

describe("classic Admin login", () => {
  it("accepts the configured initial credentials and issues a persistent session cookie", async () => {
    const cookies: Array<{ name: string; value: string; options: Record<string, unknown> }> = [];
    const ctx: TrpcContext = {
      user: null,
      req: { protocol: "https", headers: {} } as TrpcContext["req"],
      res: { cookie: (name: string, value: string, options: Record<string, unknown>) => cookies.push({ name, value, options }) } as TrpcContext["res"],
    };
    const caller = appRouter.createCaller(ctx);
    const result = await caller.refuge.classicAdmin.login({ username: process.env.ADMIN_INITIAL_USERNAME!, password: process.env.ADMIN_INITIAL_PASSWORD! });
    expect(result).toEqual({ success: true });
    expect(cookies).toHaveLength(1);
    expect(cookies[0]?.value.length).toBeGreaterThan(40);
    expect(cookies[0]?.options).toMatchObject({ httpOnly: true, maxAge: 365 * 24 * 60 * 60 * 1000 });
  });

  it("rejects an incorrect password without issuing a persistent session", async () => {
    const cookies: Array<{ name: string }> = [];
    const ctx: TrpcContext = { user: null, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: { cookie: (name: string) => cookies.push({ name }) } as TrpcContext["res"] };
    await expect(appRouter.createCaller(ctx).refuge.classicAdmin.login({ username: process.env.ADMIN_INITIAL_USERNAME!, password: `${process.env.ADMIN_INITIAL_PASSWORD!}-wrong` })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(cookies).toHaveLength(0);
  });
});
