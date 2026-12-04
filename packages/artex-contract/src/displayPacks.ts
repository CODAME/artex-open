/**
 * Display packs: more Displays for an organization on ARTEX Workspace
 * (docs/display-packs.md; owner decision, Bruno, 2026-12-03). Workspace (tier
 * id `stage`) includes DISPLAY_PACK_BASE_ALLOWANCE Displays. An org that needs
 * more buys packs as an add-on to Workspace, the same model as the broadcast
 * reach and screen question bands: no new tier, and never ARTEX Productions.
 *
 * One pack adds DISPLAY_PACK_SIZE Displays. Packs are sold by quantity (the
 * Stripe line item's quantity), 1 to DISPLAY_PACK_MAX_QUANTITY, on one
 * subscription per org. More than that is a conversation: contact us.
 *
 * Packs add to an org whose base allowance is Workspace's. Unlimited stays
 * unlimited, and an org below Workspace gets nothing from packs (checkout
 * refuses it).
 *
 * This file is the single source of truth for the numbers. The platform-api
 * mirrors it in .services/artex-platform-api/displayPacks.mjs (it cannot import
 * this package); a test there asserts the two agree.
 */

/**
 * Whether packs are on sale on production. On since the owner approved it
 * after a pack was bought end to end on staging's Stripe test mode (owner
 * decision, Bruno, 2026-12-04; docs/display-packs.md, "Opening sales").
 */
export const DISPLAY_PACK_CHECKOUT_OPEN = true;

/** Displays one pack adds. */
export const DISPLAY_PACK_SIZE = 5;

/** Price of one pack, USD cents a month. */
export const DISPLAY_PACK_MONTHLY_PRICE_CENTS = 2900;

/** Price of one pack, USD cents a year: 10 x monthly, the platform-wide annual rule. */
export const DISPLAY_PACK_ANNUAL_PRICE_CENTS = 29000;

/** The most packs one org could buy (packs are no longer sold; extra Displays replace them). */
export const DISPLAY_PACK_MAX_QUANTITY = 10;

/**
 * Workspace's own Display allowance, the base extra Displays and packs add to.
 * One since 2026-12-04 (owner decision, Bruno; R19), for every subscriber at
 * once; Displays already connected keep running.
 */
export const DISPLAY_PACK_BASE_ALLOWANCE = 1;

/**
 * The org's Display allowance with its packs. `-1` (unlimited) stays
 * unlimited; a base below Workspace's gets nothing from packs; otherwise each
 * pack adds DISPLAY_PACK_SIZE, counting at most DISPLAY_PACK_MAX_QUANTITY.
 */
export function applyDisplayPacks(baseAllowance: number, packs: number): number {
  if (baseAllowance === -1) return -1;
  if (!(baseAllowance >= DISPLAY_PACK_BASE_ALLOWANCE)) return baseAllowance;
  const count = Number.isFinite(packs) ? Math.min(Math.max(Math.trunc(packs), 0), DISPLAY_PACK_MAX_QUANTITY) : 0;
  return baseAllowance + DISPLAY_PACK_SIZE * count;
}

/** Price in cents for a number of packs and a period. */
export function displayPackPriceCents(period: "monthly" | "annual", quantity = 1): number {
  return (period === "annual" ? DISPLAY_PACK_ANNUAL_PRICE_CENTS : DISPLAY_PACK_MONTHLY_PRICE_CENTS) * quantity;
}

/*
 * Extra Displays, one at a time (owner decisions, Bruno, 2026-12-04; pricing
 * record R19). Replaces packs for new purchases. Workspace includes
 * DISPLAY_PACK_BASE_ALLOWANCE Display; an org buys extra Displays at one flat
 * price each, on one subscription, up to DISPLAY_SELF_SERVE_MAX_TOTAL Displays
 * in all. Past that the org talks to ARTEX: hotels, chains and campuses run at
 * a scale that needs setup and support, not a bigger checkout. An org that
 * bought packs keeps them at the pack price; `applyDisplayPacks` and the pack
 * constants above stay for those subscriptions.
 */

/**
 * The most Displays an org reaches on its own: Workspace's one plus extras.
 * Five (owner decision, Bruno, 2026-12-04). A platform admin can raise what
 * one org may buy itself, on request (`displayGrant`, docs/display-packs.md).
 */
export const DISPLAY_SELF_SERVE_MAX_TOTAL = 5;

/** The most extra Displays one org can buy itself without a Display grant. Beyond this: ask ARTEX. */
export const EXTRA_DISPLAY_MAX_QUANTITY = DISPLAY_SELF_SERVE_MAX_TOTAL - DISPLAY_PACK_BASE_ALLOWANCE;

/** Price of one extra Display, USD cents a month. */
export const EXTRA_DISPLAY_MONTHLY_PRICE_CENTS = 1000;

/** Price of one extra Display, USD cents a year: 10 x monthly, the platform-wide annual rule. */
export const EXTRA_DISPLAY_ANNUAL_PRICE_CENTS = 10000;

/**
 * The most Displays in all any org may reach by buying extras, under a Display
 * grant from ARTEX (docs/display-packs.md, "Granting more"). Also the ceiling
 * an allowance counts extras up to, so Displays an org paid for keep counting
 * after a grant is lowered or revoked (packs sold before 2026-12-04 reach 50).
 */
export const EXTRA_DISPLAY_HARD_MAX_TOTAL = 500;
const EXTRA_DISPLAY_COUNT_CAP = EXTRA_DISPLAY_HARD_MAX_TOTAL;

/** Price in cents for a number of extra Displays and a period. */
export function extraDisplayPriceCents(period: "monthly" | "annual", quantity: number): number {
  const count = Number.isFinite(quantity) ? Math.min(Math.max(Math.trunc(quantity), 0), EXTRA_DISPLAY_MAX_QUANTITY) : 0;
  return count * (period === "annual" ? EXTRA_DISPLAY_ANNUAL_PRICE_CENTS : EXTRA_DISPLAY_MONTHLY_PRICE_CENTS);
}

/**
 * The org's Display allowance with extra Displays, however they were bought
 * (packs count five each). `-1` stays unlimited; a base below Workspace's gets
 * nothing.
 */
export function applyExtraDisplays(baseAllowance: number, extraDisplays: number): number {
  if (baseAllowance === -1) return -1;
  if (!(baseAllowance >= DISPLAY_PACK_BASE_ALLOWANCE)) return baseAllowance;
  const count = Number.isFinite(extraDisplays) ? Math.min(Math.max(Math.trunc(extraDisplays), 0), EXTRA_DISPLAY_COUNT_CAP) : 0;
  return baseAllowance + count;
}
