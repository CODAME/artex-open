/**
 * A readable diff between two specs, for the composer's approval view and for
 * external tools that propose an update. Leaf-level, path-addressed.
 */

import type { ExperienceSpec } from "./types";

export interface ExperienceSpecChange {
  path: string;
  before: unknown;
  after: unknown;
}

export function diffExperienceSpecs(before: ExperienceSpec, after: ExperienceSpec): ExperienceSpecChange[] {
  const out: ExperienceSpecChange[] = [];
  walk(before, after, "", out);
  return out;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === "object" && !Array.isArray(v);
}

function walk(a: unknown, b: unknown, path: string, out: ExperienceSpecChange[]): void {
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const key of keys) walk(a[key], b[key], path ? `${path}.${key}` : key, out);
    return;
  }
  // Arrays and leaves compare by value; arrays are reported whole, which reads
  // better than index-level churn for lists like relationship kinds.
  if (JSON.stringify(a) !== JSON.stringify(b)) out.push({ path, before: a, after: b });
}
