/**
 * Portable, storage-free sharing: a spec travels in a URL fragment.
 *
 * A spec holds only references (slugs, ids) and settings, never artwork or
 * private data, so carrying it in a link exposes nothing a visitor could not
 * already see: every work is resolved through the public API when the link is
 * opened. The fragment never reaches a server log. Opening a link always
 * re-validates; a tampered fragment renders nothing.
 *
 * A link never carries an artist's approval of a narrative (#8233). Only the
 * server knows whether the artist approved these exact words and has not
 * withdrawn them, so both directions clear `approvedByArtist`: a link made
 * before a withdrawal, or written by hand, shows no narrative. The stored
 * public page reads approvals from the server each time it opens.
 */

import type { ExperienceSpec } from "./types";
import { validateExperienceSpec, type ExperienceSpecValidation } from "./validate";

export const EXPERIENCE_FRAGMENT_KEY = "spec";
/** Links longer than this are refused rather than truncated by a browser or chat app. */
export const EXPERIENCE_FRAGMENT_MAX = 8000;

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** The spec with no narrative approval claimed: what a link may carry. */
export function withoutNarrativeApproval<T extends Pick<ExperienceSpec, "narratives">>(spec: T): T {
  return { ...spec, narratives: spec.narratives.map((n) => ({ ...n, approvedByArtist: false })) };
}

/** `spec=<base64url JSON>`, or null when the spec is too large for a link. */
export function encodeExperienceFragment(spec: ExperienceSpec): string | null {
  const json = JSON.stringify(withoutNarrativeApproval(spec));
  const encoded = `${EXPERIENCE_FRAGMENT_KEY}=${toBase64Url(new TextEncoder().encode(json))}`;
  return encoded.length > EXPERIENCE_FRAGMENT_MAX ? null : encoded;
}

export function decodeExperienceFragment(hash: string): ExperienceSpecValidation {
  const raw = hash.replace(/^#/, "");
  if (raw.length > EXPERIENCE_FRAGMENT_MAX) {
    return { valid: false, spec: null, errors: [{ path: "", message: "link is too long" }] };
  }
  const value = new URLSearchParams(raw).get(EXPERIENCE_FRAGMENT_KEY);
  if (!value) return { valid: false, spec: null, errors: [{ path: "", message: "link carries no experience" }] };
  try {
    const json = new TextDecoder("utf-8", { fatal: true }).decode(fromBase64Url(value));
    const result = validateExperienceSpec(JSON.parse(json));
    return result.valid ? { ...result, spec: withoutNarrativeApproval(result.spec) } : result;
  } catch {
    return { valid: false, spec: null, errors: [{ path: "", message: "link is damaged" }] };
  }
}
