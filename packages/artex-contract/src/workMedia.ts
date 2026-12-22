// A work's ordered media list: every photo, video and embed beside its cover
// (docs/plans/multi-media-works-plan.md §3, owner decision 2026-11-09: one
// work with an ordered list, never a split into a collection).
//
// Stored on `publishedArtworks/{id}.media`. The cover fields
// (`coverImageUrl` / `coverDataUrl` / `customPreviewAssetUrl`) stay where they
// are and every surface keeps reading them; this list is additive. A work with
// no `media` renders exactly as it did before the field existed.
//
// The work's public page renders it as a stage (docs/public-artwork-page.md);
// Display plays a media-only work's list through a synthesized package with one
// `media` block (mediaWorkPackage.ts, docs/display-playback-modes.md). The first writer is the
// CODAME archive backfill (docs/archive-work-media-backfill-runbook.md).
// Read the stored value through `readWorkMediaList()`, never raw, so a
// hand-edited or half-written row reads as fewer items rather than as a crash.
//
// A dependency-free leaf on purpose: no imports, so `scripts/` can load it
// directly (Node type stripping) and the contract never imports @artex/core
// (scripts/check_workspace_boundaries.mjs).

/** At most this many items are kept on one work. */
export const WORK_MEDIA_MAX_ITEMS = 150;

export const WORK_MEDIA_KINDS = ["image", "video", "embed"] as const;
export type WorkMediaKind = (typeof WORK_MEDIA_KINDS)[number];

/** Embeds are framed only through these, by `resolveVideoSource()`. */
export const WORK_MEDIA_EMBED_PROVIDERS = ["vimeo", "youtube"] as const;
export type WorkMediaEmbedProvider = (typeof WORK_MEDIA_EMBED_PROVIDERS)[number];

/** "documentation" is a making-of, an install shot, process. */
export const WORK_MEDIA_ROLES = ["work", "documentation"] as const;
export type WorkMediaRole = (typeof WORK_MEDIA_ROLES)[number];

/**
 * Written by the rendition writer (step 1, `generateWorkMediaRenditions` in
 * projectCoverThumbnails.mjs), never by an import: an import leaves it unset.
 * `w*` are WebP (the universal fallback), `avif*` AVIF, mirroring the cover
 * ladder. An animated GIF item gets an animated WebP (owner decision
 * 2026-11-09) and, where it helps, a muted loop video (`mp4`, owner decision
 * 2026-12-22). `v` and `source` (the `path ?? url` the set was derived from)
 * let a stale set be detected without a download, as `coverThumbs` does.
 * `frames` and `pixels` (all frames together) record the source's size on any
 * set derived from a GIF or an animation. An animation over the writer's caps
 * gets `poster` and no rungs, so it keeps playing its original; the recorded
 * size lets the writer re-derive it once the caps cover it.
 */
export interface WorkMediaRenditions {
  w480?: string;
  w960?: string;
  w1920?: string;
  avif480?: string;
  avif960?: string;
  avif1920?: string;
  poster?: string;
  v?: number;
  source?: string;
  frames?: number;
  pixels?: number;
  /**
   * A video's screen renditions (docs/display-playback-modes.md, "Video
   * renditions"): H.264 MP4 whose short side is at most 1080 px, and at most
   * 2160 px when the source is at least that large. Written by the video
   * rendition job (scripts/backfill_work_video_renditions.mjs); a video's
   * `poster` is a still WebP of one of its frames. The original is kept.
   */
  video1080?: string;
  video2160?: string;
  /**
   * An animated GIF's muted, looping H.264 MP4, which the page plays before
   * its animated WebP rungs (owner decision 2026-12-22, #8334). Made by the
   * background rendition passes that have ffmpeg; the WebP rungs stay as the
   * fallback. `videoV` is the loop-video version the set was derived under;
   * `noVideo` says why an animation got none (see WORK_MEDIA_NO_VIDEO_REASONS).
   */
  mp4?: string;
  videoV?: number;
  noVideo?: WorkMediaNoVideoReason;
}

/**
 * Why an animation has no loop video: see-through pixels, a set number of
 * plays, an MP4 no smaller than its WebP, or a source that is not a GIF.
 */
export const WORK_MEDIA_NO_VIDEO_REASONS = ["transparent", "finite-loop", "larger", "format"] as const;
export type WorkMediaNoVideoReason = (typeof WORK_MEDIA_NO_VIDEO_REASONS)[number];

const RENDITION_URL_KEYS = ["w480", "w960", "w1920", "avif480", "avif960", "avif1920", "poster", "video1080", "video2160", "mp4"] as const;

export const WORK_MEDIA_ORIENTATIONS = ["portrait", "landscape", "square"] as const;
export type WorkMediaOrientation = (typeof WORK_MEDIA_ORIENTATIONS)[number];

/** Within this fraction of 1:1 an item reads as square (a 1080 x 1100 frame is square). */
export const WORK_MEDIA_SQUARE_TOLERANCE = 0.05;

/**
 * An item's orientation from its upright width and height (after any
 * rotation the file declares), or undefined when either is unknown. Lets a
 * playlist match a screen's orientation without decoding the file.
 */
export const workMediaOrientation = (width: unknown, height: unknown): WorkMediaOrientation | undefined => {
  if (typeof width !== "number" || typeof height !== "number") return undefined;
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return undefined;
  const ratio = width / height;
  if (Math.abs(ratio - 1) <= WORK_MEDIA_SQUARE_TOLERANCE) return "square";
  return ratio > 1 ? "landscape" : "portrait";
};

/**
 * What a photo's own file said about how it was made (docs/asset-metadata-at-import.md,
 * "Capture details"): read in the browser at upload, before the hosted copy
 * is stripped of its metadata. Never a GPS position, a serial number, an
 * owner name or the time it was taken: those are never read. Kept on the
 * work's private record; the public page shows it only while the item's
 * `showCapture` is true.
 */
export interface WorkMediaCapture {
  /** Make and model, as one name ("FUJIFILM X-T5"). */
  camera?: string;
  lens?: string;
  focalLengthMm?: number;
  /** The aperture's f-number (2.8 for f/2.8). */
  fNumber?: number;
  exposureSec?: number;
  iso?: number;
  /** The file carried a Content Credentials (C2PA) manifest. Its signature is not checked. */
  contentCredentials?: boolean;
}

/** The longest camera or lens name kept. */
export const WORK_MEDIA_CAPTURE_TEXT_MAX = 80;

export interface WorkMediaItem {
  /** Stable across reorders. */
  id: string;
  kind: WorkMediaKind;
  /** Storage path for an image or video (preferred, like the cover paths). */
  path?: string | null;
  /** Hosted https URL, or the https page for an embed. */
  url?: string | null;
  /** Embeds only. */
  provider?: WorkMediaEmbedProvider;
  /** Upright size, after any rotation the file declares. */
  width?: number;
  height?: number;
  /**
   * Derived from `width` and `height` (`workMediaOrientation`), never set on
   * its own: the reader recomputes it, so it can never disagree with them.
   */
  orientation?: WorkMediaOrientation;
  durationSec?: number | null;
  renditions?: WorkMediaRenditions;
  alt?: string | null;
  caption?: string | null;
  /** Photographer. */
  credit?: string | null;
  role?: WorkMediaRole;
  /** Default true for image/video; always false for an embed (never played on Display). */
  display?: boolean;
  /** True on the one item the work's cover fields were taken from. */
  isCover?: boolean;
  /**
   * The point a Display's Fill crop keeps in view, x and y in 0..1 of the
   * item's own frame (docs/display-playback-modes.md, "Works with a media
   * list"). Absent is the centre. Photos and films only; never on an embed.
   * Read from the record by the Display route; never written into a package.
   */
  focus?: { x: number; y: number };
  /** Import provenance: where the item was found. */
  sourceUrl?: string | null;
  /** Photos only: what the file said about how it was made. Private until `showCapture`. */
  capture?: WorkMediaCapture;
  /** The artist chose to show `capture` on the work's page. Absent is hidden. */
  showCapture?: boolean;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const httpsUrlOrNull = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return /^https:\/\/\S+$/i.test(trimmed) ? trimmed : null;
};

const textOrNull = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
};

/**
 * A focal point as the contract stores it: both coordinates finite and in
 * 0..1, rounded to 3 places; anything else is no focal point (the centre).
 */
export const readWorkMediaFocus = (value: unknown): { x: number; y: number } | undefined => {
  if (!isRecord(value)) return undefined;
  const { x, y } = value;
  const unit = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1;
  if (!unit(x) || !unit(y)) return undefined;
  return { x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000 };
};

const inRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;

const roundTo = (value: number, places: number): number => {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

/**
 * Capture details as the contract stores them: names trimmed and clamped,
 * numbers inside what a camera can record, rounded; anything else left out.
 * Undefined when nothing readable remains.
 */
export const readWorkMediaCapture = (value: unknown): WorkMediaCapture | undefined => {
  if (!isRecord(value)) return undefined;
  const capture: WorkMediaCapture = {};
  for (const key of ["camera", "lens"] as const) {
    const text = textOrNull(value[key]);
    if (text) capture[key] = text.slice(0, WORK_MEDIA_CAPTURE_TEXT_MAX).trim();
  }
  if (inRange(value.focalLengthMm, 0.1, 5000)) capture.focalLengthMm = roundTo(value.focalLengthMm, 1);
  if (inRange(value.fNumber, 0.5, 256)) capture.fNumber = roundTo(value.fNumber, 1);
  if (inRange(value.exposureSec, 0.000001, 86400)) capture.exposureSec = roundTo(value.exposureSec, 9);
  if (inRange(value.iso, 1, 10_000_000)) capture.iso = Math.round(value.iso);
  if (value.contentCredentials === true) capture.contentCredentials = true;
  return Object.keys(capture).length > 0 ? capture : undefined;
};

const positiveIntOrUndefined = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.round(value) : undefined;

const oneOf = <T extends string>(values: readonly T[], value: unknown): T | undefined =>
  (values as readonly unknown[]).includes(value) ? (value as T) : undefined;

/** The hosts each embed provider's page lives on. An embed URL on any other host is refused. */
const EMBED_PROVIDER_HOSTS: Record<WorkMediaEmbedProvider, readonly string[]> = {
  youtube: ["youtube.com", "m.youtube.com", "youtu.be", "youtube-nocookie.com"],
  vimeo: ["vimeo.com", "player.vimeo.com"],
};

const isProviderUrl = (provider: WorkMediaEmbedProvider, url: string): boolean => {
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    return EMBED_PROVIDER_HOSTS[provider].includes(host);
  } catch {
    return false;
  }
};

/**
 * One stored item as the contract shape, or null when it cannot be shown at
 * all (no id, unknown kind, nothing to load, an embed with no provider or a
 * URL off its provider's hosts).
 * Unknown keys are dropped; an embed's `display` is forced to false.
 */
export const readWorkMediaItem = (value: unknown): WorkMediaItem | null => {
  if (!isRecord(value)) return null;
  const id = textOrNull(value.id);
  const kind = oneOf(WORK_MEDIA_KINDS, value.kind);
  if (!id || !kind) return null;
  const url = httpsUrlOrNull(value.url);
  const path = textOrNull(value.path);
  if (!url && !path) return null;
  const provider = oneOf(WORK_MEDIA_EMBED_PROVIDERS, value.provider);
  if (kind === "embed" && (!provider || !url || !isProviderUrl(provider, url))) return null;

  const item: WorkMediaItem = { id, kind };
  if (path) item.path = path;
  if (url) item.url = url;
  if (kind === "embed" && provider) item.provider = provider;
  const width = positiveIntOrUndefined(value.width);
  const height = positiveIntOrUndefined(value.height);
  if (width && height) {
    item.width = width;
    item.height = height;
    const orientation = kind === "embed" ? undefined : workMediaOrientation(width, height);
    if (orientation) item.orientation = orientation;
  }
  if (typeof value.durationSec === "number" && Number.isFinite(value.durationSec) && value.durationSec > 0) {
    item.durationSec = value.durationSec;
  }
  if (isRecord(value.renditions)) {
    const renditions: WorkMediaRenditions = {};
    for (const key of RENDITION_URL_KEYS) {
      const rendition = httpsUrlOrNull(value.renditions[key]);
      if (rendition) renditions[key] = rendition;
    }
    const version = positiveIntOrUndefined(value.renditions.v);
    if (version) renditions.v = version;
    const source = textOrNull(value.renditions.source);
    if (source) renditions.source = source;
    const frames = positiveIntOrUndefined(value.renditions.frames);
    if (frames) renditions.frames = frames;
    const pixels = positiveIntOrUndefined(value.renditions.pixels);
    if (pixels) renditions.pixels = pixels;
    const videoVersion = positiveIntOrUndefined(value.renditions.videoV);
    if (videoVersion) renditions.videoV = videoVersion;
    const noVideo = value.renditions.noVideo;
    if (typeof noVideo === "string" && (WORK_MEDIA_NO_VIDEO_REASONS as readonly string[]).includes(noVideo)) {
      renditions.noVideo = noVideo as WorkMediaNoVideoReason;
    }
    if (Object.keys(renditions).length > 0) item.renditions = renditions;
  }
  for (const key of ["alt", "caption", "credit", "sourceUrl"] as const) {
    const text = textOrNull(value[key]);
    if (text) item[key] = text;
  }
  const role = oneOf(WORK_MEDIA_ROLES, value.role);
  if (role) item.role = role;
  item.display = kind === "embed" ? false : value.display !== false;
  if (value.isCover === true) item.isCover = true;
  const focus = kind === "embed" ? undefined : readWorkMediaFocus(value.focus);
  if (focus) item.focus = focus;
  const capture = kind === "image" ? readWorkMediaCapture(value.capture) : undefined;
  if (capture) {
    item.capture = capture;
    if (value.showCapture === true) item.showCapture = true;
  }
  return item;
};

/**
 * The stored list as the contract shape: unreadable items dropped, duplicate
 * ids kept once (first wins), at most one cover, capped at
 * {@link WORK_MEDIA_MAX_ITEMS}. Null when nothing readable remains.
 */
export const readWorkMediaList = (value: unknown): WorkMediaItem[] | null => {
  if (!Array.isArray(value)) return null;
  const seen = new Set<string>();
  const items: WorkMediaItem[] = [];
  let coverSeen = false;
  for (const raw of value) {
    if (items.length >= WORK_MEDIA_MAX_ITEMS) break;
    const item = readWorkMediaItem(raw);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    if (item.isCover) {
      if (coverSeen) delete item.isCover;
      coverSeen = true;
    }
    items.push(item);
  }
  return items.length > 0 ? items : null;
};
