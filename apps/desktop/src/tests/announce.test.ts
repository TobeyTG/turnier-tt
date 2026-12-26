import { parseAnnouncementSettings } from "@/features/hall/lib/announcementSettings";
import { callPhrases } from "@/features/hall/lib/callText";
import { pickVoice } from "@/features/hall/lib/voices";
import type { MatchDetails } from "@/types/db";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const person = (first_name: string, last_name: string, pronunciation: string | null = null) => ({
  first_name,
  last_name,
  pronunciation,
});

const doubles = {
  player1: person("Timo", "Boll"),
  partner1: person("Patrick", "Franziska"),
  player2: person("Dang", "Qiu", "Dang Tschiu"),
  partner2: null,
  division: { name: "Herren A" },
} as unknown as MatchDetails;

const voice = (voiceURI: string, lang: string, options: Partial<SpeechSynthesisVoice> = {}) =>
  ({ voiceURI, name: voiceURI, lang, localService: true, default: false, ...options }) as SpeechSynthesisVoice;

describe("callPhrases", () => {
  it("names the table, both sides with partners, and the class, as they are pronounced", () => {
    expect(callPhrases(doubles, "4")).toEqual([
      "Tisch 4",
      "Timo Boll und Patrick Franziska",
      "gegen Dang Tschiu",
      "Herren A",
    ]);
  });

  it("reads a team by its name alone", () => {
    const teams = { ...doubles, player1: person("", "TTC Nord"), partner1: null, division: null };
    expect(callPhrases(teams as unknown as MatchDetails, "1")).toEqual(["Tisch 1", "TTC Nord", "gegen Dang Tschiu"]);
  });
});

describe("pickVoice", () => {
  const english = voice("en", "en-US", { default: true });
  const online = voice("online", "de-DE", { localService: false });
  const anna = voice("anna", "de_DE");
  const hedda = voice("hedda", "de-DE");

  it("takes the chosen voice, or a German one when it is gone", () => {
    expect(pickVoice([english, anna, hedda], "hedda")).toBe(hedda);
    expect(pickVoice([english, anna, hedda], "removed")).toBe(anna);
  });

  it("never takes an online voice", () => {
    expect(pickVoice([online, english], "online")).toBe(english);
    expect(pickVoice([online], "online")).toBeUndefined();
  });
});

describe("parseAnnouncementSettings", () => {
  it("falls back to the default for what is missing or broken", () => {
    const defaults = { voice: null, tempo: "normal", gong: true, twice: false };
    expect(parseAnnouncementSettings(null)).toEqual(defaults);
    expect(parseAnnouncementSettings("{broken")).toEqual(defaults);
    expect(parseAnnouncementSettings('{"tempo":"warp","twice":true}')).toEqual({ ...defaults, twice: true });
  });
});

describe("announce", () => {
  const spoken: string[] = [];
  let ends = true;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
    spoken.length = 0;
    ends = true;
    class Utterance extends EventTarget {
      constructor(readonly text: string) {
        super();
      }
    }
    const speechSynthesis = {
      getVoices: () => [voice("anna", "de-DE")],
      speak: (utterance: Utterance) => {
        spoken.push(utterance.text);
        if (ends) setTimeout(() => utterance.dispatchEvent(new Event("end")), 500);
      },
      cancel: () => {},
    };
    vi.stubGlobal("window", { speechSynthesis });
    vi.stubGlobal("speechSynthesis", speechSynthesis);
    vi.stubGlobal("SpeechSynthesisUtterance", Utterance);
    // No AudioContext here: the gong fails, as without a sound card, and the call must still come.
    vi.stubGlobal("localStorage", { getItem: () => '{"twice":true}' });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("finishes a call, said twice, before the next one starts", async () => {
    const { announce } = await import("@/features/hall/lib/announce");
    void announce(doubles, "4");
    void announce(doubles, "5");
    await vi.runAllTimersAsync();
    expect(spoken.filter((text) => text.startsWith("Tisch"))).toEqual(["Tisch 4", "Tisch 4", "Tisch 5", "Tisch 5"]);
    expect(spoken).toHaveLength(16);
  });

  it("goes on when the speech engine never reports the end", async () => {
    ends = false;
    const { announce } = await import("@/features/hall/lib/announce");
    void announce(doubles, "4");
    await vi.runAllTimersAsync();
    expect(spoken).toHaveLength(8);
  });
});
