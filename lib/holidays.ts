// Public holidays, worked out on the device for any year.

import { toDateKey } from "./tasks";

export const COUNTRIES = {
  PK: { name: "Pakistan", flag: "🇵🇰" },
  AE: { name: "UAE", flag: "🇦🇪" },
  EG: { name: "Egypt", flag: "🇪🇬" },
} as const;

export type CountryCode = keyof typeof COUNTRIES;

/** Decided by the moon, or often swapped for a nearby Thursday. */
export type Note = "moon" | "thursday";

export type Holiday = {
  name: string;
  countries: CountryCode[];
  /** Why the real day off can differ from this one. */
  note: Note | null;
};

type Rules = {
  /** By month and day, "MM-DD". */
  fixed: Record<string, string>;
  /** By month and day of the Islamic calendar, "month/day". */
  islamic: Record<string, string>;
  /** Days the moon is usually seen after Saudi Arabia. */
  moonDelay: number;
};

const NEW_YEAR = "Islamic New Year";
const BIRTHDAY = "Prophet's Birthday";
const EID_AL_FITR = {
  "10/1": "Eid al-Fitr",
  "10/2": "Eid al-Fitr",
  "10/3": "Eid al-Fitr",
};
const EID_AL_ADHA = {
  "12/10": "Eid al-Adha",
  "12/11": "Eid al-Adha",
  "12/12": "Eid al-Adha",
};

const RULES: Record<CountryCode, Rules> = {
  PK: {
    fixed: {
      "02-05": "Kashmir Day",
      "03-23": "Pakistan Day",
      "05-01": "Labour Day",
      "05-28": "Youm-e-Takbeer",
      "08-14": "Independence Day",
      "11-09": "Iqbal Day",
      "12-25": "Quaid-e-Azam Day",
    },
    islamic: {
      ...EID_AL_FITR,
      ...EID_AL_ADHA,
      "1/9": "Ashura",
      "1/10": "Ashura",
      "3/12": BIRTHDAY,
    },
    moonDelay: 1,
  },
  AE: {
    fixed: {
      "01-01": "New Year's Day",
      "12-02": "UAE National Day",
      "12-03": "UAE National Day",
    },
    islamic: {
      ...EID_AL_FITR,
      "12/9": "Arafat Day",
      ...EID_AL_ADHA,
      "1/1": NEW_YEAR,
      "3/12": BIRTHDAY,
    },
    moonDelay: 0,
  },
  EG: {
    fixed: {
      "01-07": "Coptic Christmas",
      "01-25": "25 January Revolution Day",
      "04-25": "Sinai Liberation Day",
      "05-01": "Labour Day",
      "06-30": "30 June Revolution Day",
      "07-23": "23 July Revolution Day",
      "10-06": "Armed Forces Day",
    },
    islamic: {
      ...EID_AL_FITR,
      "12/9": "Arafat Day",
      ...EID_AL_ADHA,
      "12/13": "Eid al-Adha",
      "1/1": NEW_YEAR,
      "3/12": BIRTHDAY,
    },
    moonDelay: 0,
  },
};

// Egypt often gives the Thursday off instead of these, to make a long weekend.
const EGYPT_MOVES = new Set(["01-25", "04-25", "06-30", "07-23", "10-06"]);
const WEDNESDAY = 3;

// Earlier Islamic holidays are already known, and some fell on other days than
// the calculation gives, so they are left out.
const FIRST_ISLAMIC_YEAR = 2027;

const islamicFormat = new Intl.DateTimeFormat(
  "en-u-ca-islamic-umalqura-nu-latn",
  { month: "numeric", day: "numeric", timeZone: "UTC" },
);

function islamicDay(date: Date, daysEarlier: number): string {
  const parts = islamicFormat.formatToParts(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate() - daysEarlier),
  );
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${part("month")}/${part("day")}`;
}

/** The Monday after Orthodox Easter. Right for the years 1900 to 2099. */
function shamElNessim(year: number): string {
  const moon = (19 * (year % 19) + 15) % 30;
  const weekday = (2 * (year % 4) + 4 * (year % 7) - moon + 34) % 7;
  // Easter is this many days after 22 March in the old Julian calendar, which
  // runs 13 days behind. Monday is one day later.
  return toDateKey(new Date(year, 2, 22 + moon + weekday + 13 + 1));
}

export function holidaysOn(date: Date): Holiday[] {
  const key = toDateKey(date);
  const monthDay = key.slice(5);
  const found = new Map<string, Holiday>();

  function add(country: CountryCode, name: string, note: Note | null) {
    const holiday = found.get(name);
    if (holiday) holiday.countries.push(country);
    else found.set(name, { name, countries: [country], note });
  }

  for (const country of Object.keys(RULES) as CountryCode[]) {
    const { fixed, islamic, moonDelay } = RULES[country];
    if (fixed[monthDay]) {
      const moves =
        country === "EG" &&
        EGYPT_MOVES.has(monthDay) &&
        date.getDay() <= WEDNESDAY;
      add(country, fixed[monthDay], moves ? "thursday" : null);
    }
    if (date.getFullYear() >= FIRST_ISLAMIC_YEAR) {
      const name = islamic[islamicDay(date, moonDelay)];
      if (name) add(country, name, "moon");
    }
  }
  if (key === shamElNessim(date.getFullYear()))
    add("EG", "Sham el-Nessim", null);
  return [...found.values()];
}
