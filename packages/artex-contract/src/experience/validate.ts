/**
 * The one Experience Specification validator, used by the composer before a
 * draft is saved, by the runtime before a spec renders, and by any external
 * tool (MCP, SDK) before it hands a spec back. Never throws.
 *
 * Strict by design: an unknown key at any depth is an error, so a spec cannot
 * carry anything the runtime does not understand (code, URLs, markup).
 */

import {
  EXPERIENCE_AMBIENT_KEYS,
  EXPERIENCE_ATMOSPHERES,
  EXPERIENCE_CREATION_MODES,
  EXPERIENCE_ENGAGEMENT_ACTIONS,
  EXPERIENCE_INPUT_KINDS,
  EXPERIENCE_PATTERN_IDS,
  EXPERIENCE_RELATIONSHIP_KINDS,
  EXPERIENCE_RULE_PATHS,
  EXPERIENCE_SPEC_VERSION,
  EXPERIENCE_TYPOGRAPHY,
  type ExperienceSpec,
} from "./types";

export interface ExperienceSpecIssue {
  path: string;
  message: string;
}

export type ExperienceSpecValidation =
  | { valid: true; spec: ExperienceSpec; errors: [] }
  | { valid: false; spec: null; errors: ExperienceSpecIssue[] };

export const EXPERIENCE_LIMITS = {
  titleMax: 120,
  textMax: 600,
  intentMax: 2000,
  sourcesMax: 1,
  workSlugsMax: 60,
  selectionLimitMax: 60,
  rulesMax: 12,
  narrativesMax: 60,
  dwellMinMs: 2000,
  dwellMaxMs: 120000,
  idMax: 128,
  statementMax: 400,
  signedByMax: 80,
  /** Issues reported for one spec; the rest are left out. */
  issuesMax: 100,
  /** An issue's path is cut after this many characters. */
  issuePathMax: 120,
} as const;

/** Public ids and slugs: letters, digits, dash, underscore, dot. No slashes, no scheme. */
const SLUG_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
/** Anything that looks like markup or a scheme does not belong in plain text. */
// One run of spaces on each side of the slash, never two that can share one: a long run of spaces after "<" is read once.
const MARKUP_RE = /<\s*(?:\/\s*)?[a-z!]|javascript:|data:text\/html/i;

/** A colour is six hex digits: no names, no functions, nothing a stylesheet could read as more. */
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
/** A web address in the maker's words is not a link anyone can press: it is refused, as the field says. */
const LINK_RE = /\b[a-z][a-z0-9+.-]{1,15}:\/\/|\bmailto:|(?:^|\s)\/\/[a-z0-9]|\bwww\.|\b[a-z0-9-]{1,63}\.[a-z]{2,24}\/\S/i;
/** An address in the maker's words would be public on every page that plays the experience. */
const ADDRESS_RE = /[^\s@]+@[^\s@]+\.[^\s@]+/;

type Obj = Record<string, unknown>;

class Checker {
  errors: ExperienceSpecIssue[] = [];

  fail(path: string, message: string) {
    // Every unknown key is an issue, so a hostile spec could fill the response.
    if (this.errors.length >= EXPERIENCE_LIMITS.issuesMax) return;
    // Nor by its length: an unknown key is part of its path.
    const max = EXPERIENCE_LIMITS.issuePathMax;
    this.errors.push({ path: path.length > max ? `${path.slice(0, max)}…` : path, message });
  }

  obj(value: unknown, path: string, keys: readonly string[], optional: readonly string[] = []): Obj | null {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      this.fail(path, "must be an object");
      return null;
    }
    const o = value as Obj;
    for (const key of Object.keys(o)) {
      if (!keys.includes(key) && !optional.includes(key)) this.fail(path ? `${path}.${key}` : key, "is not a field of the spec");
    }
    for (const key of keys) {
      if (!(key in o)) this.fail(path ? `${path}.${key}` : key, "is required");
    }
    return o;
  }

  oneOf<T extends string>(value: unknown, path: string, allowed: readonly T[]): value is T {
    if (typeof value !== "string" || !allowed.includes(value as T)) {
      this.fail(path, `must be one of: ${allowed.join(", ")}`);
      return false;
    }
    return true;
  }

  int(value: unknown, path: string, min: number, max: number): void {
    if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
      this.fail(path, `must be a whole number from ${min} to ${max}`);
    }
  }

  num(value: unknown, path: string, min: number, max: number): void {
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
      this.fail(path, `must be a number from ${min} to ${max}`);
    }
  }

  bool(value: unknown, path: string): void {
    if (typeof value !== "boolean") this.fail(path, "must be true or false");
  }

  literal(value: unknown, path: string, expected: unknown): void {
    if (value !== expected) this.fail(path, `must be ${JSON.stringify(expected)}`);
  }

  text(value: unknown, path: string, max: number, required = false): void {
    if (typeof value !== "string") {
      this.fail(path, "must be text");
      return;
    }
    if (required && value.trim() === "") this.fail(path, "must not be empty");
    if (value.length > max) {
      // Stop here: no pattern is run over text of any length, which could
      // hold the server's one thread. The spec is refused either way.
      this.fail(path, `must be at most ${max} characters`);
      return;
    }
    if (MARKUP_RE.test(value)) this.fail(path, "must be plain text, without markup or links");
  }

  color(value: unknown, path: string): void {
    // Absent is already reported as required.
    if (value === null || value === undefined) return;
    if (typeof value !== "string" || !HEX_COLOR_RE.test(value)) this.fail(path, "must be a colour as #rrggbb, or null");
  }

  /** The maker's own words: plain text that carries no address. */
  words(value: unknown, path: string, max: number): void {
    this.text(value, path, max);
    // Only text within its length is searched: it is refused already when
    // longer, and the address pattern is slow on a very long run of text.
    if (typeof value !== "string" || value.length > max) return;
    if (LINK_RE.test(value)) this.fail(path, "must not carry a link");
    if (ADDRESS_RE.test(value)) this.fail(path, "must not carry an email address");
  }

  slug(value: unknown, path: string): void {
    if (typeof value !== "string" || value.length > EXPERIENCE_LIMITS.idMax || !SLUG_RE.test(value)) {
      this.fail(path, "must be an ARTEX slug or id");
    }
  }

  arr(value: unknown, path: string, max: number): unknown[] | null {
    if (!Array.isArray(value)) {
      this.fail(path, "must be a list");
      return null;
    }
    if (value.length > max) {
      // Its entries are not checked: a body can carry a million of them.
      this.fail(path, `must have at most ${max} entries`);
      return null;
    }
    return value as unknown[];
  }

  uniqueStrings(value: unknown, path: string, allowed: readonly string[]): void {
    const list = this.arr(value, path, allowed.length);
    if (!list) return;
    const seen = new Set<unknown>();
    list.forEach((v, i) => {
      this.oneOf(v, `${path}[${i}]`, allowed);
      if (seen.has(v)) this.fail(`${path}[${i}]`, "is listed twice");
      seen.add(v);
    });
  }
}

const TOP_KEYS = [
  "specVersion",
  "title",
  "description",
  "intent",
  "createdWith",
  "pattern",
  "sources",
  "selection",
  "style",
  "artwork",
  "navigation",
  "sound",
  "relationships",
  "composition",
  "rules",
  "narratives",
  "engagement",
  "accessibility",
  "publishing",
] as const;

export function validateExperienceSpec(input: unknown): ExperienceSpecValidation {
  const c = new Checker();
  const s = c.obj(input, "", TOP_KEYS, ["opening", "senses"]);
  if (!s) return { valid: false, spec: null, errors: c.errors };
  const L = EXPERIENCE_LIMITS;

  c.literal(s.specVersion, "specVersion", EXPERIENCE_SPEC_VERSION);
  c.text(s.title, "title", L.titleMax, true);
  c.text(s.description, "description", L.textMax);
  c.text(s.intent, "intent", L.intentMax);
  c.oneOf(s.createdWith, "createdWith", EXPERIENCE_CREATION_MODES);
  c.oneOf(s.pattern, "pattern", EXPERIENCE_PATTERN_IDS);

  // sources
  const sources = c.arr(s.sources, "sources", L.sourcesMax);
  if (sources && sources.length === 0) c.fail("sources", "must name the collection the experience is made from");
  sources?.forEach((raw, i) => {
    const p = `sources[${i}]`;
    const kind = raw && typeof raw === "object" ? (raw as Obj).kind : undefined;
    if (kind === "collection") {
      const o = c.obj(raw, p, ["kind", "slug"]);
      if (o) c.slug(o.slug, `${p}.slug`);
    } else if (kind === "org-collection") {
      const o = c.obj(raw, p, ["kind", "orgSlug", "slug"]);
      if (o) {
        c.slug(o.orgSlug, `${p}.orgSlug`);
        c.slug(o.slug, `${p}.slug`);
      }
    } else if (kind === "artist-event") {
      const o = c.obj(raw, p, ["kind", "artistSlug", "slug"]);
      if (o) {
        c.slug(o.artistSlug, `${p}.artistSlug`);
        c.slug(o.slug, `${p}.slug`);
      }
    } else {
      c.fail(`${p}.kind`, "must be one of: collection, org-collection, artist-event");
    }
  });

  // selection
  const sel = c.obj(s.selection, "selection", ["mode", "workSlugs", "limit", "order"]);
  if (sel) {
    c.oneOf(sel.mode, "selection.mode", ["live", "fixed"] as const);
    const slugs = c.arr(sel.workSlugs, "selection.workSlugs", L.workSlugsMax);
    const named = new Set<unknown>();
    slugs?.forEach((v, j) => {
      c.slug(v, `selection.workSlugs[${j}]`);
      // A work is shown once: a repeat would put one work in two places.
      if (named.has(v)) c.fail(`selection.workSlugs[${j}]`, "names a work already in the selection");
      named.add(v);
    });
    if (sel.mode === "fixed" && slugs && slugs.length === 0) {
      c.fail("selection.workSlugs", "a fixed selection must name its works");
    }
    c.int(sel.limit, "selection.limit", 1, L.selectionLimitMax);
    c.oneOf(sel.order, "selection.order", ["source", "seeded"] as const);
  }

  // style
  const style = c.obj(s.style, "style", ["atmosphere", "palette", "typography", "motion", "density"], ["signature"]);
  if (style) {
    if ("signature" in style) {
      const sig = c.obj(style.signature, "style.signature", ["ground", "accent"]);
      if (sig) {
        c.color(sig.ground, "style.signature.ground");
        c.color(sig.accent, "style.signature.accent");
      }
    }
    c.oneOf(style.atmosphere, "style.atmosphere", EXPERIENCE_ATMOSPHERES);
    c.oneOf(style.palette, "style.palette", ["artwork", "neutral"] as const);
    c.oneOf(style.typography, "style.typography", EXPERIENCE_TYPOGRAPHY);
    c.int(style.motion, "style.motion", 0, 100);
    c.int(style.density, "style.density", 0, 100);
  }

  if ("senses" in s) {
    const senses = c.obj(s.senses, "senses", ["hand", "sound", "swipe", "clap"]);
    if (senses) for (const key of ["hand", "sound", "swipe", "clap"]) c.bool(senses[key], `senses.${key}`);
  }
  if ("opening" in s) {
    const opening = c.obj(s.opening, "opening", ["statement", "signedBy"]);
    if (opening) {
      c.words(opening.statement, "opening.statement", L.statementMax);
      c.words(opening.signedBy, "opening.signedBy", L.signedByMax);
    }
  }

  const art = c.obj(s.artwork, "artwork", ["fit", "preserveColor"]);
  if (art) {
    c.oneOf(art.fit, "artwork.fit", ["contain", "cover"] as const);
    c.bool(art.preserveColor, "artwork.preserveColor");
  }

  const nav = c.obj(s.navigation, "navigation", ["mode", "transition", "dwellMs"]);
  if (nav) {
    c.oneOf(nav.mode, "navigation.mode", ["free", "guided", "autoplay"] as const);
    c.oneOf(nav.transition, "navigation.transition", ["fade", "drift", "cut"] as const);
    c.int(nav.dwellMs, "navigation.dwellMs", L.dwellMinMs, L.dwellMaxMs);
  }

  const sound = c.obj(s.sound, "sound", ["mode", "source", "volume"]);
  if (sound) {
    c.oneOf(sound.mode, "sound.mode", ["off", "opt-in"] as const);
    c.int(sound.volume, "sound.volume", 0, 100);
    if (sound.source !== null) {
      const kind = sound.source && typeof sound.source === "object" ? (sound.source as Obj).kind : undefined;
      if (kind === "ambient") {
        const o = c.obj(sound.source, "sound.source", ["kind", "key"]);
        if (o) c.oneOf(o.key, "sound.source.key", EXPERIENCE_AMBIENT_KEYS);
      } else {
        c.fail("sound.source", "must be null or an ambient key (drone, air or pulse)");
      }
    }
  }

  const rel = c.obj(s.relationships, "relationships", ["kinds", "crossArtist"]);
  if (rel) {
    c.uniqueStrings(rel.kinds, "relationships.kinds", EXPERIENCE_RELATIONSHIP_KINDS);
    c.bool(rel.crossArtist, "relationships.crossArtist");
  }

  const comp = c.obj(s.composition, "composition", ["kind", "seed", "silence"]);
  if (comp) {
    c.oneOf(comp.kind, "composition.kind", ["generative-editorial", "sequence", "cluster"] as const);
    c.int(comp.seed, "composition.seed", 0, 2 ** 31 - 1);
    c.int(comp.silence, "composition.silence", 0, 100);
  }

  // rules
  const rules = c.arr(s.rules, "rules", L.rulesMax);
  const ruleIds = new Set<unknown>();
  rules?.forEach((raw, i) => {
    const p = `rules[${i}]`;
    const r = c.obj(raw, p, ["id", "label", "when", "then"]);
    if (!r) return;
    c.slug(r.id, `${p}.id`);
    if (ruleIds.has(r.id)) c.fail(`${p}.id`, "is used by another rule");
    ruleIds.add(r.id);
    c.text(r.label, `${p}.label`, 80, true);
    const whenKeys = r.when && typeof r.when === "object" && "to" in (r.when as Obj)
      ? ["input", "op", "value", "to"]
      : ["input", "op", "value"];
    const when = c.obj(r.when, `${p}.when`, whenKeys);
    if (when) {
      c.oneOf(when.input, `${p}.when.input`, EXPERIENCE_INPUT_KINDS);
      c.oneOf(when.op, `${p}.when.op`, ["lt", "gt", "between"] as const);
      c.num(when.value, `${p}.when.value`, 0, 100000);
      if (when.op === "between") c.num(when.to, `${p}.when.to`, 0, 100000);
      else if ("to" in when) c.fail(`${p}.when.to`, "is only used with between");
    }
    const then = c.obj(r.then, `${p}.then`, ["set", "value"]);
    if (then && c.oneOf(then.set, `${p}.then.set`, EXPERIENCE_RULE_PATHS)) {
      const vp = `${p}.then.value`;
      if (then.set === "style.motion" || then.set === "style.density") c.int(then.value, vp, 0, 100);
      else if (then.set === "style.atmosphere") c.oneOf(then.value, vp, EXPERIENCE_ATMOSPHERES);
      else c.oneOf(then.value, vp, ["free", "guided", "autoplay"] as const);
    }
  });

  const narratives = c.arr(s.narratives, "narratives", L.narrativesMax);
  narratives?.forEach((raw, i) => {
    const p = `narratives[${i}]`;
    const n = c.obj(raw, p, ["workSlug", "text", "approvedByArtist"]);
    if (!n) return;
    c.slug(n.workSlug, `${p}.workSlug`);
    c.text(n.text, `${p}.text`, L.textMax, true);
    c.bool(n.approvedByArtist, `${p}.approvedByArtist`);
  });

  c.uniqueStrings(s.engagement, "engagement", EXPERIENCE_ENGAGEMENT_ACTIONS);

  const acc = c.obj(s.accessibility, "accessibility", ["respectReducedMotion", "conventionalView"]);
  if (acc) {
    c.literal(acc.respectReducedMotion, "accessibility.respectReducedMotion", true);
    c.literal(acc.conventionalView, "accessibility.conventionalView", true);
  }

  const pub = c.obj(s.publishing, "publishing", ["status", "revision"]);
  if (pub) {
    c.oneOf(pub.status, "publishing.status", ["draft", "published"] as const);
    c.int(pub.revision, "publishing.revision", 0, 1_000_000);
  }

  if (c.errors.length > 0) return { valid: false, spec: null, errors: c.errors };
  return { valid: true, spec: input as ExperienceSpec, errors: [] };
}

/** Parse JSON text (from an external tool, a file, a paste) and validate it. */
export function parseExperienceSpec(text: string): ExperienceSpecValidation {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { valid: false, spec: null, errors: [{ path: "", message: "is not valid JSON" }] };
  }
  return validateExperienceSpec(parsed);
}

/** Portable export: stable key order, two-space indent. */
export function serializeExperienceSpec(spec: ExperienceSpec): string {
  return `${JSON.stringify(spec, null, 2)}\n`;
}
