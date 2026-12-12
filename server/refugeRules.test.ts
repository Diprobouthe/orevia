import { describe, expect, it } from "vitest";
import { assertCapacity, requestedTotal, validateStay } from "./routers/refuge";

function capacityDb(overlapping: Array<{ beds: number; sofas: number; tents: number }>, holds: Array<{ beds: number; sofas: number; tents: number }> = []) {
  const results = [
    [{ bedCapacity: 1, active: true }],
    [{ code: "sofa", capacity: 8, isUnlimited: false }, { code: "tent", capacity: 0, isUnlimited: true }],
    overlapping,
    holds,
  ];
  return {
    insert: () => ({ values: () => ({ onConflictDoNothing: async () => undefined }) }),
    select: () => {
      const result = results.shift() ?? [];
      return { from: () => ({ where: async () => result }) };
    },
  };
}

describe("refuge booking rules", () => {
  it("adds mixed accommodation types into one capacity request", () => {
    expect(requestedTotal({ beds: 2, sofas: 1, tents: 3 })).toBe(6);
  });

  it("rejects a zero-night or reverse-date stay before availability is checked", () => {
    expect(() => validateStay("2026-08-24", "2026-08-24")).toThrow();
    expect(() => validateStay("2026-08-25", "2026-08-24")).toThrow();
    expect(() => validateStay("2026-08-24", "2026-08-25")).not.toThrow();
  });

  it("blocks a booking when occupied bed capacity would be exceeded and permits an available stay", async () => {
    await expect(assertCapacity(capacityDb([{ beds: 1, sofas: 0, tents: 0 }]) as never, 1, "2026-08-24", "2026-08-25", { beds: 1, sofas: 0, tents: 0 })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(assertCapacity(capacityDb([]) as never, 1, "2026-08-24", "2026-08-25", { beds: 1, sofas: 0, tents: 0 })).resolves.toMatchObject({ available: { beds: 1, sofas: 8, tents: null } });
  });

  it("counts an unexpired verification hold against capacity before the booking is permanently confirmed", async () => {
    await expect(assertCapacity(capacityDb([], [{ beds: 1, sofas: 0, tents: 0 }]) as never, 1, "2026-08-24", "2026-08-25", { beds: 1, sofas: 0, tents: 0 })).rejects.toMatchObject({ code: "CONFLICT" });
  });
});
