// Prayer times, worked out on the device from the sun's position. No internet
// or account is needed. Times can differ from a local mosque by a minute or two.

import {
  CalculationMethod,
  Coordinates,
  Madhab,
  PrayerTimes,
  type CalculationParameters,
} from "adhan";

export type Place = {
  name: string;
  latitude: number;
  longitude: number;
  timeZone: string;
};

export const CITIES = {
  lahore: {
    name: "Lahore",
    latitude: 31.5204,
    longitude: 74.3587,
    timeZone: "Asia/Karachi",
  },
  karachi: {
    name: "Karachi",
    latitude: 24.8607,
    longitude: 67.0011,
    timeZone: "Asia/Karachi",
  },
  islamabad: {
    name: "Islamabad",
    latitude: 33.6844,
    longitude: 73.0479,
    timeZone: "Asia/Karachi",
  },
  dubai: {
    name: "Dubai",
    latitude: 25.2048,
    longitude: 55.2708,
    timeZone: "Asia/Dubai",
  },
  abuDhabi: {
    name: "Abu Dhabi",
    latitude: 24.4539,
    longitude: 54.3773,
    timeZone: "Asia/Dubai",
  },
} satisfies Record<string, Place>;

export type CityId = keyof typeof CITIES;

/** The city to assume when all we know is the computer's time zone. */
export function cityForTimeZone(timeZone: string): CityId | null {
  if (timeZone === "Asia/Karachi") return "lahore";
  if (timeZone === "Asia/Dubai") return "dubai";
  return null;
}

function parametersFor(timeZone: string): CalculationParameters {
  if (timeZone === "Asia/Karachi") {
    // Used across Pakistan, with the later Hanafi time for Asr.
    const parameters = CalculationMethod.Karachi();
    parameters.madhab = Madhab.Hanafi;
    return parameters;
  }
  if (timeZone === "Asia/Dubai") return CalculationMethod.Dubai();
  return CalculationMethod.MuslimWorldLeague();
}

function minutesIn(timeZone: string, moment: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(moment);
  const read = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value);
  return read("hour") * 60 + read("minute");
}

export type Prayer = { name: string; minutes: number };

/** The five prayers for a date, as minutes after midnight in that place. */
export function prayersOn(date: Date, place: Place): Prayer[] {
  const times = new PrayerTimes(
    new Coordinates(place.latitude, place.longitude),
    date,
    parametersFor(place.timeZone),
  );
  const named: [string, Date][] = [
    ["Fajr", times.fajr],
    ["Zuhr", times.dhuhr],
    ["Asr", times.asr],
    ["Maghrib", times.maghrib],
    ["Isha", times.isha],
  ];
  return (
    named
      // Near the poles the sun may not rise or set, which leaves no valid time.
      .filter(([, moment]) => !Number.isNaN(moment.getTime()))
      .map(([name, moment]) => ({
        name,
        minutes: minutesIn(place.timeZone, moment),
      }))
  );
}
