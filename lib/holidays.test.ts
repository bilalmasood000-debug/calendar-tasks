import { describe, expect, it } from "vitest";
import { holidaysOn } from "./holidays";

const on = (year: number, month: number, day: number) =>
  holidaysOn(new Date(year, month - 1, day)).map(
    (h) => `${h.name} ${h.countries.join("+")}`,
  );

describe("public holidays", () => {
  it("knows the fixed dates", () => {
    expect(on(2027, 2, 5)).toEqual(["Kashmir Day PK"]);
    expect(on(2027, 5, 1)).toEqual(["Labour Day PK+EG"]);
    expect(on(2027, 12, 2)).toEqual(["UAE National Day AE"]);
    expect(on(2027, 2, 6)).toEqual([]);
  });

  // The dates published as expected for 2027. Pakistan is a day later.
  it("works out the Islamic dates", () => {
    expect(on(2027, 3, 9)).toEqual(["Eid al-Fitr AE+EG"]);
    expect(on(2027, 3, 10)).toEqual(["Eid al-Fitr PK+AE+EG"]);
    expect(on(2027, 3, 12)).toEqual(["Eid al-Fitr PK"]);
    expect(on(2027, 5, 15)).toEqual(["Arafat Day AE+EG"]);
    expect(on(2027, 5, 17)).toEqual(["Eid al-Adha PK+AE+EG"]);
    expect(on(2027, 5, 19)).toEqual(["Eid al-Adha PK+EG"]);
    expect(on(2027, 6, 6)).toEqual(["Islamic New Year AE+EG"]);
    expect(on(2027, 6, 16)).toEqual(["Ashura PK"]);
    expect(on(2027, 8, 14)).toEqual([
      "Independence Day PK",
      "Prophet's Birthday AE+EG",
    ]);
    expect(on(2027, 8, 15)).toEqual(["Prophet's Birthday PK"]);
  });

  it("puts Sham el-Nessim after Orthodox Easter", () => {
    expect(on(2025, 4, 21)).toEqual(["Sham el-Nessim EG"]);
    expect(on(2026, 4, 13)).toEqual(["Sham el-Nessim EG"]);
    expect(on(2027, 5, 3)).toEqual(["Sham el-Nessim EG"]);
    expect(on(2028, 4, 17)).toEqual(["Sham el-Nessim EG"]);
  });

  it("says when the day off can change", () => {
    const note = (m: number, d: number) =>
      holidaysOn(new Date(2027, m - 1, d))[0].note;
    expect(note(3, 9)).toBe("moon");
    expect(note(1, 25)).toBe("thursday");
    // Already next to the weekend.
    expect(note(7, 23)).toBeNull();
    expect(note(3, 23)).toBeNull();
  });
});
