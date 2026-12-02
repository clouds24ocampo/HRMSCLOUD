import { describe, expect, it } from "vitest";
import { birthdayInfo, chineseZodiacOf, westernZodiacOf } from "./birthday";

describe("birthday, Western zodiac, and Chinese zodiac helpers", () => {
  it("resolves all 12 Western zodiac signs accurately across boundary dates", () => {
    expect(westernZodiacOf("1995-03-21")?.name).toBe("Aries");
    expect(westernZodiacOf("1995-04-19")?.name).toBe("Aries");
    expect(westernZodiacOf("1995-04-20")?.name).toBe("Taurus");
    expect(westernZodiacOf("1995-05-21")?.name).toBe("Gemini");
    expect(westernZodiacOf("1995-06-21")?.name).toBe("Cancer");
    expect(westernZodiacOf("1995-07-23")?.name).toBe("Leo");
    expect(westernZodiacOf("1995-08-23")?.name).toBe("Virgo");
    expect(westernZodiacOf("1995-09-23")?.name).toBe("Libra");
    expect(westernZodiacOf("1995-10-23")?.name).toBe("Scorpio");
    expect(westernZodiacOf("1995-11-22")?.name).toBe("Sagittarius");
    expect(westernZodiacOf("1995-12-21")?.name).toBe("Sagittarius");
    expect(westernZodiacOf("1995-12-22")?.name).toBe("Capricorn");
    expect(westernZodiacOf("1996-01-19")?.name).toBe("Capricorn");
    expect(westernZodiacOf("1996-01-20")?.name).toBe("Aquarius");
    expect(westernZodiacOf("1996-02-19")?.name).toBe("Pisces");
    expect(westernZodiacOf("1996-03-20")?.name).toBe("Pisces");
  });

  it("computes accurate Chinese zodiac (Year of the ...) respecting Lunar New Year boundaries", () => {
    // Lunar New Year 1995 was Jan 31, 1995
    expect(chineseZodiacOf("1995-01-30")).toMatchObject({
      animal: "Dog",
      label: "Year of the Dog",
      element: "Wood",
      lunarYear: 1994,
    });
    expect(chineseZodiacOf("1995-01-31")).toMatchObject({
      animal: "Pig",
      label: "Year of the Pig",
      element: "Wood",
      lunarYear: 1995,
    });

    // Lunar New Year 2000 was Feb 5, 2000
    expect(chineseZodiacOf("2000-02-04")).toMatchObject({
      animal: "Rabbit",
      label: "Year of the Rabbit",
      lunarYear: 1999,
    });
    expect(chineseZodiacOf("2000-02-05")).toMatchObject({
      animal: "Dragon",
      label: "Year of the Dragon",
      element: "Metal",
      lunarYear: 2000,
    });

    // 2024 Year of the Wood Dragon (Feb 10, 2024)
    expect(chineseZodiacOf("2024-02-10")).toMatchObject({
      animal: "Dragon",
      label: "Year of the Dragon",
      element: "Wood",
      fullTitle: "Wood Dragon",
      lunarYear: 2024,
    });

    // 2026 Year of the Fire Horse (Feb 17, 2026)
    expect(chineseZodiacOf("2026-02-17")).toMatchObject({
      animal: "Horse",
      label: "Year of the Horse",
      element: "Fire",
      fullTitle: "Fire Horse",
      lunarYear: 2026,
    });
  });

  it("detects when today is the account holder's birthday and computes age & countdown", () => {
    const bdayToday = birthdayInfo("1995-12-01", "2026-12-01");
    expect(bdayToday).not.toBeNull();
    expect(bdayToday?.isBirthdayToday).toBe(true);
    expect(bdayToday?.daysUntilBirthday).toBe(0);
    expect(bdayToday?.age).toBe(31);
    expect(bdayToday?.formattedBirthday).toBe("December 1, 1995");
    expect(bdayToday?.zodiac.name).toBe("Sagittarius");
    expect(bdayToday?.chineseZodiac.label).toBe("Year of the Pig");

    const dayBefore = birthdayInfo("1995-12-01", "2026-11-30");
    expect(dayBefore?.isBirthdayToday).toBe(false);
    expect(dayBefore?.daysUntilBirthday).toBe(1);
    expect(dayBefore?.age).toBe(30);

    const dayAfter = birthdayInfo("1995-12-01", "2026-12-02");
    expect(dayAfter?.isBirthdayToday).toBe(false);
    expect(dayAfter?.daysUntilBirthday).toBe(364);
    expect(dayAfter?.age).toBe(31);
  });

  it("handles leap-year Feb 29 birthdays gracefully in both leap and non-leap years", () => {
    expect(birthdayInfo("1996-02-29", "2026-02-28")?.isBirthdayToday).toBe(true);
    expect(birthdayInfo("1996-02-29", "2028-02-28")?.isBirthdayToday).toBe(false);
    expect(birthdayInfo("1996-02-29", "2028-02-29")?.isBirthdayToday).toBe(true);
  });

  it("returns null for empty or invalid dates", () => {
    expect(birthdayInfo(null, "2026-12-01")).toBeNull();
    expect(birthdayInfo("", "2026-12-01")).toBeNull();
    expect(birthdayInfo("2026-02-30", "2026-12-01")).toBeNull();
    expect(westernZodiacOf("not-a-date")).toBeNull();
    expect(chineseZodiacOf("1995-13-40")).toBeNull();
  });
});
