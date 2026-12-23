/**
 * The room a maker's own colours make: readable ink over any ground, and an
 * accent that stays legible on it. Pure colour arithmetic, so every runtime
 * (the creator, a venue screen, an outside player) draws the same room from
 * the same spec.
 */

import type { ExperienceSignature } from "./types";

export interface ExperienceRoom {
  ground: string;
  ink: string;
  dim: string;
  line: string;
  dark: boolean;
}

const channel = (v: number): number => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** WCAG relative luminance of `#rrggbb`, 0 (black) to 1 (white). */
export function experienceLuminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** WCAG contrast ratio between two `#rrggbb` colours, 1 to 21. */
export function experienceContrast(a: string, b: string): number {
  const [hi, lo] = [experienceLuminance(a), experienceLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Pure white and black: the only pair that clears 4.5:1 on every ground, mid greys included.
const LIGHT_INK = "#ffffff";
const DARK_INK = "#000000";

/** Whichever of the two inks reads better on `hex`; always at least 4.5:1. */
export function experienceInkOn(hex: string): string {
  return experienceContrast(hex, LIGHT_INK) >= experienceContrast(hex, DARK_INK) ? LIGHT_INK : DARK_INK;
}

/**
 * The room for a signature ground, or `fallback` (the atmosphere's room) when
 * the maker set none.
 */
export function experienceRoom(signature: ExperienceSignature | undefined, fallback: ExperienceRoom): ExperienceRoom {
  const ground = signature?.ground;
  if (!ground) return fallback;
  const dark = experienceInkOn(ground) === LIGHT_INK;
  return dark
    ? { ground, ink: LIGHT_INK, dim: "rgba(255, 255, 255, 0.72)", line: "rgba(255, 255, 255, 0.18)", dark }
    : { ground, ink: DARK_INK, dim: "rgba(0, 0, 0, 0.7)", line: "rgba(0, 0, 0, 0.16)", dark };
}

/**
 * The accent as drawn on `ground`, with the ink that reads on it. An accent
 * too close to the ground to be seen (under 3:1, the bar for a control's
 * boundary) gives way to the room's own ink, so a pressed thing is never
 * invisible.
 */
export function experienceAccent(signature: ExperienceSignature | undefined, ground: string): { accent: string; onAccent: string } | null {
  const accent = signature?.accent;
  if (!accent) return null;
  const drawn = experienceContrast(accent, ground) >= 3 ? accent : experienceInkOn(ground);
  return { accent: drawn, onAccent: experienceInkOn(drawn) };
}
