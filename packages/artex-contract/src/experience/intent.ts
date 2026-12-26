/**
 * Imagine, level one: natural-language intent to a proposed spec change.
 *
 * A deterministic interpreter over a small creative vocabulary. It runs in the
 * browser, costs nothing, needs no account with any AI provider, and every
 * change it proposes names the words that caused it. It never applies
 * anything: the composer shows the diff and the creator approves or discards
 * it (the recipe-schema rule: generated changes persist only on approval).
 *
 * Richer generation comes from any external AI the creator already uses,
 * through the MCP tools or by pasting a spec: the output is validated by the
 * same validator either way. ARTEX does not pay for, or require, a model.
 */

import { diffExperienceSpecs, type ExperienceSpecChange } from "./diff";
import { switchExperiencePattern } from "./patterns";
import type { ExperienceSpec } from "./types";
import { validateExperienceSpec } from "./validate";

export interface ExperienceIntentProposal {
  proposed: ExperienceSpec;
  changes: ExperienceSpecChange[];
  /** One line per matched phrase: what was understood and what it changed. */
  reasons: string[];
  /** Phrases recognised but not acted on, said plainly instead of guessed. */
  unsupported: string[];
}

type Edit = (s: ExperienceSpec) => ExperienceSpec;

interface Lexeme {
  pattern: RegExp;
  reason: string;
  edit: Edit;
}

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const motion = (delta: number): Edit => (s) => ({ ...s, style: { ...s.style, motion: clamp(s.style.motion + delta) } });
const density = (delta: number): Edit => (s) => ({ ...s, style: { ...s.style, density: clamp(s.style.density + delta) } });
const silence = (delta: number): Edit => (s) => ({
  ...s,
  composition: { ...s.composition, silence: clamp(s.composition.silence + delta) },
});

/** One pattern per proposal: the one the intent names first wins. */
const PATTERN_LEXICON: Lexeme[] = [
  { pattern: /\b(story|journey|narrative|walk ?through)\b/i, reason: "a journey: the Story pattern", edit: (s) => switchExperiencePattern(s, "story") },
  { pattern: /\b(constellation|map|network|connect(ed|ing|ions)?|spatial)\b/i, reason: "connections in space: the Constellation pattern", edit: (s) => switchExperiencePattern(s, "constellation") },
  { pattern: /\b(index|list of (the )?works|plain list|catalogue|table of contents)\b/i, reason: "a plain numbered list: the Index pattern", edit: (s) => switchExperiencePattern(s, "index") },
  // Phrases that mean the pattern. Never the bare word "wall" or "canvas": "a screen on the wall" and "oil on canvas" are not it.
  { pattern: /\b(wall of (the )?works|gallery wall|salon|hung together|side by side|drag(gable)?)\b/i, reason: "works hung together: the Wall pattern", edit: (s) => switchExperiencePattern(s, "wall") },
  // Never the bare word "ribbon" or "relief": both are also things a work can be made of or show.
  { pattern: /\b((on|like|as) (a|one)( long)? ribbon|ribbon of (the )?works|winding ribbon)\b/i, reason: "works on one winding ribbon: the Ribbon pattern", edit: (s) => switchExperiencePattern(s, "ribbon") },
  { pattern: /\b(carved|in relief|torch ?light|lit by (the |a |your |their )?(visitor'?s? )?(hand|torch))\b/i, reason: "works lit by the visitor's hand: the Relief pattern", edit: (s) => switchExperiencePattern(s, "relief") },
  { pattern: /\b(cinematic|full[- ]?screen|immersive|screening|lobby|(for|in) a room)\b/i, reason: "cinematic and full-screen: the Immersion pattern", edit: (s) => switchExperiencePattern(s, "immersion") },
];

const LEXICON: Lexeme[] = [
  // Motion
  { pattern: /\b(calm(er)?|slow(er)?|still(er)?|quiet(er)?|gentle|meditative)\b/i, reason: "calmer: less motion", edit: motion(-20) },
  { pattern: /\b(energetic|lively|faster|dynamic|vibrant|restless)\b/i, reason: "more energy: more motion", edit: motion(20) },
  { pattern: /\b(no motion|static|motionless)\b/i, reason: "no motion", edit: (s) => ({ ...s, style: { ...s.style, motion: 0 } }) },
  // Density
  { pattern: /\b(sparse|minimal|fewer|spacious|breathing room|one at a time)\b/i, reason: "more space: lower density", edit: density(-25) },
  { pattern: /\b(dense|rich|abundant|crowded|more works)\b/i, reason: "fuller: higher density", edit: density(25) },
  // Atmosphere
  { pattern: /\b(dream(y|like)?|atmospheric|misty|hazy|ethereal)\b/i, reason: "dreamlike: atmospheric", edit: (s) => ({ ...s, style: { ...s.style, atmosphere: "atmospheric" } }) },
  { pattern: /\b(dark(er)?|night|nocturnal|moody)\b/i, reason: "darker: nocturnal", edit: (s) => ({ ...s, style: { ...s.style, atmosphere: "nocturnal" } }) },
  { pattern: /\b(bright|luminous|light[- ]filled|airy)\b/i, reason: "brighter: luminous", edit: (s) => ({ ...s, style: { ...s.style, atmosphere: "luminous" } }) },
  { pattern: /\b(clean|white cube|plain|neutral)\b/i, reason: "plainer: minimal, neutral colours", edit: (s) => ({ ...s, style: { ...s.style, atmosphere: "minimal", palette: "neutral" } }) },
  { pattern: /\b(colou?rs? (of|from) the (work|art)|derived from)\b/i, reason: "colours from the artwork", edit: (s) => ({ ...s, style: { ...s.style, palette: "artwork" } }) },
  // Typography
  { pattern: /\b(serif|book(ish)?|classic(al)?|literary)\b/i, reason: "a book face: serif", edit: (s) => ({ ...s, style: { ...s.style, typography: "serif" } }) },
  { pattern: /\b(poster|bold(er)?|loud(er)?|capitals|headline)\b/i, reason: "large titles in capitals: poster", edit: (s) => ({ ...s, style: { ...s.style, typography: "poster" } }) },
  // Navigation
  { pattern: /\b(free(ly)?|explore|wander|nonlinear|non-linear)\b/i, reason: "free exploration", edit: (s) => ({ ...s, navigation: { ...s.navigation, mode: "free" } }) },
  { pattern: /\b(guided|step by step|in order)\b/i, reason: "a guided order", edit: (s) => ({ ...s, navigation: { ...s.navigation, mode: "guided" } }) },
  { pattern: /\b(autoplay|plays? (by )?itself|loop(s|ing)?|unattended)\b/i, reason: "plays by itself", edit: (s) => ({ ...s, navigation: { ...s.navigation, mode: "autoplay" } }) },
  // Sound
  { pattern: /\b(sound|audio|ambient|soundscape|music)\b/i, reason: "optional sound, off until the visitor turns it on", edit: (s) => ({ ...s, sound: { ...s.sound, mode: "opt-in", source: s.sound.source ?? { kind: "ambient", key: "air" } } }) },
  // Silence wins over a mention of sound: "no sound" names both.
  { pattern: /\b(silent|no sound|without sound|mute)\b/i, reason: "no sound", edit: (s) => ({ ...s, sound: { ...s.sound, mode: "off" } }) },
  // Relationships
  { pattern: /\b(emotion(al)?|feeling|mood)\b/i, reason: "emotional relationships", edit: addRelation("emotional") },
  { pattern: /\b(visual(ly)?|colou?r|form)\b/i, reason: "visual relationships", edit: addRelation("visual") },
  { pattern: /\b(theme|meaning|semantic|concept(ual)?|ideas?)\b/i, reason: "relationships by theme and words", edit: addRelation("semantic") },
  { pattern: /\b(across artists|other artists|between artists)\b/i, reason: "connections across artists, where public", edit: (s) => ({ ...s, relationships: { ...s.relationships, crossArtist: true } }) },
  // Silence and composition
  { pattern: /\b(silence|pauses?|moments? of (rest|silence)|breath(e|ing))\b/i, reason: "more moments of silence", edit: silence(15) },
  { pattern: /\b(intimate)\b/i, reason: "intimate: fewer works at once, more silence", edit: (s) => silence(10)(density(-10)(s)) },
  { pattern: /\b(surprise|vary|variation|shuffle|different each time)\b/i, reason: "a new arrangement (new seed)", edit: (s) => ({ ...s, composition: { ...s.composition, seed: (s.composition.seed * 1103515245 + 12345) % 2147483647 }, selection: { ...s.selection, order: "seeded" } }) },
];

/** Words recognised as asks the declarative spec cannot do, answered honestly. */
const UNSUPPORTED: Array<{ pattern: RegExp; reply: string }> = [
  { pattern: /\b(3d|vr|xr|webxr|virtual reality)\b/i, reply: "3D and XR are not in the experience spec yet; works show as themselves." },
  { pattern: /\b(generate|ai[- ]generated|new images?|restyle)\b/i, reply: "Experiences never generate or alter artworks; they arrange the works as the artist made them." },
  { pattern: /\b(code|script|javascript|shader)\b/i, reply: "Experiences run no custom code. A Studio work with its own code plays inside them as a work." },
];

function addRelation(kind: ExperienceSpec["relationships"]["kinds"][number]): Edit {
  return (s) =>
    s.relationships.kinds.includes(kind)
      ? s
      : { ...s, relationships: { ...s.relationships, kinds: [...s.relationships.kinds, kind] } };
}

export function proposeFromIntent(spec: ExperienceSpec, intent: string): ExperienceIntentProposal {
  const text = intent.slice(0, 2000);
  let next: ExperienceSpec = { ...spec, intent: text, createdWith: "imagine" };
  const reasons: string[] = [];
  const firstPattern = PATTERN_LEXICON.map((lex) => ({ lex, m: lex.pattern.exec(text) }))
    .filter((x): x is { lex: Lexeme; m: RegExpExecArray } => x.m !== null)
    .sort((a, b) => a.m.index - b.m.index)
    .at(0);
  if (firstPattern) {
    next = firstPattern.lex.edit(next);
    reasons.push(`"${firstPattern.m[0]}" → ${firstPattern.lex.reason}`);
  }
  for (const lex of LEXICON) {
    const m = lex.pattern.exec(text);
    if (!m) continue;
    next = lex.edit(next);
    reasons.push(`"${m[0]}" → ${lex.reason}`);
  }
  const unsupported = UNSUPPORTED.filter((u) => u.pattern.test(text)).map((u) => u.reply);
  // A proposal that would not validate is never offered.
  const check = validateExperienceSpec(next);
  if (!check.valid) {
    return { proposed: spec, changes: [], reasons: [], unsupported: [...unsupported, "That change would not make a valid experience."] };
  }
  return { proposed: next, changes: diffExperienceSpecs(spec, next), reasons, unsupported };
}
