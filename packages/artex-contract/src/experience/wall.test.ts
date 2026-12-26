import { describe, expect, it } from "vitest";
import {
  EXPERIENCE_PATTERNS,
  carryExperienceVoice,
  createExperienceSpec,
  experienceOpeningHoldMs,
  layoutWall,
  proposeFromIntent,
  switchExperiencePattern,
  validateExperienceSpec,
  type ExperienceWork,
} from "./index";

const work = (slug: string, aspect: number | null): ExperienceWork => ({
  slug,
  title: slug,
  artistNames: [],
  artistId: null,
  imageUrl: null,
  aspect,
  contentType: null,
  year: null,
  collectionSlugs: [],
  keywords: [],
  palette: [],
});
const works = [1.5, 0.7, 1, 2, 0.8, 1.2, 1, 0.6, 1.8].map((a, i) => work(`w${String(i)}`, a));
const length = (row: { aspect: number; gap: number }[]) => row.reduce((sum, item) => sum + item.aspect + item.gap, 0);

describe("the Index and Wall patterns", () => {
  it("every pattern's defaults make a spec the validator accepts", () => {
    for (const pattern of EXPERIENCE_PATTERNS) {
      const spec = createExperienceSpec(pattern.id, [{ kind: "collection", slug: "c1" }]);
      expect(validateExperienceSpec(spec).valid, pattern.id).toBe(true);
    }
    expect(EXPERIENCE_PATTERNS.map((p) => p.id)).toEqual(["story", "constellation", "immersion", "index", "wall", "ribbon", "relief"]);
  });

  it("a switch to either keeps the title, the words and the maker's colours", () => {
    const base = {
      ...createExperienceSpec("story", [{ kind: "collection" as const, slug: "c1" }], "Tides"),
      opening: { statement: "Made slowly.", signedBy: "A. Maker" },
    };
    const signed = { ...base, style: { ...base.style, signature: { ground: "#101820", accent: "#fee715" } } };
    for (const id of ["index", "wall"] as const) {
      const next = switchExperiencePattern(signed, id);
      expect(next.pattern).toBe(id);
      expect(next.title).toBe("Tides");
      expect(next.opening).toEqual(signed.opening);
      expect(next.style.signature).toEqual(signed.style.signature);
      expect(validateExperienceSpec(next).valid).toBe(true);
    }
  });

  it("a screen on a wall, or oil on canvas, is not the Wall pattern", () => {
    const base = createExperienceSpec("story", [{ kind: "collection", slug: "c1" }]);
    expect(proposeFromIntent(base, "something for the wall of our lobby").proposed.pattern).toBe("immersion");
    expect(proposeFromIntent(base, "oil on canvas, calm").proposed.pattern).toBe("story");
    expect(proposeFromIntent(base, "a wall of works to wander").proposed.pattern).toBe("wall");
  });

  it("a preset or a pattern takes the maker's colours and opening words with it, and only those", () => {
    const from = { ...createExperienceSpec("story", [{ kind: "collection" as const, slug: "c1" }], "Tides"), opening: { statement: "Made slowly.", signedBy: "A. Maker" } };
    from.style = { ...from.style, signature: { ground: "#101820", accent: null } };
    const to = createExperienceSpec("immersion", [{ kind: "collection", slug: "c1" }], "Other");
    const carried = carryExperienceVoice(from, to);
    expect(carried.opening).toEqual(from.opening);
    expect(carried.style).toEqual({ ...to.style, signature: from.style.signature });
    expect(carried.title).toBe("Other");
    expect(validateExperienceSpec(carried).valid).toBe(true);
    // Nothing to carry: nothing is added, and what `to` had of its own goes.
    const bare = carryExperienceVoice(to, carried);
    expect("opening" in bare).toBe(false);
    expect("signature" in bare.style).toBe(false);
  });

  it("the opening holds 4.2 s, and up to 10 s more for words to read", () => {
    expect(experienceOpeningHoldMs(undefined)).toBe(4200);
    expect(experienceOpeningHoldMs({ statement: "  ", signedBy: "A" })).toBe(4200);
    expect(experienceOpeningHoldMs({ statement: "x".repeat(100), signedBy: "" })).toBe(10700);
    expect(experienceOpeningHoldMs({ statement: "x".repeat(400), signedBy: "" })).toBe(14200);
  });

  it("the on-device planner knows their words", () => {
    const base = createExperienceSpec("story", [{ kind: "collection", slug: "c1" }]);
    expect(proposeFromIntent(base, "a plain list of the works").proposed.pattern).toBe("index");
    expect(proposeFromIntent(base, "hang them side by side on a wall").proposed.pattern).toBe("wall");
  });
});

describe("the Ribbon and Relief patterns", () => {
  it("the on-device planner knows their words, and not a work's own material", () => {
    const base = createExperienceSpec("story", [{ kind: "collection", slug: "c1" }]);
    expect(proposeFromIntent(base, "all the works on one long ribbon").proposed.pattern).toBe("ribbon");
    expect(proposeFromIntent(base, "dark, lit by the visitor's hand").proposed.pattern).toBe("relief");
    expect(proposeFromIntent(base, "calm, silk ribbon and wire sculptures").proposed.pattern).toBe("story");
    expect(proposeFromIntent(base, "a relief after a loud week, calm").proposed.pattern).toBe("story");
  });
});

describe("layoutWall", () => {
  it("hangs every work once, in rows that end near each other", () => {
    const rows = layoutWall(works, 3, 5);
    expect(rows).toHaveLength(3);
    expect(rows.flat().map((i) => i.work.slug).sort()).toEqual(works.map((w) => w.slug).sort());
    const lengths = rows.map(length);
    expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThan(3);
  });

  it("keeps the collection's order inside each row", () => {
    for (const row of layoutWall(works, 2, 5)) {
      const order = row.map((i) => works.findIndex((w) => w.slug === i.work.slug));
      expect(order).toEqual([...order].sort((a, b) => a - b));
    }
  });

  it("is the same wall for the same seed, and a different hang for another", () => {
    expect(layoutWall(works, 2, 5)).toEqual(layoutWall(works, 2, 5));
    expect(layoutWall(works, 2, 5).flat().map((i) => i.gap)).not.toEqual(layoutWall(works, 2, 6).flat().map((i) => i.gap));
  });

  it("never stretches a work: an unknown or extreme proportion gets a frame the work sits whole inside", () => {
    const rows = layoutWall([work("a", null), work("b", 0), work("c", 40), work("d", 0.01), work("e", Number.NaN)], 1, 1);
    expect(rows[0].map((i) => i.aspect)).toEqual([1, 1, 2.6, 0.4, 1]);
  });

  it("sizes a work once its proportion is known, and leaves every work on its row", () => {
    const unsized = Array.from({ length: 20 }, (_, i) => work(`w${String(i)}`, i % 2 ? 1.5 : null));
    const rowsOf = (hung: ReturnType<typeof layoutWall>) => hung.map((row) => row.map((i) => i.work.slug));
    const before = layoutWall(unsized, 2, 5);
    const after = layoutWall(unsized, 2, 5, (w) => w.aspect ?? (w.slug === "w0" ? 9 : 0.5));
    expect(rowsOf(after)).toEqual(rowsOf(before));
    const seen = new Map(after.flat().map((i) => [i.work.slug, i.aspect]));
    expect([seen.get("w0"), seen.get("w1"), seen.get("w2")]).toEqual([2.6, 1.5, 0.5]);
  });

  it("takes any row count without failing: at least one row, at most four", () => {
    expect(layoutWall(works, 0, 1)).toHaveLength(1);
    expect(layoutWall(works, 99, 1)).toHaveLength(4);
    expect(layoutWall([], 2, 1)).toEqual([[], []]);
  });
});
