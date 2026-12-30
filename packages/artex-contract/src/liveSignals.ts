/**
 * The live signals a piece can react to, in one list: what each is called,
 * what it measures, what it needs switched on, and its range where the
 * source that produces it states one.
 *
 * Why here: the names were spread over `ArtexSignalType`, the World Signals
 * plugins and three partial lists in the Studio, so nothing could answer
 * "is this a real signal name?" A binding to a misspelt name is not an error
 * anywhere; it reads as silence.
 *
 * Data only, and no runtime import: `scripts/generate-studio-catalogue-mirror.mjs`
 * copies this file into the assistant connector's image.
 *
 * `range` is given only where the producing adapter or plugin documents it.
 * Absent means "not stated", not "unbounded".
 */
import type { ArtexSignalType } from "./v2/types";

/**
 * What must be on for the signal to carry anything. Proximity is the camera's
 * too: a USB proximity adapter exists, but no player starts it.
 */
export type LiveSignalNeed = "microphone" | "camera" | "midi" | "location";

export interface LiveSignalEntry {
  id: string;
  label: string;
  /** One plain sentence on what it measures. */
  about: string;
  /** "text" signals carry a word, not a number, and cannot drive a parameter. */
  kind: "number" | "text";
  range?: readonly [number, number];
  needs?: LiveSignalNeed;
}

type Entry = Omit<LiveSignalEntry, "id">;
const UNIT = [0, 1] as const;

/** Keyed by `ArtexSignalType`, so a signal added to the contract must be described here to compile. */
const HARDWARE: Record<ArtexSignalType, Entry> = {
  presence: { label: "Presence", about: "Whether someone is in front of the piece.", kind: "number", range: UNIT, needs: "camera" },
  proximity: { label: "Proximity", about: "How close the nearest person is.", kind: "number", range: UNIT, needs: "camera" },
  gesture: { label: "Gesture", about: "The name of a recognised hand gesture.", kind: "text", needs: "camera" },
  pose: { label: "Pose", about: "The name of a recognised body pose.", kind: "text", needs: "camera" },
  sound_level: { label: "Sound level", about: "Overall loudness.", kind: "number", range: UNIT, needs: "microphone" },
  sound_peak: { label: "Sound peak", about: "Sudden loud moments.", kind: "number", range: UNIT, needs: "microphone" },
  sound_bass: { label: "Bass", about: "Loudness of the low band (about 20-250 Hz): kick, bass.", kind: "number", range: UNIT, needs: "microphone" },
  sound_mid: { label: "Mids", about: "Loudness of the middle band (about 250-2000 Hz): voice, most instruments.", kind: "number", range: UNIT, needs: "microphone" },
  sound_high: { label: "Highs", about: "Loudness of the high band (about 2000-12000 Hz): cymbals, sibilance, air.", kind: "number", range: UNIT, needs: "microphone" },
  time: { label: "Time", about: "Milliseconds since the page loaded. It only grows, so a rule needs a floor and ceiling in milliseconds.", kind: "number" },
  idle_time: { label: "Idle time", about: "Milliseconds since someone was last seen.", kind: "number", needs: "camera" },
  movement_energy: { label: "Movement", about: "How much movement the camera sees.", kind: "number", range: UNIT, needs: "camera" },
  stillness_duration: { label: "Stillness", about: "How long the scene has been still. The Studio's sketch and HTML previews read it; a shader rule receives nothing from it today.", kind: "number" },
  face_present: { label: "Face present", about: "Whether the camera sees a face.", kind: "number", range: UNIT, needs: "camera" },
  face_x: { label: "Face, left to right", about: "Where the face is across the frame.", kind: "number", range: UNIT, needs: "camera" },
  face_y: { label: "Face, top to bottom", about: "Where the face is down the frame.", kind: "number", range: UNIT, needs: "camera" },
  face_size: { label: "Face size", about: "How much of the frame the face fills, a stand-in for distance.", kind: "number", range: UNIT, needs: "camera" },
  midi_beat_phase: { label: "Beat phase", about: "Position inside the current beat of a MIDI clock.", kind: "number", range: UNIT, needs: "midi" },
  midi_bar_phase: { label: "Bar phase", about: "Position inside the current bar of a MIDI clock.", kind: "number", range: UNIT, needs: "midi" },
  midi_tempo: { label: "Tempo", about: "Tempo of the MIDI clock, normalised: beats per minute divided by 240.", kind: "number", range: UNIT, needs: "midi" },
  midi_note_density: { label: "Note density", about: "How many MIDI notes are arriving, normalised.", kind: "number", range: UNIT, needs: "midi" },
  midi_active_notes: { label: "Held notes", about: "How many MIDI notes are held now, normalised: 16 held notes is 1.", kind: "number", range: UNIT, needs: "midi" },
  midi_last_note_velocity: { label: "Last note velocity", about: "How hard the last MIDI note was played.", kind: "number", range: UNIT, needs: "midi" },
  midi_last_note_pitch: { label: "Last note pitch", about: "Pitch of the last MIDI note, normalised: note number divided by 127.", kind: "number", range: UNIT, needs: "midi" },
};

/**
 * World Signals (`@artex/world-signals`, `WORLD_SIGNAL_IDS`). The generator
 * fails when that list names an id missing here.
 */
const WORLD: Record<string, Entry> = {
  "weather.condition": { label: "Weather", about: "The weather in words: clear, clouds, drizzle, rain, snow, thunderstorm or mist.", kind: "text", needs: "location" },
  "weather.tempNorm": { label: "Temperature", about: "Outdoor temperature, from -20 C at 0 to 45 C at 1.", kind: "number", range: UNIT, needs: "location" },
  "weather.conditionSeverity": { label: "Weather severity", about: "How severe the weather is, from clear at 0.", kind: "number", range: UNIT, needs: "location" },
  "time.season": { label: "Season", about: "Phase of the year: 0 winter solstice, 0.25 spring equinox, 0.5 summer solstice, 0.75 autumn equinox.", kind: "number", range: UNIT },
  "time.sunriseOffset": { label: "Since sunrise", about: "Time from sunrise on the local day: 0 at sunrise, 0.5 six hours after, -0.5 six hours before.", kind: "number", range: [-1, 1], needs: "location" },
};

export const LIVE_SIGNALS: readonly LiveSignalEntry[] = [
  ...Object.entries(HARDWARE).map(([id, entry]) => ({ id, ...entry })),
  ...Object.entries(WORLD).map(([id, entry]) => ({ id, ...entry })),
];

/**
 * Voice commands reach a rule as `voice.<command>` (`@artex/runtime-web`,
 * `voiceCommands.ts`). They are ARTEX's own, need the microphone, and are not
 * listed one by one here.
 */
export const VOICE_SIGNAL_PREFIX = "voice.";

/** The catalogue entry for a signal name, or null for one ARTEX does not define. */
export const findLiveSignal = (id: string): LiveSignalEntry | null =>
  LIVE_SIGNALS.find((entry) => entry.id === id) ?? null;
