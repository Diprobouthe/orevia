import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({ db: null as unknown as ReturnType<typeof createDbMock>, getDb: vi.fn(), dispatchOperationalNotification: vi.fn() }));

function createDbMock() {
  const db = {
    select: vi.fn(),
    update: vi.fn(),
    insert: vi.fn(),
    delete: vi.fn(),
  };
  return db;
}

vi.mock("./db", () => ({ getDb: mocks.getDb }));
vi.mock("./operationalNotifications", () => ({ dispatchOperationalNotification: mocks.dispatchOperationalNotification }));

import { appRouter } from "./routers";

const fixtureShelter = { id: 1, slug: "mainalo-refuge", name: "Test Refuge", active: true, isDefault: true } as NonNullable<TrpcContext["shelter"]>;
function inserted(id: number) {
  return { values: () => ({ returning: async () => [{ id }], onConflictDoNothing: async () => undefined, then: (resolve: (value: undefined) => void) => resolve(undefined) }) };
}
function publicContext(): TrpcContext {
  return { shelter: fixtureShelter, user: null, req: { headers: {}, protocol: "https" } as TrpcContext["req"], res: {} as TrpcContext["res"] };
}

function adminContext(): TrpcContext {
  const now = new Date();
  return { shelter: fixtureShelter, user: { id: 3, openId: "admin-test", name: "Admin", email: "admin@example.com", phone: "+306900000000", emailVerified: true, loginMethod: "manus", role: "admin", operationalRecipient: true, operationalPushEnabled: true, operationalEmailEnabled: false, visitVisibility: "nobody", avatarUrl: null, createdAt: now, updatedAt: now, lastSignedIn: now }, req: { headers: {}, protocol: "https" } as TrpcContext["req"], res: {} as TrpcContext["res"] };
}

function verifiedNoPhoneContext(): TrpcContext {
  const now = new Date();
  return { shelter: fixtureShelter, user: { id: 6, openId: "verified-no-phone", name: "Verified Visitor", email: "verified@example.com", phone: null, emailVerified: true, loginMethod: "manus", role: "user", operationalRecipient: false, operationalPushEnabled: false, operationalEmailEnabled: false, visitVisibility: "nobody", avatarUrl: null, createdAt: now, updatedAt: now, lastSignedIn: now }, req: { headers: {}, protocol: "https" } as TrpcContext["req"], res: {} as TrpcContext["res"] };
}

function selectResult(result: unknown) {
  return { from: () => ({ where: () => ({ limit: async () => result }) }) };
}

function selectRows(result: unknown) {
  return { from: () => ({ where: async () => result }) };
}

function selectOrdered(result: unknown) {
  return { from: () => ({ where: () => ({ orderBy: async () => result }) }) };
}

describe("group organiser guest management", () => {
  beforeEach(() => {
    mocks.db = createDbMock();
    mocks.db.insert.mockReturnValue({ values: () => ({ onConflictDoNothing: async () => undefined }) });
    mocks.getDb.mockResolvedValue(mocks.db);
    mocks.dispatchOperationalNotification.mockReset();
  });

  it("accepts a valid organiser management token and only updates a guest belonging to that booking", async () => {
    mocks.db.select
      .mockReturnValueOnce(selectResult([{ id: 44, type: "group", status: "pending" }]))
      .mockReturnValueOnce(selectResult([{ id: 9, bookingId: 44, accommodationType: "bed" }]));
    const where = vi.fn().mockResolvedValue(undefined);
    mocks.db.update.mockReturnValue({ set: () => ({ where }) });
    const caller = appRouter.createCaller(publicContext());

    await expect(caller.refuge.bookings.manageGuest({ token: "organiser-management-token-123456", guestId: 9, name: "Αλέξης", accommodationType: "bed" })).resolves.toEqual({ success: true });
    expect(where).toHaveBeenCalledOnce();
  });

  it("rejects an unknown organiser management token before a guest can be changed", async () => {
    mocks.db.select.mockReturnValueOnce(selectResult([]));
    const caller = appRouter.createCaller(publicContext());
    await expect(caller.refuge.bookings.manageGuest({ token: "unknown-management-token-123456", guestId: 9, name: "Αλέξης", accommodationType: "bed" })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("allows an administrator to update a guest slot", async () => {
    mocks.db.select.mockReturnValueOnce(selectResult([{ bookingId: 44 }])).mockReturnValueOnce(selectResult([{ id: 44 }]));
    const where = vi.fn().mockResolvedValue(undefined);
    mocks.db.update.mockReturnValue({ set: () => ({ where }) });
    const caller = appRouter.createCaller(adminContext());
    await expect(caller.refuge.admin.updateBookingGuest({ guestId: 9, name: "Δήμητρα", accommodationType: "sofa" })).resolves.toEqual({ success: true });
    expect(where).toHaveBeenCalledOnce();
  });

  it("rejects a guest update when the booking is outside the current shelter", async () => {
    mocks.db.select.mockReturnValueOnce(selectResult([{ bookingId: 44 }])).mockReturnValueOnce(selectResult([]));
    await expect(appRouter.createCaller(adminContext()).refuge.admin.updateBookingGuest({ guestId: 9, name: "Other", accommodationType: "sofa" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(mocks.db.update).not.toHaveBeenCalled();
  });

  it("rejects a guest belonging to another booking even with a valid organiser token", async () => {
    mocks.db.select.mockReturnValueOnce(selectResult([{ id: 44, type: "group", status: "confirmed" }])).mockReturnValueOnce(selectResult([]));
    await expect(appRouter.createCaller(publicContext()).refuge.bookings.manageGuest({ token: "organiser-management-token-123456", guestId: 9, name: "Other", accommodationType: "bed" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocks.db.update).not.toHaveBeenCalled();
  });

  it("allows an administrator to approve a submitted route", async () => {
    const where = vi.fn().mockResolvedValue(undefined);
    mocks.db.update.mockReturnValue({ set: () => ({ where }) });
    const caller = appRouter.createCaller(adminContext());
    await expect(caller.refuge.admin.approveRoute({ routeId: 12, approve: true })).resolves.toEqual({ success: true });
    expect(where).toHaveBeenCalledOnce();
  });

  it("records a route contribution as pending for administration review", async () => {
    mocks.db.select.mockReturnValueOnce(selectResult([]));
    mocks.db.insert.mockReturnValue(inserted(71));
    const caller = appRouter.createCaller(adminContext());
    await expect(caller.refuge.routes.submit({ titleEl: "Διαδρομή ελέγχου", titleEn: "Validation route", difficulty: "easy" })).resolves.toEqual({ id: 71 });
  });

  it("loads pending My Space invitations with the requester profile instead of an opaque user ID", async () => {
    const pending = [{ id: 77, requesterUserId: 8, addresseeUserId: 3, status: "pending" }];
    mocks.db.select.mockReturnValueOnce(selectOrdered(pending)).mockReturnValueOnce(selectRows([{ id: 8, name: "Aris", avatarUrl: null }]));
    await expect(appRouter.createCaller(adminContext()).refuge.profile.friendRequests()).resolves.toEqual([{ ...pending[0], requester: { id: 8, name: "Aris", avatarUrl: null } }]);
  });

  it("creates a My Space friend invitation for another account", async () => {
    const onConflictDoUpdate = vi.fn().mockResolvedValue(undefined);
    const values = vi.fn(() => ({ onConflictDoUpdate }));
    mocks.db.insert.mockReturnValue({ values });
    await expect(appRouter.createCaller(adminContext()).refuge.profile.sendFriendRequest({ userId: 8 })).resolves.toEqual({ success: true });
    expect(values).toHaveBeenCalledWith({ requesterUserId: 3, addresseeUserId: 8 });
    expect(onConflictDoUpdate).toHaveBeenCalledWith({ target: expect.any(Array), set: { status: "pending" } });
  });

  it("accepts a My Space invitation only for its intended recipient", async () => {
    mocks.db.select.mockReturnValueOnce(selectResult([{ id: 77, requesterUserId: 8, addresseeUserId: 3, status: "pending" }]));
    const where = vi.fn().mockResolvedValue(undefined);
    mocks.db.update.mockReturnValue({ set: () => ({ where }) });
    await expect(appRouter.createCaller(adminContext()).refuge.profile.respondFriendRequest({ requestId: 77, accept: true })).resolves.toEqual({ success: true });
    expect(where).toHaveBeenCalledOnce();
  });

  it("returns the linked profile for accepted My Space friendships", async () => {
    mocks.db.select
      .mockReturnValueOnce(selectRows([{ id: 91, requesterUserId: 3, addresseeUserId: 8, status: "accepted" }]))
      .mockReturnValueOnce(selectRows([{ id: 8, name: "Aris", avatarUrl: null, visitVisibility: "friends" }]));
    await expect(appRouter.createCaller(adminContext()).refuge.profile.friends()).resolves.toEqual([{ id: 8, name: "Aris", avatarUrl: null, visitVisibility: "friends" }]);
  });

  it("queues a device-targeted Push test for an authorised recipient with an enabled device", async () => {
    mocks.dispatchOperationalNotification.mockResolvedValue({ emailSent: 0, emailSkipped: 0, pushQueued: 1 });
    const caller = appRouter.createCaller(adminContext());
    await expect(caller.refuge.admin.testOperationalNotification({ recipientId: 8, categoryCode: "booking" })).resolves.toEqual({ emailSent: 0, emailSkipped: 0, pushQueued: 1 });
    expect(mocks.dispatchOperationalNotification).toHaveBeenCalledWith(expect.objectContaining({ recipientIds: [8], categoryCode: "booking" }));
  });

  it("creates a capacity-checked individual booking and dispatches its operational event", async () => {
    mocks.db.select
      .mockReturnValueOnce(selectRows([{ bedCapacity: 34, active: true }]))
      .mockReturnValueOnce(selectRows([{ code: "sofa", capacity: 8, isUnlimited: false }, { code: "tent", capacity: 0, isUnlimited: true }]))
      .mockReturnValueOnce(selectRows([]))
      .mockReturnValueOnce(selectRows([]));
    mocks.db.insert.mockReturnValue(inserted(44));
    const caller = appRouter.createCaller(adminContext());
    await expect(caller.refuge.bookings.createIndividual({ arrivalDate: "2026-09-01", departureDate: "2026-09-02", accommodation: { beds: 1, sofas: 0, tents: 0 }, guests: [] })).resolves.toMatchObject({ id: 44, invitationToken: null, managementToken: null });
    expect(mocks.dispatchOperationalNotification).toHaveBeenCalledWith(expect.objectContaining({ categoryCode: "booking", content: expect.stringContaining("admin@example.com") }));
  });

  it("does not allow a registered user without verified contact identity to directly confirm a booking", async () => {
    const now = new Date();
    const ctx: TrpcContext = { shelter: fixtureShelter, user: { id: 7, openId: "unverified", name: "Visitor", email: "visitor@example.com", phone: null, emailVerified: false, loginMethod: "manus", role: "user", operationalRecipient: false, operationalPushEnabled: false, operationalEmailEnabled: false, visitVisibility: "nobody", avatarUrl: null, createdAt: now, updatedAt: now, lastSignedIn: now }, req: { headers: {}, protocol: "https" } as TrpcContext["req"], res: {} as TrpcContext["res"] };
    await expect(appRouter.createCaller(ctx).refuge.bookings.createIndividual({ arrivalDate: "2026-09-01", departureDate: "2026-09-02", accommodation: { beds: 1, sofas: 0, tents: 0 }, guests: [] })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
  });

  it("confirms a group booking without another email code for a verified organiser with a saved phone", async () => {
    mocks.db.select
      .mockReturnValueOnce(selectRows([{ bedCapacity: 34, active: true }]))
      .mockReturnValueOnce(selectRows([{ code: "sofa", capacity: 8, isUnlimited: false }, { code: "tent", capacity: 0, isUnlimited: true }]))
      .mockReturnValueOnce(selectRows([]))
      .mockReturnValueOnce(selectRows([]));
    mocks.db.insert.mockReturnValue(inserted(45));
    await expect(appRouter.createCaller(adminContext()).refuge.bookings.createGroup({ groupName: "Arcadia Club", organizerName: "Admin", organizerEmail: "admin@example.com", organizerPhone: "+306900000000", arrivalDate: "2026-09-03", departureDate: "2026-09-04", accommodation: { beds: 2, sofas: 0, tents: 0 }, guests: [] })).resolves.toMatchObject({ id: 45, invitationToken: expect.any(String), managementToken: expect.any(String) });
  });

  it("persists a verified user phone and confirms an individual booking without a code", async () => {
    mocks.db.select.mockReturnValueOnce(selectRows([{ bedCapacity: 34, active: true }])).mockReturnValueOnce(selectRows([{ code: "sofa", capacity: 8, isUnlimited: false }, { code: "tent", capacity: 0, isUnlimited: true }])).mockReturnValueOnce(selectRows([])).mockReturnValueOnce(selectRows([]));
    const updated = vi.fn().mockResolvedValue(undefined);
    mocks.db.update.mockReturnValue({ set: () => ({ where: updated }) });
    mocks.db.insert.mockReturnValue(inserted(46));
    await expect(appRouter.createCaller(verifiedNoPhoneContext()).refuge.bookings.createIndividual({ arrivalDate: "2026-09-05", departureDate: "2026-09-06", accommodation: { beds: 1, sofas: 0, tents: 0 }, guests: [], phone: "+306911111111" })).resolves.toMatchObject({ id: 46 });
    expect(updated).toHaveBeenCalled();
  });

  it("persists a verified organiser phone and confirms a group booking without a code", async () => {
    mocks.db.select.mockReturnValueOnce(selectRows([{ bedCapacity: 34, active: true }])).mockReturnValueOnce(selectRows([{ code: "sofa", capacity: 8, isUnlimited: false }, { code: "tent", capacity: 0, isUnlimited: true }])).mockReturnValueOnce(selectRows([])).mockReturnValueOnce(selectRows([]));
    const updated = vi.fn().mockResolvedValue(undefined);
    mocks.db.update.mockReturnValue({ set: () => ({ where: updated }) });
    mocks.db.insert.mockReturnValue(inserted(47));
    await expect(appRouter.createCaller(verifiedNoPhoneContext()).refuge.bookings.createGroup({ groupName: "Arcadia Club", organizerName: "Verified Visitor", organizerEmail: "verified@example.com", organizerPhone: "+306922222222", arrivalDate: "2026-09-06", departureDate: "2026-09-07", accommodation: { beds: 1, sofas: 0, tents: 0 }, guests: [] })).resolves.toMatchObject({ id: 47 });
    expect(updated).toHaveBeenCalled();
  });

  it("creates an independent food order and dispatches its food operational event", async () => {
    mocks.db.select.mockReturnValueOnce(selectRows([{ id: 7, active: true, priceCents: 850 }]));
    mocks.db.insert
      .mockReturnValueOnce(inserted(81))
      .mockReturnValueOnce({ values: async () => undefined });
    const caller = appRouter.createCaller(publicContext());
    await expect(caller.refuge.food.createOrder({ serviceDate: "2026-09-01", contactName: "Δήμητρα", items: [{ menuItemId: 7, quantity: 2 }] })).resolves.toEqual({ id: 81 });
    expect(mocks.dispatchOperationalNotification).toHaveBeenCalledWith(expect.objectContaining({ categoryCode: "food" }));
  });

  it("returns published Admin gallery records through the public gallery feed", async () => {
    const uploaded = [{ id: 19, imageUrl: "/manus-storage/gallery/refuge.jpg", captionEl: "Χειμώνας", captionEn: "Winter", visible: true }];
    mocks.db.select.mockReturnValueOnce(selectOrdered(uploaded));
    const caller = appRouter.createCaller(publicContext());
    await expect(caller.refuge.public.gallery()).resolves.toEqual(uploaded);
  });

  it("updates and deletes an existing menu item without creating another item", async () => {
    const updateWhere = vi.fn().mockResolvedValue(undefined);
    const deleteWhere = vi.fn().mockResolvedValue(undefined);
    mocks.db.update.mockReturnValue({ set: () => ({ where: updateWhere }) });
    mocks.db.delete.mockReturnValue({ where: deleteWhere });
    mocks.db.select.mockReturnValueOnce(selectResult([{ id: 4 }])).mockReturnValueOnce(selectResult([]));
    const caller = appRouter.createCaller(adminContext());
    await expect(caller.refuge.admin.updateMenuItem({ id: 4, nameEl: "Σούπα", nameEn: "Soup", priceCents: 850, mealPeriod: "dinner", active: true, availableFrom: null, availableUntil: null, maximumQuantity: null, preorderCutoffHours: null })).resolves.toEqual({ success: true });
    await expect(caller.refuge.admin.deleteMenuItem({ id: 4 })).resolves.toEqual({ success: true, archived: false });
    expect(updateWhere).toHaveBeenCalledOnce();
    expect(deleteWhere).toHaveBeenCalledOnce();
  });

  it("archives an ordered menu item instead of deleting its food-order lines", async () => {
    const archiveWhere = vi.fn().mockResolvedValue(undefined);
    mocks.db.select.mockReturnValueOnce(selectResult([{ id: 4 }])).mockReturnValueOnce(selectResult([{ id: 88 }]));
    mocks.db.update.mockReturnValue({ set: () => ({ where: archiveWhere }) });
    const caller = appRouter.createCaller(adminContext());
    await expect(caller.refuge.admin.deleteMenuItem({ id: 4 })).resolves.toEqual({ success: true, archived: true });
    expect(archiveWhere).toHaveBeenCalledOnce();
    expect(mocks.db.delete).not.toHaveBeenCalled();
  });

});
