// Single source of truth for birthday status, Western Zodiac, and Chinese Zodiac ("Year of the ...").
// All date inputs use "YYYY-MM-DD" day keys so calculations never drift across timezones.

export type WesternZodiac = {
  name: string;
  symbol: string;
  element: "Fire" | "Earth" | "Air" | "Water";
  dateRange: string;
};

export type ChineseZodiac = {
  animal: string;
  emoji: string;
  /** e.g. "Year of the Dragon" */
  label: string;
  element: "Wood" | "Fire" | "Earth" | "Metal" | "Water";
  /** e.g. "Wood Dragon" */
  fullTitle: string;
  lunarYear: number;
};

export type BirthdayInfo = {
  birthDateKey: string;
  formattedBirthday: string;
  monthDayLabel: string;
  age: number;
  isBirthdayToday: boolean;
  daysUntilBirthday: number;
  zodiac: WesternZodiac;
  chineseZodiac: ChineseZodiac;
};

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseDateKey(key: string | null | undefined): { year: number; month: number; day: number } | null {
  if (!key) return null;
  const m = DATE_KEY_RE.exec(key.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null;
  }
  return { year, month, day };
}

const isLeapYear = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

/**
 * Returns the Western Zodiac sign for a "YYYY-MM-DD" birth date.
 */
export function westernZodiacOf(birthDateKey: string): WesternZodiac | null {
  const p = parseDateKey(birthDateKey);
  if (!p) return null;
  const { month, day } = p;

  if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) {
    return { name: "Aries", symbol: "♈", element: "Fire", dateRange: "Mar 21 – Apr 19" };
  }
  if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) {
    return { name: "Taurus", symbol: "♉", element: "Earth", dateRange: "Apr 20 – May 20" };
  }
  if ((month === 5 && day >= 21) || (month === 6 && day <= 20)) {
    return { name: "Gemini", symbol: "♊", element: "Air", dateRange: "May 21 – Jun 20" };
  }
  if ((month === 6 && day >= 21) || (month === 7 && day <= 22)) {
    return { name: "Cancer", symbol: "♋", element: "Water", dateRange: "Jun 21 – Jul 22" };
  }
  if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) {
    return { name: "Leo", symbol: "♌", element: "Fire", dateRange: "Jul 23 – Aug 22" };
  }
  if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) {
    return { name: "Virgo", symbol: "♍", element: "Earth", dateRange: "Aug 23 – Sep 22" };
  }
  if ((month === 9 && day >= 23) || (month === 10 && day <= 22)) {
    return { name: "Libra", symbol: "♎", element: "Air", dateRange: "Sep 23 – Oct 22" };
  }
  if ((month === 10 && day >= 23) || (month === 11 && day <= 21)) {
    return { name: "Scorpio", symbol: "♏", element: "Water", dateRange: "Oct 23 – Nov 21" };
  }
  if ((month === 11 && day >= 22) || (month === 12 && day <= 21)) {
    return { name: "Sagittarius", symbol: "♐", element: "Fire", dateRange: "Nov 22 – Dec 21" };
  }
  if ((month === 12 && day >= 22) || (month === 1 && day <= 19)) {
    return { name: "Capricorn", symbol: "♑", element: "Earth", dateRange: "Dec 22 – Jan 19" };
  }
  if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) {
    return { name: "Aquarius", symbol: "♒", element: "Air", dateRange: "Jan 20 – Feb 18" };
  }
  return { name: "Pisces", symbol: "♓", element: "Water", dateRange: "Feb 19 – Mar 20" };
}

const CHINESE_ANIMALS: readonly { animal: string; emoji: string }[] = [
  { animal: "Rat", emoji: "🐀" },
  { animal: "Ox", emoji: "🐂" },
  { animal: "Tiger", emoji: "🐅" },
  { animal: "Rabbit", emoji: "🐇" },
  { animal: "Dragon", emoji: "🐉" },
  { animal: "Snake", emoji: "🐍" },
  { animal: "Horse", emoji: "🐎" },
  { animal: "Goat", emoji: "🐐" },
  { animal: "Monkey", emoji: "🐒" },
  { animal: "Rooster", emoji: "🐓" },
  { animal: "Dog", emoji: "🐕" },
  { animal: "Pig", emoji: "🐖" },
];

const CHINESE_ELEMENTS: readonly ("Wood" | "Fire" | "Earth" | "Metal" | "Water")[] = [
  "Wood",
  "Fire",
  "Earth",
  "Metal",
  "Water",
];

let chineseCalendarFormatter: Intl.DateTimeFormat | null | undefined;

function chineseLunarYearFor(year: number, month: number, day: number): number {
  try {
    if (chineseCalendarFormatter === undefined) {
      chineseCalendarFormatter = new Intl.DateTimeFormat("en-US-u-ca-chinese", {
        year: "numeric",
        month: "numeric",
        day: "numeric",
        timeZone: "UTC",
      });
    }
    if (chineseCalendarFormatter) {
      // Use noon UTC so there is never a midnight boundary drift
      const parts = chineseCalendarFormatter.formatToParts(new Date(Date.UTC(year, month - 1, day, 12, 0, 0)));
      const related = parts.find((part) => (part.type as string) === "relatedYear")?.value;
      if (related && /^\d{3,4}$/.test(related)) {
        return Number(related);
      }
    }
  } catch {
    chineseCalendarFormatter = null;
  }
  return year;
}

/**
 * Returns the Chinese Zodiac ("Year of the ...") for a "YYYY-MM-DD" birth date,
 * accurately respecting the Lunar New Year boundary.
 */
export function chineseZodiacOf(birthDateKey: string): ChineseZodiac | null {
  const p = parseDateKey(birthDateKey);
  if (!p) return null;

  const lunarYear = chineseLunarYearFor(p.year, p.month, p.day);
  const animalIdx = ((lunarYear - 4) % 12 + 12) % 12;
  const stemIdx = ((lunarYear - 4) % 10 + 10) % 10;
  const element = CHINESE_ELEMENTS[Math.floor(stemIdx / 2)];
  const { animal, emoji } = CHINESE_ANIMALS[animalIdx];

  return {
    animal,
    emoji,
    label: `Year of the ${animal}`,
    element,
    fullTitle: `${element} ${animal}`,
    lunarYear,
  };
}

function observedMonthDay(birthMonth: number, birthDay: number, year: number): { month: number; day: number } {
  // For Feb 29 birthdays in a non-leap year, observe on Feb 28.
  if (birthMonth === 2 && birthDay === 29 && !isLeapYear(year)) {
    return { month: 2, day: 28 };
  }
  return { month: birthMonth, day: birthDay };
}

/**
 * Computes full birthday metadata including whether today is the account holder's birthday,
 * age, countdown days, Western Zodiac, and Chinese Zodiac ("Year of the ...").
 */
export function birthdayInfo(birthDateKey: string | null | undefined, todayKey: string): BirthdayInfo | null {
  const birth = parseDateKey(birthDateKey);
  const today = parseDateKey(todayKey);
  if (!birth || !today) return null;

  const zodiac = westernZodiacOf(birthDateKey!);
  const chineseZodiac = chineseZodiacOf(birthDateKey!);
  if (!zodiac || !chineseZodiac) return null;

  const obsThisYear = observedMonthDay(birth.month, birth.day, today.year);
  const isBirthdayToday = today.month === obsThisYear.month && today.day === obsThisYear.day;

  // Compute completed age as of todayKey
  let age = today.year - birth.year;
  if (today.month < obsThisYear.month || (today.month === obsThisYear.month && today.day < obsThisYear.day)) {
    age -= 1;
  }
  age = Math.max(0, age);

  // Days until next birthday
  let daysUntilBirthday = 0;
  if (!isBirthdayToday) {
    const todayUtc = Date.UTC(today.year, today.month - 1, today.day);
    let nextUtc = Date.UTC(today.year, obsThisYear.month - 1, obsThisYear.day);
    if (nextUtc < todayUtc) {
      const obsNextYear = observedMonthDay(birth.month, birth.day, today.year + 1);
      nextUtc = Date.UTC(today.year + 1, obsNextYear.month - 1, obsNextYear.day);
    }
    daysUntilBirthday = Math.round((nextUtc - todayUtc) / 86_400_000);
  }

  const birthUtc = new Date(Date.UTC(birth.year, birth.month - 1, birth.day));
  const formattedBirthday = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(birthUtc);
  const monthDayLabel = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "long",
    day: "numeric",
  }).format(birthUtc);

  return {
    birthDateKey: birthDateKey!.trim(),
    formattedBirthday,
    monthDayLabel,
    age,
    isBirthdayToday,
    daysUntilBirthday,
    zodiac,
    chineseZodiac,
  };
}
