import { describe, expect, it } from "vitest";
import { CITIES, cityForTimeZone, prayersOn } from "./prayers";

const clock = (text: string) => {
  const [h, m] = text.split(":").map(Number);
  return h * 60 + m;
};

// Published times for 27 December 2026: hamariweb.com for Lahore (Karachi
// method, Hanafi Asr) and khaleejtimes.com for Dubai.
const published = {
  lahore: ["5:34", "12:04", "15:29", "17:07", "18:34"],
  dubai: ["5:40", "12:23", "15:19", "17:41", "19:00"],
};

describe("prayer times", () => {
  it.each(["lahore", "dubai"] as const)(
    "are within 2 minutes of the published times in %s",
    (city) => {
      const prayers = prayersOn(new Date(2026, 11, 27), CITIES[city]);
      expect(prayers.map((p) => p.name)).toEqual([
        "Fajr",
        "Zuhr",
        "Asr",
        "Maghrib",
        "Isha",
      ]);
      prayers.forEach((prayer, i) => {
        const difference = prayer.minutes - clock(published[city][i]);
        expect(Math.abs(difference), prayer.name).toBeLessThanOrEqual(2);
      });
    },
  );

  it("follow the computer's time zone", () => {
    expect(cityForTimeZone("Asia/Karachi")).toBe("lahore");
    expect(cityForTimeZone("Asia/Dubai")).toBe("dubai");
    expect(cityForTimeZone("Europe/Paris")).toBeNull();
  });
});
