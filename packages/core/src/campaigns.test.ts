import { describe, expect, it } from "vitest";
import {
  adTextProblem,
  adTextSchema,
  analyseAdText,
  campaignMessageParts,
  countryOptions,
  flagEmoji,
  hasDomainPlaceholder,
  LINK_PLACEHOLDERS,
  lapCommentSchema,
  lapScheduleSchema,
  linkSchema,
  messageParts,
  newCampaignSchema,
  parseSenderIds,
  renameCampaignSchema,
  renderPreview,
  senderIdsInputSchema,
  sendSettingsSchema,
  sidGroupSchema,
  splitAdTexts,
  TEXT_PLACEHOLDERS,
  timezoneForCountry,
  timezoneOptions,
  topUpSchema,
} from "./campaigns.js";

describe("newCampaignSchema", () => {
  it("accepts a name, an ISO-2 country and an IANA timezone", () => {
    const parsed = newCampaignSchema.parse({
      name: " Roy Boy ES ",
      country: "es",
      timezone: "Europe/Madrid",
    });
    expect(parsed).toEqual({ name: "Roy Boy ES", country: "ES", timezone: "Europe/Madrid" });
  });

  it("rejects an empty name, a name over 120 chars, a bad country and a bad timezone", () => {
    const base = { name: "x", country: "ES", timezone: "Europe/Madrid" };
    expect(newCampaignSchema.safeParse({ ...base, name: "  " }).success).toBe(false);
    expect(newCampaignSchema.safeParse({ ...base, name: "a".repeat(121) }).success).toBe(false);
    expect(newCampaignSchema.safeParse({ ...base, country: "ESP" }).success).toBe(false);
    expect(newCampaignSchema.safeParse({ ...base, timezone: "Mars/Olympus" }).success).toBe(false);
  });
});

describe("sidGroupSchema and sender ids", () => {
  it("validates a group name and country", () => {
    expect(sidGroupSchema.parse({ name: "ES Casino", country: "ES" })).toEqual({
      name: "ES Casino",
      country: "ES",
    });
    expect(sidGroupSchema.safeParse({ name: "", country: "ES" }).success).toBe(false);
  });

  it("parses one per line or comma separated, trims and dedupes", () => {
    expect(parseSenderIds("LUCKY777, BONUS777\nlucky777\n\n  VIPCLUB ,BONUS777")).toEqual([
      "LUCKY777",
      "BONUS777",
      "lucky777",
      "VIPCLUB",
    ]);
  });

  it("rejects values outside 3..11 alphanumeric characters and an empty input", () => {
    expect(senderIdsInputSchema.safeParse("AB").success).toBe(false);
    expect(senderIdsInputSchema.safeParse("ABCDEFGHIJKL").success).toBe(false);
    expect(senderIdsInputSchema.safeParse("LUCKY 777").success).toBe(false);
    expect(senderIdsInputSchema.safeParse("LUCKY-777").success).toBe(false);
    expect(senderIdsInputSchema.safeParse("\n,\n").success).toBe(false);
    expect(senderIdsInputSchema.parse("LUCKY777,BONUS777")).toEqual(["LUCKY777", "BONUS777"]);
  });
});

describe("adTextSchema and splitAdTexts", () => {
  it("accepts 1..1000 characters", () => {
    expect(adTextSchema.parse({ text: "Hi {{domain}}" })).toEqual({ text: "Hi {{domain}}" });
    expect(adTextSchema.safeParse({ text: "" }).success).toBe(false);
    expect(adTextSchema.safeParse({ text: "a".repeat(1001) }).success).toBe(false);
  });

  it("splits several texts on a line containing only //", () => {
    expect(splitAdTexts("First {{domain}}\n//\nSecond {{domain}}\n  //  \nThird")).toEqual([
      "First {{domain}}",
      "Second {{domain}}",
      "Third",
    ]);
    expect(splitAdTexts("Only one // inline")).toEqual(["Only one // inline"]);
    expect(splitAdTexts("\n//\n")).toEqual([]);
  });
});

describe("linkSchema", () => {
  it("accepts http(s) urls with placeholders", () => {
    const parsed = linkSchema.parse({
      name: "Trixino",
      url: "https://trk.example.com/click?o=75&sub_id1={{dynamic}}&geo={{geo}}",
    });
    expect(parsed.name).toBe("Trixino");
  });

  it("rejects non-http schemes and junk", () => {
    expect(linkSchema.safeParse({ name: "x", url: "ftp://example.com" }).success).toBe(false);
    expect(linkSchema.safeParse({ name: "x", url: "not a url" }).success).toBe(false);
    expect(linkSchema.safeParse({ name: "", url: "https://example.com" }).success).toBe(false);
  });
});

describe("sendSettingsSchema", () => {
  it("defaults test size to 200, reuse to account_wide and send now", () => {
    expect(sendSettingsSchema.parse({})).toEqual({
      testSize: 200,
      contactReuse: "account_wide",
      sendAll: false,
      sendNow: true,
    });
  });

  it("bounds the test size and requires a start time when not sending now", () => {
    expect(sendSettingsSchema.safeParse({ testSize: 0 }).success).toBe(false);
    expect(sendSettingsSchema.safeParse({ testSize: 100_001 }).success).toBe(false);
    expect(sendSettingsSchema.safeParse({ testSize: 1.5 }).success).toBe(false);
    expect(sendSettingsSchema.safeParse({ sendNow: false }).success).toBe(false);
    expect(sendSettingsSchema.safeParse({ sendNow: false, scheduledAt: "soon" }).success).toBe(
      false,
    );
    const parsed = sendSettingsSchema.parse({
      sendNow: false,
      scheduledAt: "2026-09-14T10:00:00.000Z",
      contactReuse: "per_campaign",
    });
    expect(parsed.scheduledAt).toBe("2026-09-14T10:00:00.000Z");
    expect(parsed.contactReuse).toBe("per_campaign");
  });
});

describe("timezones and countries", () => {
  it("maps countries to their zone and falls back to UTC", () => {
    expect(timezoneForCountry("ES")).toBe("Europe/Madrid");
    expect(timezoneForCountry("gb")).toBe("Europe/London");
    expect(timezoneForCountry("NZ")).toBe("Pacific/Auckland");
    expect(timezoneForCountry("NO")).toBe("Europe/Oslo");
    expect(timezoneForCountry("XX")).toBe("UTC");
  });

  it("offers every mapped zone once, plus UTC, sorted", () => {
    expect(timezoneOptions).toContain("Europe/Madrid");
    expect(timezoneOptions).toContain("UTC");
    expect(new Set(timezoneOptions).size).toBe(timezoneOptions.length);
    expect([...timezoneOptions].sort()).toEqual(timezoneOptions);
  });

  it("lists countries with a name and a flag", () => {
    const spain = countryOptions.find((c) => c.code === "ES");
    expect(spain).toEqual({ code: "ES", name: "Spain", flag: "🇪🇸" });
    expect(flagEmoji("GB")).toBe("🇬🇧");
  });
});

describe("ad text checks", () => {
  const rules = { requireDomain: true, longMessage: false, linkLength: 50 };

  it("counts {{domain}} at the length of the real short link", () => {
    // 99 letters, a space and a 50-character link: 150 characters, one part.
    const text = `${"a".repeat(99)} {{domain}}`;
    expect(analyseAdText(text, 50).chars).toBe(150);
    expect(analyseAdText(text, 50).parts).toBe(1);
    // The same text with a 70-character link needs two parts.
    expect(analyseAdText(text, 70).parts).toBe(2);
  });

  it("counts a randomizer at its longest option and the phone at full length", () => {
    expect(analyseAdText("{a|bbbb|cc}", 50).chars).toBe(4);
    expect(analyseAdText("{{phone}}", 50).chars).toBe(16);
  });

  it("accepts a one-part text with the link", () => {
    expect(adTextProblem("Win now {{domain}}", rules)).toBeNull();
  });

  it("refuses a text that is two parts once the link is filled in, unless Long message is on", () => {
    const text = `${"a".repeat(120)} {{domain}}`;
    expect(adTextProblem(text, rules)).toMatch(/Long message/);
    expect(adTextProblem(text, { ...rules, longMessage: true })).toBeNull();
  });

  it("refuses a text without {{domain}} unless the check is off", () => {
    expect(adTextProblem("Win now", rules)).toMatch(/\{\{domain\}\}/);
    expect(adTextProblem("Win now", { ...rules, requireDomain: false })).toBeNull();
  });

  it("refuses {{opt_out}} until the opt-out wording is decided", () => {
    expect(adTextProblem("Win {{domain}} {{ opt_out }}", rules)).toMatch(/opt_out/);
  });
});

describe("messageParts", () => {
  it("is the parts of the longest text as sent, so an estimate is never below the charge", () => {
    const long = `${"a".repeat(130)} {{domain}}`;
    expect(messageParts(["Short {{domain}}", long], 50)).toBe(2);
    expect(messageParts(["Short {{domain}}"], 50)).toBe(1);
  });

  it("is one part without texts", () => {
    expect(messageParts([], 50)).toBe(1);
  });

  it("for a campaign, counts active texts only and {{domain}} empty without an active link", () => {
    const long = `${"a".repeat(130)} {{domain}}`;
    const texts = [
      { text: "Short {{domain}}", active: true },
      { text: "x".repeat(200), active: false },
      { text: long, active: true },
    ];
    expect(campaignMessageParts({ adTexts: texts, links: [{ active: true }] }, 50)).toBe(2);
    expect(campaignMessageParts({ adTexts: texts, links: [{ active: false }] }, 50)).toBe(1);
  });
});

describe("placeholders", () => {
  it("defines the text and link placeholders", () => {
    expect(TEXT_PLACEHOLDERS.map((p) => p.key)).toEqual([
      "domain",
      "first_name",
      "last_name",
      "phone",
      "random",
    ]);
    expect(LINK_PLACEHOLDERS).toContain("dynamic");
    expect(LINK_PLACEHOLDERS).toContain("custom5");
    expect(LINK_PLACEHOLDERS).toContain("cost");
    expect(LINK_PLACEHOLDERS).toHaveLength(18);
  });

  it("detects the domain placeholder", () => {
    expect(hasDomainPlaceholder("Win now {{domain}}")).toBe(true);
    expect(hasDomainPlaceholder("Win now {{ domain }}")).toBe(true);
    expect(hasDomainPlaceholder("Win now")).toBe(false);
  });

  it("renders a preview with sample values and picks the first randomizer option", () => {
    const out = renderPreview("{Hi|Hello} {{first_name}}, open {{domain}} {{unknown}}", {
      first_name: "Ana",
      domain: "https://snd.ex/abc",
    });
    expect(out).toBe("Hi Ana, open https://snd.ex/abc {{unknown}}");
  });
});

describe("lap schemas", () => {
  it("topUpSchema coerces the amount and refuses zero", () => {
    expect(topUpSchema.parse({ amountEur: "50" })).toEqual({ amountEur: 50 });
    expect(() => topUpSchema.parse({ amountEur: 0 })).toThrow();
  });

  it("lapCommentSchema trims and caps at 500 characters", () => {
    expect(lapCommentSchema.parse({ comment: "  note  " })).toEqual({ comment: "note" });
    expect(() => lapCommentSchema.parse({ comment: "x".repeat(501) })).toThrow();
  });

  it("lapScheduleSchema wants an ISO time with an offset", () => {
    expect(lapScheduleSchema.parse({ scheduledAt: "2026-11-08T09:00:00+01:00" })).toEqual({
      scheduledAt: "2026-11-08T09:00:00+01:00",
    });
    expect(() => lapScheduleSchema.parse({ scheduledAt: "tomorrow" })).toThrow();
  });
});

describe("renameCampaignSchema (D4-26)", () => {
  const id = "0d4f1f5e-5c3a-4b7e-9b1a-2f6d8c9e0a11";
  it("takes a campaign and a new name, trimmed", () => {
    expect(renameCampaignSchema.parse({ campaignId: id, name: "  Roy Boy UK Batch 3  " })).toEqual({
      campaignId: id,
      name: "Roy Boy UK Batch 3",
    });
  });
  it("refuses an empty name, one over 120 characters, or no campaign id", () => {
    expect(renameCampaignSchema.safeParse({ campaignId: id, name: "   " }).success).toBe(false);
    expect(renameCampaignSchema.safeParse({ campaignId: id, name: "a".repeat(121) }).success).toBe(
      false,
    );
    expect(renameCampaignSchema.safeParse({ campaignId: "nope", name: "Fine" }).success).toBe(
      false,
    );
  });
});
