import { describe, expect, it } from "vitest";
import { LIVE_SIGNALS, findLiveSignal } from "./liveSignals";

describe("LIVE_SIGNALS", () => {
  it("names each signal once", () => {
    const ids = LIVE_SIGNALS.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("gives a range only as low then high, and every entry a sentence", () => {
    for (const entry of LIVE_SIGNALS) {
      expect(entry.about.endsWith("."), entry.id).toBe(true);
      if (entry.range) expect(entry.range[0], entry.id).toBeLessThan(entry.range[1]);
    }
  });

  it("marks the signals that carry a word, which a rule reads as 0", () => {
    expect(LIVE_SIGNALS.filter((entry) => entry.kind === "text").map((entry) => entry.id)).toEqual(["gesture", "pose", "weather.condition"]);
  });

  it("finds a signal by its exact name only", () => {
    expect(findLiveSignal("sound_bass")?.needs).toBe("microphone");
    expect(findLiveSignal("time.sunriseOffset")?.range).toEqual([-1, 1]);
    expect(findLiveSignal("Sound_Bass")).toBeNull();
  });
});
