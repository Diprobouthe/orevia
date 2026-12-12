import { describe, expect, it } from "vitest";
import { dailySummary, formatDailySummaryContent } from "./routers/refuge";

function summaryDb() {
  const active = [{ id: 4, type: "group", groupName: "Ορειβατικός Σύλλογος", organizerName: "Μαρία", beds: 2, sofas: 1, tents: 0, status: "confirmed", arrivalDate: new Date("2026-08-24T00:00:00.000Z"), departureDate: new Date("2026-08-25T00:00:00.000Z") }];
  const food = [{ id: 7, nameEl: "Φασολάδα", nameEn: "Bean soup", quantity: "6" }];
  let call = 0;
  return {
    insert: () => ({ values: () => ({ onDuplicateKeyUpdate: async () => undefined }) }),
    select: () => {
      call += 1;
      if (call === 1) return { from: () => ({ where: async () => active }) };
      return { from: () => ({ innerJoin: () => ({ innerJoin: () => ({ where: () => ({ groupBy: async () => food }) }) }) }) };
    },
  };
}

describe("daily operational summary composition", () => {
  it("includes allocation totals, arrivals, departures, active groups, and aggregated meal quantities", () => {
    const content = formatDailySummaryContent({
      occupancy: { people: 11, beds: 6, sofas: 2, tents: 3 },
      arrivals: 4,
      departures: 2,
      groups: [{ name: "Ορειβατικός Σύλλογος", people: 5 }],
      food: [{ nameEl: "Φασολάδα", quantity: 8 }],
    });
    expect(content).toContain("11 άτομα");
    expect(content).toContain("4 αφίξεις");
    expect(content).toContain("2 αναχωρήσεις");
    expect(content).toContain("Ορειβατικός Σύλλογος (5)");
    expect(content).toContain("8 Φασολάδα");
  });

  it("aggregates persisted food rows and active group bookings for the requested operational day", async () => {
    const summary = await dailySummary(summaryDb() as never, "2026-08-24");
    expect(summary.occupancy).toEqual({ people: 3, beds: 2, sofas: 1, tents: 0 });
    expect(summary.arrivals).toBe(3);
    expect(summary.departures).toBe(0);
    expect(summary.groups).toEqual([{ id: 4, name: "Ορειβατικός Σύλλογος", people: 3 }]);
    expect(summary.food).toEqual([{ id: 7, nameEl: "Φασολάδα", nameEn: "Bean soup", quantity: 6 }]);
  });
});
