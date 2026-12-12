import { describe, expect, it } from "vitest";
import { recipientChannels } from "./operationalNotifications";

describe("operational recipient channel choices", () => {
  it("keeps email and Push independently configurable for a recipient linked to a user account", () => {
    expect(recipientChannels({ emailEnabled: true, pushEnabled: false, userId: 7 })).toEqual({ email: true, push: false });
    expect(recipientChannels({ emailEnabled: false, pushEnabled: true, userId: 7 })).toEqual({ email: false, push: true });
  });

  it("permits email-only recipients without a linked public account", () => {
    expect(recipientChannels({ emailEnabled: true, pushEnabled: true, userId: null })).toEqual({ email: true, push: false });
  });
});
