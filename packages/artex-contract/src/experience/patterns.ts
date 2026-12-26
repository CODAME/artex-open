/**
 * Experience patterns (the "Choose" level) and the specs they start from.
 *
 * A pattern is a starting point, not a limit: it fills every field of a spec,
 * and every field stays editable in Compose, Imagine and Create. Patterns
 * carry no content; content is always the creator's own choice of source.
 */

import {
  EXPERIENCE_SPEC_VERSION,
  type ExperienceContentSource,
  type ExperiencePatternId,
  type ExperienceSpec,
} from "./types";

export interface ExperiencePattern {
  id: ExperiencePatternId;
  name: string;
  /** One sentence for the composer's pattern card. */
  summary: string;
  /** What the pattern is best for, for the composer and for external AI tools. */
  bestFor: string;
  /** Fields the pattern sets over the base spec. */
  defaults: Omit<ExperienceSpec, "sources" | "title" | "intent" | "createdWith" | "publishing" | "selection" | "specVersion"> & {
    selection: Omit<ExperienceSpec["selection"], "workSlugs">;
  };
}

const BASE_ACCESS = { respectReducedMotion: true, conventionalView: true } as const;

export const EXPERIENCE_PATTERNS: readonly ExperiencePattern[] = [
  {
    id: "story",
    name: "Story",
    summary: "An editorial journey through a body of work, with room for words and silence.",
    bestFor: "An artist's collection or a series, read at the visitor's own pace.",
    defaults: {
      pattern: "story",
      description: "",
      selection: { mode: "live", limit: 24, order: "source" },
      style: { atmosphere: "atmospheric", palette: "artwork", typography: "editorial", motion: 35, density: 45 },
      artwork: { fit: "contain", preserveColor: true },
      navigation: { mode: "free", transition: "drift", dwellMs: 9000 },
      sound: { mode: "opt-in", source: { kind: "ambient", key: "air" }, volume: 40 },
      relationships: { kinds: ["visual", "emotional"], crossArtist: false },
      composition: { kind: "generative-editorial", seed: 1, silence: 20 },
      rules: [],
      narratives: [],
      engagement: ["view-work", "artist-profile", "share"],
      accessibility: BASE_ACCESS,
    },
  },
  {
    id: "constellation",
    name: "Constellation",
    summary: "A spatial field where works gather by what they share: colour, feeling, words, makers.",
    bestFor: "A collection or exhibition explored by relationship rather than in order.",
    defaults: {
      pattern: "constellation",
      description: "",
      selection: { mode: "live", limit: 40, order: "source" },
      style: { atmosphere: "nocturnal", palette: "neutral", typography: "grotesk", motion: 30, density: 70 },
      artwork: { fit: "contain", preserveColor: true },
      navigation: { mode: "free", transition: "fade", dwellMs: 8000 },
      sound: { mode: "off", source: null, volume: 30 },
      relationships: { kinds: ["visual", "semantic", "artist", "collection"], crossArtist: true },
      composition: { kind: "cluster", seed: 7, silence: 0 },
      rules: [],
      narratives: [],
      engagement: ["view-work", "artist-profile", "share"],
      accessibility: BASE_ACCESS,
    },
  },
  {
    id: "immersion",
    name: "Immersion",
    summary: "A cinematic, full-screen sequence for a browser or a room, one work at a time.",
    bestFor: "A screening, a lobby screen, a Display in a venue.",
    defaults: {
      pattern: "immersion",
      description: "",
      selection: { mode: "live", limit: 20, order: "seeded" },
      style: { atmosphere: "luminous", palette: "artwork", typography: "grotesk", motion: 55, density: 10 },
      artwork: { fit: "contain", preserveColor: true },
      navigation: { mode: "autoplay", transition: "fade", dwellMs: 12000 },
      sound: { mode: "opt-in", source: { kind: "ambient", key: "drone" }, volume: 50 },
      relationships: { kinds: ["visual"], crossArtist: false },
      composition: { kind: "sequence", seed: 3, silence: 10 },
      rules: [
        {
          id: "calm-at-night",
          label: "Calmer after 10pm",
          when: { input: "time-of-day", op: "gt", value: 22 },
          then: { set: "style.motion", value: 25 },
        },
      ],
      narratives: [],
      engagement: ["view-work", "artist-profile"],
      accessibility: BASE_ACCESS,
    },
  },
  {
    id: "index",
    name: "Index",
    summary: "A plain, numbered list of the works in large type; each title brings its work into view.",
    bestFor: "A body of work that speaks for itself: titles, makers and years, with nothing between the visitor and the work.",
    defaults: {
      pattern: "index",
      description: "",
      selection: { mode: "live", limit: 40, order: "source" },
      style: { atmosphere: "minimal", palette: "neutral", typography: "grotesk", motion: 25, density: 40 },
      artwork: { fit: "contain", preserveColor: true },
      navigation: { mode: "free", transition: "fade", dwellMs: 8000 },
      sound: { mode: "off", source: null, volume: 40 },
      relationships: { kinds: [], crossArtist: false },
      composition: { kind: "sequence", seed: 1, silence: 0 },
      rules: [],
      narratives: [],
      engagement: ["view-work", "artist-profile", "share"],
      accessibility: BASE_ACCESS,
    },
  },
  {
    id: "wall",
    name: "Wall",
    summary: "The works hung together on one long wall, explored by dragging or scrolling across it.",
    bestFor: "A collection seen at a glance and wandered through, with many works side by side.",
    defaults: {
      pattern: "wall",
      description: "",
      selection: { mode: "live", limit: 48, order: "source" },
      style: { atmosphere: "luminous", palette: "neutral", typography: "grotesk", motion: 30, density: 50 },
      artwork: { fit: "contain", preserveColor: true },
      navigation: { mode: "free", transition: "fade", dwellMs: 8000 },
      sound: { mode: "off", source: null, volume: 40 },
      relationships: { kinds: [], crossArtist: false },
      composition: { kind: "cluster", seed: 5, silence: 0 },
      rules: [],
      narratives: [],
      engagement: ["view-work", "artist-profile", "share"],
      accessibility: BASE_ACCESS,
    },
  },
  {
    id: "ribbon",
    name: "Ribbon",
    summary: "Every work on one long ribbon winding through space, pulled along by hand.",
    bestFor: "A series or a season of works that belong together, played with rather than paged through.",
    defaults: {
      pattern: "ribbon",
      description: "",
      selection: { mode: "live", limit: 24, order: "source" },
      style: { atmosphere: "luminous", palette: "neutral", typography: "grotesk", motion: 55, density: 30 },
      artwork: { fit: "contain", preserveColor: true },
      navigation: { mode: "free", transition: "fade", dwellMs: 8000 },
      sound: { mode: "off", source: null, volume: 40 },
      relationships: { kinds: [], crossArtist: false },
      composition: { kind: "sequence", seed: 11, silence: 0 },
      rules: [],
      narratives: [],
      engagement: ["view-work", "artist-profile", "share"],
      accessibility: BASE_ACCESS,
    },
  },
  {
    id: "relief",
    name: "Relief",
    summary: "A dark room where the visitor's hand is the light and each work stands out like carved stone.",
    bestFor: "Works with texture and strong shapes, seen slowly and one at a time.",
    defaults: {
      pattern: "relief",
      description: "",
      selection: { mode: "live", limit: 20, order: "source" },
      style: { atmosphere: "nocturnal", palette: "neutral", typography: "serif", motion: 45, density: 10 },
      artwork: { fit: "contain", preserveColor: true },
      navigation: { mode: "free", transition: "fade", dwellMs: 12000 },
      sound: { mode: "opt-in", source: { kind: "ambient", key: "drone" }, volume: 40 },
      relationships: { kinds: [], crossArtist: false },
      composition: { kind: "sequence", seed: 13, silence: 0 },
      rules: [],
      narratives: [],
      engagement: ["view-work", "artist-profile", "share"],
      accessibility: BASE_ACCESS,
    },
  },
];

export function getExperiencePattern(id: ExperiencePatternId): ExperiencePattern {
  const found = EXPERIENCE_PATTERNS.find((p) => p.id === id);
  if (!found) throw new Error(`Unknown experience pattern: ${id}`);
  return found;
}

/** A new draft from a pattern and the creator's chosen sources. */
export function createExperienceSpec(
  patternId: ExperiencePatternId,
  sources: ExperienceContentSource[],
  title = "Untitled experience",
): ExperienceSpec {
  const { defaults } = getExperiencePattern(patternId);
  return structuredCloneSpec({
    specVersion: EXPERIENCE_SPEC_VERSION,
    title,
    intent: "",
    createdWith: "choose",
    sources,
    publishing: { status: "draft", revision: 0 },
    ...defaults,
    selection: { ...defaults.selection, workSlugs: [] },
  });
}

/**
 * `to` with the maker's own voice from `from`: their colours, their opening
 * words and what they let visitors turn on. They are the maker's, not a pattern's or a preset's, so they follow
 * the experience through either.
 */
export function carryExperienceVoice(from: ExperienceSpec, to: ExperienceSpec): ExperienceSpec {
  const { opening: _opening, senses: _senses, ...rest } = to;
  const { signature: _signature, ...style } = to.style;
  return {
    ...rest,
    style: from.style.signature ? { ...style, signature: { ...from.style.signature } } : style,
    ...(from.opening ? { opening: { ...from.opening } } : {}),
    ...(from.senses ? { senses: { ...from.senses } } : {}),
  };
}

/**
 * Switch pattern without losing work: content, words, rules, sound choice and
 * title survive; the look, navigation and composition take the new pattern's
 * defaults.
 */
export function switchExperiencePattern(spec: ExperienceSpec, patternId: ExperiencePatternId): ExperienceSpec {
  if (spec.pattern === patternId) return spec;
  const { defaults } = getExperiencePattern(patternId);
  return structuredCloneSpec({
    ...spec,
    pattern: patternId,
    // The maker's own colours are theirs, not the pattern's: they stay.
    style: spec.style.signature ? { ...defaults.style, signature: spec.style.signature } : defaults.style,
    navigation: defaults.navigation,
    composition: { ...defaults.composition, seed: spec.composition.seed },
    relationships: defaults.relationships,
    selection: { ...spec.selection, limit: defaults.selection.limit },
  });
}

function structuredCloneSpec(spec: ExperienceSpec): ExperienceSpec {
  return JSON.parse(JSON.stringify(spec)) as ExperienceSpec;
}

// ─── Lab presets ──────────────────────────────────────────────────────────────

/**
 * The three ARTEX Lab experiments. Each is a pattern plus a configuration: no
 * Lab experiment has a renderer of its own. Content is supplied by whoever
 * opens the preset, never baked in.
 */
export interface ExperienceLabPreset {
  id: "between-worlds" | "constellation" | "immersion";
  name: string;
  prompt: string;
  build: (sources: ExperienceContentSource[]) => ExperienceSpec;
}

export const EXPERIENCE_LAB_PRESETS: readonly ExperienceLabPreset[] = [
  {
    id: "between-worlds",
    name: "Between Worlds",
    prompt:
      "Create an intimate, dreamlike journey through the artist's practice, connecting works through visual and emotional relationships.",
    build: (sources) => {
      const spec = createExperienceSpec("story", sources, "Between Worlds");
      spec.intent = EXPERIENCE_LAB_PRESETS[0].prompt;
      spec.style = { atmosphere: "atmospheric", palette: "artwork", typography: "editorial", motion: 35, density: 45 };
      spec.navigation = { mode: "free", transition: "drift", dwellMs: 9000 };
      spec.sound = { mode: "opt-in", source: { kind: "ambient", key: "air" }, volume: 40 };
      spec.relationships = { kinds: ["visual", "emotional"], crossArtist: false };
      spec.composition = { kind: "generative-editorial", seed: 11, silence: 25 };
      return spec;
    },
  },
  {
    id: "constellation",
    name: "Constellation",
    prompt:
      "An interactive spatial field connecting works through visual, semantic and conceptual relationships, across artists where they are public.",
    build: (sources) => {
      const spec = createExperienceSpec("constellation", sources, "Constellation");
      spec.intent = EXPERIENCE_LAB_PRESETS[1].prompt;
      return spec;
    },
  },
  {
    id: "immersion",
    name: "Immersion",
    prompt: "A cinematic, full-screen audiovisual sequence for a browser or a room.",
    build: (sources) => {
      const spec = createExperienceSpec("immersion", sources, "Immersion");
      spec.intent = EXPERIENCE_LAB_PRESETS[2].prompt;
      return spec;
    },
  },
];
