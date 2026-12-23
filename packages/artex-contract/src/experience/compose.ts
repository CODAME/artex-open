/**
 * Pure composition: what a runtime shows, in what order, connected how.
 * Deterministic for a given spec, works and seed, so a published experience
 * looks the same on every screen and needs no inference to play.
 */

import { seededRandom } from "../recipe/random";
import type {
  ExperienceInputKind,
  ExperienceRelationshipKind,
  ExperienceSpec,
  ExperienceWork,
} from "./types";

// ─── Selection ────────────────────────────────────────────────────────────────

/**
 * Apply the spec's selection to the works its sources resolved to (already
 * permission-filtered by the public API). A fixed selection keeps its own
 * order and silently drops works that are no longer public.
 */
export function selectExperienceWorks(spec: ExperienceSpec, resolved: ExperienceWork[]): ExperienceWork[] {
  const unique = dedupeBySlug(resolved);
  let works: ExperienceWork[];
  if (spec.selection.mode === "fixed") {
    const bySlug = new Map(unique.map((w) => [w.slug, w]));
    // Deduped again for a spec that reached here unvalidated: a work plays once, at its first place.
    works = [...new Set(spec.selection.workSlugs)].map((s) => bySlug.get(s)).filter((w): w is ExperienceWork => Boolean(w));
  } else {
    works = spec.selection.order === "seeded" ? seededShuffle(unique, spec.composition.seed) : unique;
  }
  return works.slice(0, spec.selection.limit);
}

function dedupeBySlug(works: ExperienceWork[]): ExperienceWork[] {
  const seen = new Set<string>();
  const out: ExperienceWork[] = [];
  for (const w of works) {
    if (seen.has(w.slug)) continue;
    seen.add(w.slug);
    out.push(w);
  }
  return out;
}

export function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  const rand = seededRandom(seed);
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// ─── Moments (Story and Immersion) ────────────────────────────────────────────

export type ExperienceMoment =
  | { kind: "work"; work: ExperienceWork; narrative: string | null }
  | { kind: "silence" };

/**
 * The sequence a Story or Immersion walks: works, their approved narratives,
 * and moments of silence placed by the seed. Never two silences in a row, and
 * never a silence first or last.
 */
export function composeMoments(spec: ExperienceSpec, works: ExperienceWork[]): ExperienceMoment[] {
  const approved = new Map<string, string>();
  for (const n of spec.narratives) if (n.approvedByArtist) approved.set(n.workSlug, n.text);
  const rand = seededRandom(spec.composition.seed ^ 0x5f3759df);
  const chance = spec.composition.silence / 100;
  const moments: ExperienceMoment[] = [];
  works.forEach((work, i) => {
    moments.push({ kind: "work", work, narrative: approved.get(work.slug) ?? null });
    const last = i === works.length - 1;
    if (!last && chance > 0 && rand() < chance) moments.push({ kind: "silence" });
  });
  return moments;
}

// ─── Relationships (Constellation, and "connected works" everywhere) ──────────

export interface ExperienceEdge {
  from: string;
  to: string;
  kind: ExperienceRelationshipKind;
  /** 0..1 */
  strength: number;
}

/** A caller can supply a better visual measure (Art Finds Art's histograms) than palette distance. */
export type ExperienceVisualSimilarity = (a: ExperienceWork, b: ExperienceWork) => number | null;

const EMOTIONAL_TONE = (hex: string): { warmth: number; energy: number } | null => {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  const [r, g, b] = rgb;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const sat = max === 0 ? 0 : (max - min) / max;
  return { warmth: (r - b) / 255, energy: sat * (max / 255) };
};

/**
 * Edges between works for the requested relationship kinds. `crossArtist`
 * false keeps every edge inside one artist's works (except the explicit
 * `artist` kind, which only ever links an artist to themself).
 */
export function buildExperienceGraph(
  works: ExperienceWork[],
  kinds: ExperienceRelationshipKind[],
  options: { crossArtist: boolean; visualSimilarity?: ExperienceVisualSimilarity; maxEdgesPerWork?: number },
): ExperienceEdge[] {
  const maxPer = options.maxEdgesPerWork ?? 4;
  const candidates: ExperienceEdge[] = [];
  for (let i = 0; i < works.length; i += 1) {
    for (let j = i + 1; j < works.length; j += 1) {
      const a = works[i];
      const b = works[j];
      const sameArtist = shareArtist(a, b);
      if (!options.crossArtist && !sameArtist) continue;
      for (const kind of kinds) {
        const strength = relationStrength(kind, a, b, sameArtist, options.visualSimilarity);
        if (strength !== null && strength >= 0.35) candidates.push({ from: a.slug, to: b.slug, kind, strength });
      }
    }
  }
  // Keep each work's strongest edges so the field stays readable.
  candidates.sort((x, y) => y.strength - x.strength || x.from.localeCompare(y.from) || x.to.localeCompare(y.to));
  const count = new Map<string, number>();
  const kept: ExperienceEdge[] = [];
  const pairSeen = new Set<string>();
  for (const e of candidates) {
    const pair = `${e.from}|${e.to}`;
    if (pairSeen.has(pair)) continue;
    if ((count.get(e.from) ?? 0) >= maxPer || (count.get(e.to) ?? 0) >= maxPer) continue;
    pairSeen.add(pair);
    kept.push(e);
    count.set(e.from, (count.get(e.from) ?? 0) + 1);
    count.set(e.to, (count.get(e.to) ?? 0) + 1);
  }
  return kept;
}

function shareArtist(a: ExperienceWork, b: ExperienceWork): boolean {
  if (a.artistId && b.artistId) return a.artistId === b.artistId;
  return a.artistNames.some((n) => b.artistNames.includes(n));
}

function relationStrength(
  kind: ExperienceRelationshipKind,
  a: ExperienceWork,
  b: ExperienceWork,
  sameArtist: boolean,
  visual?: ExperienceVisualSimilarity,
): number | null {
  switch (kind) {
    case "artist":
      return sameArtist ? 0.6 : null;
    case "collection": {
      const shared = a.collectionSlugs.filter((s) => b.collectionSlugs.includes(s)).length;
      return shared > 0 ? Math.min(1, 0.5 + 0.2 * shared) : null;
    }
    case "semantic":
      return jaccard(a.keywords, b.keywords);
    case "visual": {
      const supplied = visual?.(a, b);
      if (supplied !== undefined && supplied !== null) return supplied;
      return paletteSimilarity(a.palette, b.palette);
    }
    case "emotional":
      return toneSimilarity(a.palette, b.palette);
    default:
      return null;
  }
}

export function jaccard(a: string[], b: string[]): number | null {
  if (a.length === 0 || b.length === 0) return null;
  const A = new Set(a.map((s) => s.toLowerCase()));
  const B = new Set(b.map((s) => s.toLowerCase()));
  let inter = 0;
  for (const x of A) if (B.has(x)) inter += 1;
  return inter / (A.size + B.size - inter);
}

function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Mean of each colour's nearest match, mapped to 0..1 (1 = identical). */
export function paletteSimilarity(a: string[], b: string[]): number | null {
  const A = a.map(hexToRgb).filter((x): x is [number, number, number] => x !== null);
  const B = b.map(hexToRgb).filter((x): x is [number, number, number] => x !== null);
  if (A.length === 0 || B.length === 0) return null;
  const maxDist = Math.sqrt(3 * 255 * 255);
  const nearest = (from: typeof A, to: typeof A) =>
    from.reduce((sum, c) => sum + Math.min(...to.map((d) => Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]))), 0) /
    from.length;
  const dist = (nearest(A, B) + nearest(B, A)) / 2;
  return 1 - dist / maxDist;
}

/** Warmth and energy of the palettes, compared. A coarse, explainable stand-in for mood. */
export function toneSimilarity(a: string[], b: string[]): number | null {
  const tone = (p: string[]) => {
    const tones = p.map(EMOTIONAL_TONE).filter((t): t is { warmth: number; energy: number } => t !== null);
    if (tones.length === 0) return null;
    return {
      warmth: tones.reduce((s, t) => s + t.warmth, 0) / tones.length,
      energy: tones.reduce((s, t) => s + t.energy, 0) / tones.length,
    };
  };
  const ta = tone(a);
  const tb = tone(b);
  if (!ta || !tb) return null;
  const d = Math.hypot((ta.warmth - tb.warmth) / 2, ta.energy - tb.energy);
  return Math.max(0, 1 - d / Math.SQRT2);
}

// ─── Spatial layout (Constellation) ───────────────────────────────────────────

export interface ExperienceNodePosition {
  slug: string;
  /** 0..1 across the field. */
  x: number;
  /** 0..1 down the field. */
  y: number;
}

/**
 * A small, seeded layout that fills the field: works start evenly spread on a
 * seeded sunflower spiral, connected works pull together, every pair keeps a
 * minimum distance so no work hides another, and a work with no relationship
 * keeps its place in the field instead of drifting to an edge. Fixed iteration
 * count, so it is cheap and identical everywhere.
 */
export function layoutConstellation(
  works: ExperienceWork[],
  edges: ExperienceEdge[],
  seed: number,
  iterations = 220,
  /** Field width over height, so a tall phone gets a tall sky. */
  aspect = 1,
  /**
   * The centre-to-centre distance every pair must keep on screen, as a
   * fraction of the square root of the field's area: a work's real size,
   * which only the screen knows. When given, a last pass after the fit pushes
   * apart any two works still closer than this, so none hides another however
   * tightly they are connected.
   */
  spacing?: number,
): ExperienceNodePosition[] {
  const n = works.length;
  // Work in a field of area 1 with the screen's proportions, so distances are real.
  const shape = Math.min(4, Math.max(0.25, Number.isFinite(aspect) && aspect > 0 ? aspect : 1));
  const W = Math.sqrt(shape);
  const H = 1 / W;
  if (n === 0) return [];
  if (n === 1) return [{ slug: works[0].slug, x: 0.5, y: 0.5 }];
  const rand = seededRandom(seed);
  const turn = rand() * Math.PI * 2;
  const golden = Math.PI * (3 - Math.sqrt(5));
  // Shuffle the order on the spiral by the seed, so a new seed is a new sky.
  const order = works.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const nodes = works.map((w) => ({ slug: w.slug, x: W / 2, y: H / 2, hx: W / 2, hy: H / 2 }));
  order.forEach((wi, k) => {
    const r = 0.46 * Math.sqrt((k + 0.5) / n);
    const a = turn + k * golden;
    const node = nodes[wi];
    node.x = node.hx = W / 2 + r * W * Math.cos(a);
    node.y = node.hy = H / 2 + r * H * Math.sin(a);
  });
  const index = new Map(nodes.map((node, i) => [node.slug, i]));
  const linked = new Set<number>();
  for (const e of edges) {
    const ia = index.get(e.from);
    const ib = index.get(e.to);
    if (ia !== undefined && ib !== undefined) {
      linked.add(ia);
      linked.add(ib);
    }
  }
  const minGap = Math.max(0.9 / Math.sqrt(n), spacing ?? 0);
  for (let it = 0; it < iterations; it += 1) {
    const cool = 1 - it / iterations;
    for (const e of edges) {
      const ia = index.get(e.from);
      const ib = index.get(e.to);
      if (ia === undefined || ib === undefined) continue;
      const a = nodes[ia];
      const b = nodes[ib];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1e-4;
      if (d <= minGap * 1.15) continue;
      const f = 0.02 * e.strength * cool;
      a.x += dx * f;
      a.y += dy * f;
      b.x -= dx * f;
      b.y -= dy * f;
    }
    // A work with no relationship eases back to its own place in the field.
    nodes.forEach((node, i) => {
      if (linked.has(i)) return;
      node.x += (node.hx - node.x) * 0.08;
      node.y += (node.hy - node.y) * 0.08;
    });
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) {
        const a = nodes[i];
        const b = nodes[j];
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        let d = Math.hypot(dx, dy);
        if (d >= minGap) continue;
        if (d < 1e-6) {
          dx = Math.cos(i + j);
          dy = Math.sin(i + j);
          d = 1;
        }
        const push = ((minGap - Math.hypot(a.x - b.x, a.y - b.y)) / 2) / d;
        a.x += dx * push;
        a.y += dy * push;
        b.x -= dx * push;
        b.y -= dy * push;
      }
    }
  }
  // Fit the whole sky into a margin so every work stays on screen and the field is used.
  const xs = nodes.map((node) => node.x);
  const ys = nodes.map((node) => node.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const sx = maxX - minX || 1;
  const sy = maxY - minY || 1;
  const fitted = nodes.map((node) => ({
    slug: node.slug,
    x: 0.1 + ((node.x - minX) / sx) * 0.8,
    y: 0.12 + ((node.y - minY) / sy) * 0.76,
  }));
  if (spacing && spacing > 0) {
    // On screen, in the field's real proportions: the clamp above only shapes the relaxation,
    // and `spacing` is measured on the real field, so a sky taller than 4:1 must separate there.
    const real = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
    const screenW = Math.sqrt(real);
    separateOnScreen(fitted, screenW, 1 / screenW, spacing);
  }
  return fitted;
}

/**
 * Pushes apart every pair of works whose boxes overlap on screen. Each work is
 * a square box `gap` wide (x across a field `W` wide, y down a field `H` tall,
 * both in units of the square root of its area), so two are apart once they
 * are a box apart across or down; an overlapping pair moves along whichever
 * of the two is the shorter way out. Every work stays inside the field. No
 * pull between works here: this pass only resolves what the relaxation left
 * touching. Bounded, so it is cheap and identical everywhere.
 */
function separateOnScreen(points: ExperienceNodePosition[], W: number, H: number, gap: number): void {
  const n = points.length;
  // Inside the field; the stylesheet already insets it by half a work, so an edge is safe.
  const [loX, hiX, loY, hiY] = [0.03, 0.97, 0.04, 0.96];
  for (let pass = 0; pass < 160; pass += 1) {
    let moved = false;
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) {
        const a = points[i];
        const b = points[j];
        const dx = (a.x - b.x) * W;
        const dy = (a.y - b.y) * H;
        const inX = gap - Math.abs(dx);
        const inY = gap - Math.abs(dy);
        if (inX <= 0 || inY <= 0) continue;
        moved = true;
        // A little past touching, so a pair resolved here is not undone by the next.
        if (inX <= inY) {
          const side = dx === 0 ? ((i + j) % 2 === 0 ? 1 : -1) : Math.sign(dx);
          const step = ((inX * 1.02) / 2 / W) * side;
          a.x += step;
          b.x -= step;
        } else {
          const side = dy === 0 ? ((i + j) % 2 === 0 ? 1 : -1) : Math.sign(dy);
          const step = ((inY * 1.02) / 2 / H) * side;
          a.y += step;
          b.y -= step;
        }
      }
    }
    for (const p of points) {
      p.x = Math.min(hiX, Math.max(loX, p.x));
      p.y = Math.min(hiY, Math.max(loY, p.y));
    }
    if (!moved) return;
  }
  settleOverlaps(points, W, H, gap, [loX, hiX, loY, hiY]);
}

/**
 * The pushes above can run out of passes with a pair still touching (a pair
 * pushed apart is pushed back by its neighbours, then the edge). This is the
 * guarantee: in order, every work that still overlaps one already kept moves
 * to the nearest place in the field that clears them all, on a grid a half
 * box fine. A field too full to clear a work leaves it where it is; the
 * runtime grows the sky so that does not happen (`constellationSkyExtra`).
 */
function settleOverlaps(
  points: ExperienceNodePosition[],
  W: number,
  H: number,
  gap: number,
  [loX, hiX, loY, hiY]: [number, number, number, number],
): void {
  const clear = (p: { x: number; y: number }, q: { x: number; y: number }) =>
    Math.max(Math.abs(p.x - q.x) * W, Math.abs(p.y - q.y) * H) >= gap - 1e-9;
  const kept: ExperienceNodePosition[] = [];
  const stepX = gap / 2 / W;
  const stepY = gap / 2 / H;
  for (const p of points) {
    if (kept.every((q) => clear(p, q))) {
      kept.push(p);
      continue;
    }
    let best: { x: number; y: number } | null = null;
    let bestD = Infinity;
    for (let y = loY; y <= hiY + 1e-9; y += stepY) {
      for (let x = loX; x <= hiX + 1e-9; x += stepX) {
        const d = Math.hypot((x - p.x) * W, (y - p.y) * H);
        if (d >= bestD) continue;
        const c = { x: Math.min(hiX, x), y: Math.min(hiY, y) };
        if (kept.every((q) => clear(c, q))) {
          best = c;
          bestD = d;
        }
      }
    }
    if (best) {
      p.x = best.x;
      p.y = best.y;
    }
    kept.push(p);
  }
}

// ─── Rules ────────────────────────────────────────────────────────────────────

export type ExperienceInputValues = Partial<Record<ExperienceInputKind, number>>;

/**
 * The spec the runtime renders right now: the authored spec with every
 * matching rule applied in order. Rules never touch content or permissions;
 * they can only set the closed list of paths the validator allows.
 */
export function applyExperienceRules(spec: ExperienceSpec, inputs: ExperienceInputValues): ExperienceSpec {
  let next = spec;
  for (const rule of spec.rules) {
    const v = inputs[rule.when.input];
    if (v === undefined) continue;
    const { op, value, to } = rule.when;
    const hit = op === "lt" ? v < value : op === "gt" ? v > value : v >= value && v <= (to ?? value);
    if (!hit) continue;
    const [group, field] = rule.then.set.split(".") as ["style" | "navigation", string];
    next = { ...next, [group]: { ...next[group], [field]: rule.then.value } };
  }
  return next;
}

/**
 * How long the opening holds before the experience begins on its own. Words to
 * read hold it longer: about a second per fifteen characters, up to ten more.
 * One number for the runtime and for whatever schedules it (a venue screen's slot).
 */
export function experienceOpeningHoldMs(opening: ExperienceSpec["opening"]): number {
  return 4200 + Math.min(10000, (opening?.statement.trim().length ?? 0) * 65);
}

/** The motion the runtime may use: zero whenever the visitor asked for reduced motion. */
export function effectiveMotion(spec: ExperienceSpec, prefersReducedMotion: boolean): number {
  return prefersReducedMotion ? 0 : spec.style.motion;
}
