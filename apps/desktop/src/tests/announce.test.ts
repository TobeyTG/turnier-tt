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
  match: { id: 1 },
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

const speak = vi.hoisted(() => vi.fn<(lines: string[], rate: number) => Promise<number[]>>());
const getDownloadedVoice = vi.hoisted(() => vi.fn(async () => ({ installed: false, progress: null })));
const getMatch = vi.hoisted(() => vi.fn<() => Promise<{ match: { table_name: string | null; done: boolean } }>>());
const toast = vi.hoisted(() => ({ error: vi.fn(), warning: vi.fn() }));
vi.mock("@/bindings", () => ({ commands: { speak, getMatch, getDownloadedVoice } }));
vi.mock("sonner", () => ({ toast }));

/** Two samples: silence and half the loudest. */
const wav = [
  ...Array.from({ length: 24 }, () => 0),
  0x44,
  0xac,
  0,
  0,
  ...Array.from({ length: 16 }, () => 0),
  0,
  0,
  0,
  0x40,
];
const played = vi.fn();

function stubAudio(state: AudioContextState) {
  played.mockReset();
  vi.stubGlobal("AudioBuffer", function (options: AudioBufferOptions) {
    return { ...options, duration: 3, copyToChannel: vi.fn() };
  });
  vi.stubGlobal("AudioContext", function () {
    return {
      state,
      resume: () => new Promise((done) => state === "running" && done(null)),
      close: () => Promise.resolve(),
    };
  });
  vi.stubGlobal("AudioBufferSourceNode", function (_: unknown, options: AudioBufferSourceOptions) {
    return { connect: (to: unknown) => to, start: () => played(options.buffer) };
  });
}

describe("announce", () => {
  const spoken: string[] = [];
  let settings: object;
  let ends = true;
  let voices: SpeechSynthesisVoice[];
  const cancel = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
    spoken.length = 0;
    ends = true;
    voices = [voice("anna", "de-DE")];
    cancel.mockReset();
    settings = { twice: true };
    speak.mockReset();
    getMatch.mockReset().mockRejectedValue(new Error("not asked about"));
    toast.error.mockReset();
    toast.warning.mockReset();
    class Utterance extends EventTarget {
      constructor(readonly text: string) {
        super();
      }
    }
    const speechSynthesis = {
      getVoices: () => voices,
      speak: (utterance: Utterance) => {
        spoken.push(utterance.text);
        if (ends) setTimeout(() => utterance.dispatchEvent(new Event("end")), 500);
      },
      cancel,
    };
    vi.stubGlobal("window", { speechSynthesis });
    vi.stubGlobal("speechSynthesis", speechSynthesis);
    vi.stubGlobal("SpeechSynthesisUtterance", Utterance);
    // No AudioContext here: the gong fails, as without a sound card, and the call must still come.
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(settings) });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("finishes a call, said twice, before the next one starts", async () => {
    const { announce } = await import("@/features/hall/lib/announce");
    announce(doubles, "4");
    announce(doubles, "5");
    await vi.runAllTimersAsync();
    expect(spoken.filter((text) => text.startsWith("Tisch"))).toEqual(["Tisch 4", "Tisch 4", "Tisch 5", "Tisch 5"]);
    expect(spoken).toHaveLength(16);
  });

  it("goes on when the speech engine never reports the end", async () => {
    ends = false;
    const { announce } = await import("@/features/hall/lib/announce");
    const started = Date.now();
    announce(doubles, "4");
    await vi.runAllTimersAsync();
    const seconds = (Date.now() - started) / 1000;
    expect(spoken).toHaveLength(8);
    expect(cancel).toHaveBeenCalledTimes(8);
    expect(seconds).toBeLessThan(50);
  });

  it("falls silent and drops the waiting calls when stopped, and takes new ones", async () => {
    const { announce, stopAnnouncements } = await import("@/features/hall/lib/announce");
    announce(doubles, "4");
    announce(doubles, "5");
    await vi.advanceTimersByTimeAsync(100);
    stopAnnouncements();
    await vi.runAllTimersAsync();
    expect(spoken).toEqual(["Tisch 4"]);
    expect(toast.error).not.toHaveBeenCalled();
    expect(cancel).toHaveBeenCalled();
    announce(doubles, "6");
    await vi.runAllTimersAsync();
    expect(spoken).toContain("Tisch 6");
  });

  it("waits for voices that load late, and never speaks with an online one", async () => {
    speak.mockRejectedValue({ kind: "Invalid", message: "Die Stimme ist nicht installiert." });
    const { announce } = await import("@/features/hall/lib/announce");
    voices = [];
    announce(doubles, "4");
    await vi.advanceTimersByTimeAsync(300);
    expect(spoken).toEqual([]);
    voices = [voice("anna", "de-DE")];
    await vi.runAllTimersAsync();
    expect(spoken).toHaveLength(8);

    voices = [voice("online", "de-DE", { localService: false })];
    announce(doubles, "5");
    await vi.runAllTimersAsync();
    expect(toast.error).toHaveBeenCalledOnce();
    expect(spoken).toHaveLength(8);
  });

  it("falls back to the system's voice when the downloaded one fails", async () => {
    settings = { voice: "downloaded", tempo: "fast" };
    speak.mockRejectedValue({ kind: "Invalid", message: "Die Stimme ist nicht installiert." });
    const { announce } = await import("@/features/hall/lib/announce");
    announce(doubles, "4");
    await vi.runAllTimersAsync();
    expect(speak).toHaveBeenCalledWith(callPhrases(doubles, "4"), 1.2);
    expect(spoken).toEqual(callPhrases(doubles, "4"));
    expect(toast.warning).toHaveBeenCalledOnce();
  });

  it("says why a foreign voice speaks only where the downloaded one is installed", async () => {
    voices = [voice("english", "en-US")];
    speak.mockRejectedValue({ kind: "Invalid", message: "Die Dateien der Stimme sind beschädigt." });
    const { announce } = await import("@/features/hall/lib/announce");
    announce(doubles, "4");
    await vi.runAllTimersAsync();
    expect(toast.warning).not.toHaveBeenCalled();
    getDownloadedVoice.mockResolvedValueOnce({ installed: true, progress: null });
    announce(doubles, "5");
    await vi.runAllTimersAsync();
    expect(toast.warning).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("beschädigt"), expect.anything());
    expect(spoken).toHaveLength(16);
  });

  it("plays what the downloaded voice says, and is free for the next call as soon as it is stopped", async () => {
    settings = { voice: "downloaded", gong: false };
    stubAudio("running");
    const { announce, stopAnnouncements } = await import("@/features/hall/lib/announce");
    speak.mockReturnValueOnce(new Promise(() => {})).mockResolvedValue(wav);
    announce(doubles, "4");
    await vi.runAllTimersAsync();
    stopAnnouncements();
    announce(doubles, "5");
    await vi.runAllTimersAsync();
    expect(speak).toHaveBeenCalledTimes(2);
    expect(played).toHaveBeenCalledOnce();
    const recording = played.mock.lastCall?.[0];
    expect(recording).toMatchObject({ length: 2, sampleRate: 44_100 });
    expect(recording.copyToChannel).toHaveBeenCalledWith(new Float32Array([0, 0.5]), 0);
    expect(spoken).toEqual([]);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("calls anyway when the main computer does not answer, and can be stopped meanwhile", async () => {
    getMatch.mockReturnValue(new Promise(() => {}));
    const { announce, stopAnnouncements } = await import("@/features/hall/lib/announce");
    announce(doubles, "4");
    await vi.advanceTimersByTimeAsync(100);
    stopAnnouncements();
    announce(doubles, "5");
    await vi.runAllTimersAsync();
    expect(spoken.filter((text) => text.startsWith("Tisch"))).toEqual(["Tisch 5", "Tisch 5"]);
  });

  it("says so when the sound never starts, and goes on with the next call", async () => {
    settings = { voice: "downloaded" };
    stubAudio("suspended");
    speak.mockResolvedValue(wav);
    const { announce } = await import("@/features/hall/lib/announce");
    announce(doubles, "4");
    announce(doubles, "5");
    await vi.runAllTimersAsync();
    expect(speak).toHaveBeenCalledTimes(2);
    expect(played).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledTimes(2);
  });

  it("stops the sample without dropping the calls", async () => {
    const { announce, announceSample, stopSample } = await import("@/features/hall/lib/announce");
    announce(doubles, "4");
    const sample = announceSample();
    announce(doubles, "5");
    await vi.advanceTimersByTimeAsync(100);
    stopSample();
    await sample;
    await vi.runAllTimersAsync();
    expect(spoken.filter((text) => text.startsWith("Tisch"))).toEqual(["Tisch 4", "Tisch 4", "Tisch 5", "Tisch 5"]);
  });

  it("skips a waiting call whose match is no longer at that table", async () => {
    getMatch
      .mockResolvedValueOnce({ match: { table_name: "4", done: false } })
      .mockResolvedValueOnce({ match: { table_name: null, done: false } })
      .mockResolvedValueOnce({ match: { table_name: "6", done: true } })
      .mockRejectedValueOnce({ kind: "NotFound", message: "" });
    const { announce } = await import("@/features/hall/lib/announce");
    announce(doubles, "4");
    announce(doubles, "5");
    announce(doubles, "6");
    announce(doubles, "7");
    await vi.runAllTimersAsync();
    expect(spoken.filter((text) => text.startsWith("Tisch"))).toEqual(["Tisch 4", "Tisch 4"]);
  });

  it("says so when nothing on this computer can speak, and still takes the next call", async () => {
    vi.stubGlobal("window", {});
    speak.mockRejectedValue({ kind: "Invalid", message: "Die Stimme ist nicht installiert." });
    const { announce } = await import("@/features/hall/lib/announce");
    announce(doubles, "4");
    announce(doubles, "5");
    await vi.runAllTimersAsync();
    expect(toast.error).toHaveBeenCalledTimes(2);
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("Ansage fehlgeschlagen"), { id: "announcement" });
    expect(speak).toHaveBeenCalledTimes(2);
  });
});
