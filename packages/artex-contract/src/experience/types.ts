/**
 * ARTEX Experience Specification, version 1.
 *
 * A declarative, portable description of an experience made from one ARTEX
 * collection: an artist's collection, series or exhibition, or an org's
 * collection. Canonical: docs/experiences-engine.md.
 *
 * Rules this file encodes (and validate.ts enforces):
 *
 * - **Content is referenced, never copied.** A spec names ARTEX records by
 *   slug or id. Titles, images and credits are resolved at view time from the
 *   public, permission-filtered API, so an unpublished or withdrawn work drops
 *   out of every experience that names it, with no edit to the spec.
 * - **No code, no URLs.** Nothing in a spec executes. Rules are data over a
 *   closed list of inputs and a closed list of settable paths. Sound is a
 *   built-in ambient key, never a URL or a file. The validator rejects
 *   unknown keys at every depth, so nothing can ride along in an extra field.
 * - **Artwork integrity by default.** Works are shown whole (`fit: contain`)
 *   with their own colours unless the spec explicitly says otherwise.
 * - **Narratives need the artist's approval.** A narrative line shows only
 *   when `approvedByArtist` is true.
 *
 * The contract package is the open layer (AGENTS.md): this file imports
 * nothing from core, the creator app or the services.
 */

export const EXPERIENCE_SPEC_VERSION = 1 as const;

/** The four creative-freedom levels. All four edit the same spec. */
export type ExperienceCreationMode = "choose" | "compose" | "imagine" | "create";
export const EXPERIENCE_CREATION_MODES: readonly ExperienceCreationMode[] = [
  "choose",
  "compose",
  "imagine",
  "create",
];

/** The runtime's renderers. A pattern picks one; the spec stays the same shape. */
export type ExperiencePatternId = "story" | "constellation" | "immersion" | "index" | "wall" | "ribbon" | "relief";
export const EXPERIENCE_PATTERN_IDS: readonly ExperiencePatternId[] = [
  "story",
  "constellation",
  "immersion",
  "index",
  "wall",
  "ribbon",
  "relief",
];

// ─── Content ──────────────────────────────────────────────────────────────────

/**
 * Where works come from. Each source is an ARTEX record the public API
 * already exposes with its own visibility rules.
 */
/**
 * The collection an experience is made from: an experience is another way to
 * experience a collection (owner decision, Bruno, 2026-12-17). "Collection"
 * means one thing in ARTEX and is stored in two records
 * (docs/artist-collections.md): an artist's collection, series or exhibition
 * (`/collections/:slug`), or an org's gallery (`/orgs/:orgSlug/:slug`). An
 * org's event is a gallery too and is named the same way, `org-collection`; its
 * works are its lineup (owner decision, Bruno, 2026-12-24). An artist's own
 * event (`/people/:artistSlug/events/:slug`) is kept under the artist, so it
 * has a kind of its own, `artist-event` (#8582); its works are its lineup too.
 */
export type ExperienceContentSource =
  | { kind: "collection"; slug: string }
  | { kind: "org-collection"; orgSlug: string; slug: string }
  | { kind: "artist-event"; artistSlug: string; slug: string };

export const EXPERIENCE_CONTENT_SOURCE_KINDS = ["collection", "org-collection", "artist-event"] as const;

export interface ExperienceSelection {
  /**
   * `live`: the collection's current works, re-read on every view, so a work
   * added to the collection appears without editing the experience.
   * `fixed`: exactly `workSlugs`, in order, chosen from the collection. A
   * fixed work that is later withdrawn still drops out; fixed never
   * overrides the artist's publication choice.
   */
  mode: "live" | "fixed";
  workSlugs: string[];
  /** Most works shown, 1..60. */
  limit: number;
  /** `source`: as the source orders them. `seeded`: a reproducible shuffle. */
  order: "source" | "seeded";
}

// ─── Look and motion ──────────────────────────────────────────────────────────

export type ExperienceAtmosphere = "atmospheric" | "luminous" | "minimal" | "nocturnal";
export const EXPERIENCE_ATMOSPHERES: readonly ExperienceAtmosphere[] = [
  "atmospheric",
  "luminous",
  "minimal",
  "nocturnal",
];

/**
 * The voice of the words. `serif` is a book face; `poster` sets titles large,
 * tight and in capitals. Each is a treatment of faces the runtime already
 * loads: a spec never names a font file.
 */
export type ExperienceTypography = "editorial" | "grotesk" | "mono" | "serif" | "poster";
export const EXPERIENCE_TYPOGRAPHY: readonly ExperienceTypography[] = ["editorial", "grotesk", "mono", "serif", "poster"];

/**
 * The maker's own colours, as `#rrggbb`, or null to leave it to the
 * atmosphere. They colour the room and its controls, never a work: artwork
 * keeps its own colours whatever is set here.
 */
export interface ExperienceSignature {
  /** The room's ground. The runtime derives readable ink from it. */
  ground: string | null;
  /** The accent on what a visitor presses and on progress. */
  accent: string | null;
}

export interface ExperienceStyle {
  atmosphere: ExperienceAtmosphere;
  /** `artwork`: the environment takes its colours from the works on screen. */
  palette: "artwork" | "neutral";
  typography: ExperienceTypography;
  /** 0..100. 0 is still. Reduced-motion visitors always get 0. */
  motion: number;
  /** 0..100. How many works share the view at once. */
  density: number;
  /** The maker's own colours. Absent: the atmosphere's. */
  signature?: ExperienceSignature;
}

/**
 * Words the maker opens the experience with, in their own voice, shown once
 * on the opening. Plain text; never an address (people's addresses stay
 * private, AGENTS.md). Words about one work are a narrative, and need that
 * work's artist.
 */
export interface ExperienceOpening {
  /** Up to 400 characters. Empty shows nothing. */
  statement: string;
  /** Who says it, as the maker writes their name. Up to 80 characters. */
  signedBy: string;
}

export interface ExperienceArtworkPresentation {
  /** `contain` (default) never crops. `cover` crops and must be chosen explicitly. */
  fit: "contain" | "cover";
  /** True (default): no tint, filter or grade over the artwork itself. */
  preserveColor: boolean;
}

// ─── Navigation, sound, relationships, composition ────────────────────────────

export type ExperienceNavigationMode = "free" | "guided" | "autoplay";
export type ExperienceTransition = "fade" | "drift" | "cut";

export interface ExperienceNavigation {
  mode: ExperienceNavigationMode;
  transition: ExperienceTransition;
  /** Autoplay and guided dwell per moment, 2000..120000 ms. */
  dwellMs: number;
}

/** Built-in, generated-in-browser ambience. No audio file, no URL. */
export type ExperienceAmbientKey = "drone" | "air" | "pulse";
export const EXPERIENCE_AMBIENT_KEYS: readonly ExperienceAmbientKey[] = ["drone", "air", "pulse"];

export interface ExperienceSound {
  /** `off`, or `opt-in`: silent until the visitor turns sound on. Never autoplay. */
  mode: "off" | "opt-in";
  /**
   * A generated ambient, or none. A work's own audio is not a source in v1:
   * the player has no way to play it yet, so a spec must not promise it.
   */
  source: { kind: "ambient"; key: ExperienceAmbientKey } | null;
  /** 0..100. */
  volume: number;
}

/**
 * What a visitor may turn on besides touch, mouse and keyboard. Pointing,
 * pinching and pulling mean the same in every experience and are not a choice;
 * the maker chooses only what is offered, and the two extras.
 */
export interface ExperienceSenses {
  /** Offer hand control through the visitor's camera. */
  hand: boolean;
  /** Offer to move the works with the sound of the visitor's room. */
  sound: boolean;
  /** Extra: an open hand swept sideways turns to the next work. */
  swipe: boolean;
  /** Extra: a clap turns to the next work. Best in a quiet room. */
  clap: boolean;
}

export const EXPERIENCE_SENSES_DEFAULT: Readonly<ExperienceSenses> = { hand: true, sound: true, swipe: true, clap: false };

export type ExperienceRelationshipKind = "visual" | "emotional" | "semantic" | "artist" | "collection";
export const EXPERIENCE_RELATIONSHIP_KINDS: readonly ExperienceRelationshipKind[] = [
  "visual",
  "emotional",
  "semantic",
  "artist",
  "collection",
];

export interface ExperienceRelationships {
  kinds: ExperienceRelationshipKind[];
  /**
   * Connect works across artists and organizations. Only ever between works
   * the visitor may already see; it widens discovery, never access.
   */
  crossArtist: boolean;
}

export type ExperienceCompositionKind = "generative-editorial" | "sequence" | "cluster";

export interface ExperienceComposition {
  kind: ExperienceCompositionKind;
  /** Reproducible variation: the same seed and works give the same layout. */
  seed: number;
  /** 0..100. How often a moment of silence (no work, only space) falls between works. */
  silence: number;
}

// ─── Inputs and rules ─────────────────────────────────────────────────────────

/** Visitor and environment inputs a rule can read. A closed list. */
export type ExperienceInputKind = "time-of-day" | "idle-seconds" | "visit-progress" | "pointer-activity";
export const EXPERIENCE_INPUT_KINDS: readonly ExperienceInputKind[] = [
  "time-of-day",
  "idle-seconds",
  "visit-progress",
  "pointer-activity",
];

/** Spec paths a rule may set. A closed list; anything else is rejected. */
export type ExperienceRulePath =
  | "style.motion"
  | "style.density"
  | "style.atmosphere"
  | "navigation.mode";
export const EXPERIENCE_RULE_PATHS: readonly ExperienceRulePath[] = [
  "style.motion",
  "style.density",
  "style.atmosphere",
  "navigation.mode",
];

export interface ExperienceRule {
  id: string;
  /** Short label the composer shows ("Calmer at night"). */
  label: string;
  when: { input: ExperienceInputKind; op: "lt" | "gt" | "between"; value: number; to?: number };
  then: { set: ExperienceRulePath; value: number | string };
}

// ─── Words, engagement, access ────────────────────────────────────────────────

export interface ExperienceNarrative {
  /** The work this line belongs to. */
  workSlug: string;
  /** Up to 600 characters of plain text. Never HTML. */
  text: string;
  /** Shown only when true: the artist approved these words. */
  approvedByArtist: boolean;
}

/** What a visitor can do from inside the experience. Each opens an existing ARTEX surface. */
export type ExperienceEngagementAction = "view-work" | "artist-profile" | "contact-artist" | "share";
export const EXPERIENCE_ENGAGEMENT_ACTIONS: readonly ExperienceEngagementAction[] = [
  "view-work",
  "artist-profile",
  "contact-artist",
  "share",
];

export interface ExperienceAccessibility {
  /** Always true in v1: the runtime honours prefers-reduced-motion. */
  respectReducedMotion: true;
  /** Always true in v1: a plain list view of the same works is one click away. */
  conventionalView: true;
}

export interface ExperiencePublishing {
  status: "draft" | "published";
  /** Increments on every saved revision. */
  revision: number;
}

// ─── The spec ─────────────────────────────────────────────────────────────────

export interface ExperienceSpec {
  specVersion: typeof EXPERIENCE_SPEC_VERSION;
  title: string;
  /** Plain text, up to 600 characters. */
  description: string;
  /** The natural-language intent the creator gave, if any. Kept for refinement. */
  intent: string;
  /** The mode the spec was last edited in. Informational; every mode reads every field. */
  createdWith: ExperienceCreationMode;
  pattern: ExperiencePatternId;
  /** Exactly one collection in version 1; a list so a later version can join collections without a new shape. */
  sources: ExperienceContentSource[];
  selection: ExperienceSelection;
  style: ExperienceStyle;
  /** The maker's opening words. Absent: the opening names the collection only. */
  opening?: ExperienceOpening;
  artwork: ExperienceArtworkPresentation;
  navigation: ExperienceNavigation;
  sound: ExperienceSound;
  /** What a visitor may turn on. Absent: EXPERIENCE_SENSES_DEFAULT. */
  senses?: ExperienceSenses;
  relationships: ExperienceRelationships;
  composition: ExperienceComposition;
  rules: ExperienceRule[];
  narratives: ExperienceNarrative[];
  engagement: ExperienceEngagementAction[];
  accessibility: ExperienceAccessibility;
  publishing: ExperiencePublishing;
}

/** What this experience offers a visitor's hand and room. */
export const experienceSenses = (spec: Pick<ExperienceSpec, "senses">): ExperienceSenses => ({ ...EXPERIENCE_SENSES_DEFAULT, ...spec.senses });

// ─── Resolved content (what a runtime renders) ────────────────────────────────

/**
 * One work as a runtime renders it: the public projection only, resolved at
 * view time. Never stored in the spec.
 */
export interface ExperienceWork {
  slug: string;
  title: string;
  artistNames: string[];
  /** Public artist id when known, for relationships and the profile action. */
  artistId: string | null;
  imageUrl: string | null;
  /** Larger and smaller sizes of the same image (`srcset`), so a work is sharp at any screen size. */
  imageSrcSet?: string | null;
  /** Width / height of the artwork when known; renderers never stretch it. */
  aspect: number | null;
  contentType: string | null;
  year: string | null;
  /** Collections the work was resolved from, for the `collection` relationship. */
  collectionSlugs: string[];
  /** Plain-text keywords (tags, medium, words of the title) for the `semantic` relationship. */
  keywords: string[];
  /** Dominant colours as `#rrggbb`, when measured, for `visual` and `emotional`. */
  palette: string[];
  /**
   * The work is a live piece with its own package: a runtime may play it,
   * through the package contract, where the work is the one on screen. Its
   * image stays the fallback. Absent means a still.
   */
  live?: boolean;
}
