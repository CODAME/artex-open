/**
 * The Wall pattern's hang: works shared out over a few rows of one long wall.
 * Pure and seeded, so every runtime hangs the same wall from the same spec.
 */

import { seededRandom } from "../recipe/random";
import type { ExperienceWork } from "./types";

export interface ExperienceWallItem {
  work: ExperienceWork;
  /** Width / height the work is hung at: its own, or square when unknown. Never stretched. */
  aspect: number;
  /** Space before the work, 0..1 of a row's height, so rows do not line up like a grid. */
  gap: number;
}

/** Works wider or taller than this are still hung, at this proportion's frame, shown whole inside it. */
const MIN_ASPECT = 0.4;
const MAX_ASPECT = 2.6;
const framed = (aspect: number | null | undefined) => (aspect && Number.isFinite(aspect) && aspect > 0 ? Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, aspect)) : 1);

/**
 * Share `works` over `rows` rows, in order: each work goes to the row that is
 * shortest so far, so the rows end near each other and the collection's order
 * still reads left to right.
 *
 * `shown` gives a proportion learned after the works were hung. It sizes that
 * work's frame and never picks its row: a wall that is being looked at does
 * not rearrange itself.
 */
export function layoutWall(
  works: readonly ExperienceWork[],
  rows: number,
  seed: number,
  shown: (work: ExperienceWork) => number | null | undefined = (work) => work.aspect,
): ExperienceWallItem[][] {
  const count = Math.max(1, Math.min(4, Math.floor(rows) || 1));
  const random = seededRandom(seed);
  const hung: ExperienceWallItem[][] = Array.from({ length: count }, () => []);
  // Rows start staggered, so the wall's left edge is not a straight line.
  const lengths = hung.map((_, i) => (i % 2) * 0.35);
  for (const work of works) {
    const gap = 0.06 + random() * 0.22;
    let shortest = 0;
    for (let i = 1; i < count; i += 1) if (lengths[i] < lengths[shortest] - 1e-9) shortest = i;
    hung[shortest].push({ work, aspect: framed(shown(work)), gap });
    lengths[shortest] += framed(work.aspect) + gap;
  }
  return hung;
}
