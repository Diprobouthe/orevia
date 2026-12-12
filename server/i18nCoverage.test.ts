import { describe, expect, it } from "vitest";
import { translations } from "../client/src/i18n";

describe("Greek-first bilingual copy", () => {
  it("keeps Greek and English translation keys aligned and populated", () => {
    const greekKeys = Object.keys(translations.el).sort();
    const englishKeys = Object.keys(translations.en).sort();
    expect(englishKeys).toEqual(greekKeys);
    for (const key of greekKeys) {
      expect(translations.el[key as keyof typeof translations.el].trim().length).toBeGreaterThan(0);
      expect(translations.en[key as keyof typeof translations.en].trim().length).toBeGreaterThan(0);
    }
  });
});
