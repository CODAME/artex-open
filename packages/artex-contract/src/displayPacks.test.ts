import { describe, it, expect } from "vitest";
import {
  DISPLAY_PACK_CHECKOUT_OPEN,
  DISPLAY_PACK_SIZE,
  DISPLAY_PACK_MONTHLY_PRICE_CENTS,
  DISPLAY_PACK_ANNUAL_PRICE_CENTS,
  DISPLAY_PACK_MAX_QUANTITY,
  DISPLAY_PACK_BASE_ALLOWANCE,
  applyDisplayPacks,
  displayPackPriceCents,
  EXTRA_DISPLAY_MAX_QUANTITY,
  EXTRA_DISPLAY_MONTHLY_PRICE_CENTS,
  EXTRA_DISPLAY_ANNUAL_PRICE_CENTS,
  DISPLAY_SELF_SERVE_MAX_TOTAL,
  applyExtraDisplays,
  extraDisplayPriceCents,
  EXTRA_DISPLAY_HARD_MAX_TOTAL,
} from "./displayPacks";
import { ARTEX_TIERS } from "./tiers";

describe("display packs (owner decision 2026-12-03)", () => {
  it("sells +5 Displays a pack at $29 a month, $290 a year, 1 to 10 packs", () => {
    expect(DISPLAY_PACK_SIZE).toBe(5);
    expect(DISPLAY_PACK_MONTHLY_PRICE_CENTS).toBe(2900);
    expect(DISPLAY_PACK_ANNUAL_PRICE_CENTS).toBe(DISPLAY_PACK_MONTHLY_PRICE_CENTS * 10);
    expect(DISPLAY_PACK_MAX_QUANTITY).toBe(10);
  });

  it("is on sale on production since the owner's approval of 2026-12-04", () => {
    expect(DISPLAY_PACK_CHECKOUT_OPEN).toBe(true);
  });

  it("adds to Workspace's own allowance", () => {
    expect(DISPLAY_PACK_BASE_ALLOWANCE).toBe(ARTEX_TIERS.stage.features.maxInstallations);
  });

  it("adds five Displays a pack to a Workspace base", () => {
    expect(applyDisplayPacks(1, 0)).toBe(1);
    expect(applyDisplayPacks(1, 1)).toBe(6);
    expect(applyDisplayPacks(1, 10)).toBe(51);
  });

  it("counts at most ten packs, and never fewer than none", () => {
    expect(applyDisplayPacks(1, 11)).toBe(51);
    expect(applyDisplayPacks(1, -3)).toBe(1);
    expect(applyDisplayPacks(1, Number.NaN)).toBe(1);
    expect(applyDisplayPacks(1, 2.7)).toBe(11);
  });

  it("keeps unlimited unlimited and gives a base below Workspace nothing", () => {
    expect(applyDisplayPacks(-1, 4)).toBe(-1);
    expect(applyDisplayPacks(0, 4)).toBe(0);
  });

  it("prices by period and quantity", () => {
    expect(displayPackPriceCents("monthly")).toBe(2900);
    expect(displayPackPriceCents("annual", 3)).toBe(87000);
  });
});

describe("extra Displays (owner decisions, Bruno, 2026-12-04)", () => {
  it("includes one Display in Workspace and sells up to five in all", () => {
    expect(DISPLAY_PACK_BASE_ALLOWANCE).toBe(1);
    expect(DISPLAY_SELF_SERVE_MAX_TOTAL).toBe(5);
    expect(EXTRA_DISPLAY_MAX_QUANTITY).toBe(4);
  });
  it("prices every extra Display at $10 a month, $100 a year", () => {
    expect(EXTRA_DISPLAY_MONTHLY_PRICE_CENTS).toBe(1000);
    expect(EXTRA_DISPLAY_ANNUAL_PRICE_CENTS).toBe(EXTRA_DISPLAY_MONTHLY_PRICE_CENTS * 10);
    expect(extraDisplayPriceCents("monthly", 1)).toBe(1000);
    expect(extraDisplayPriceCents("monthly", 4)).toBe(4000);
    expect(extraDisplayPriceCents("annual", 4)).toBe(40000);
    expect(extraDisplayPriceCents("monthly", 80)).toBe(4000);
  });
  it("adds to Workspace's allowance, and still counts packs sold before", () => {
    expect(applyExtraDisplays(1, 3)).toBe(4);
    expect(applyExtraDisplays(1, 50)).toBe(51);
    // Counted up to the hard ceiling: Displays bought under a Display grant
    // keep counting after the grant is lowered or revoked.
    expect(applyExtraDisplays(1, 99)).toBe(100);
    expect(applyExtraDisplays(1, 900)).toBe(1 + EXTRA_DISPLAY_HARD_MAX_TOTAL);
    expect(applyExtraDisplays(-1, 3)).toBe(-1);
    expect(applyExtraDisplays(0, 3)).toBe(0);
  });
});
