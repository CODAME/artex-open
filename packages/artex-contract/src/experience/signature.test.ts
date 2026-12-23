import { describe, expect, it } from "vitest";
import {
  createExperienceSpec,
  decodeExperienceFragment,
  encodeExperienceFragment,
  experienceAccent,
  experienceContrast,
  experienceInkOn,
  experienceRoom,
  proposeFromIntent,
  switchExperiencePattern,
  validateExperienceSpec,
  type ExperienceRoom,
  type ExperienceSpec,
} from "./index";

const base = (): ExperienceSpec => createExperienceSpec("story", [{ kind: "org-collection", orgSlug: "an-org", slug: "c1" }]);
const fallback: ExperienceRoom = { ground: "#0d1018", ink: "ink", dim: "dim", line: "line", dark: true };
const paths = (spec: unknown) => {
  const v = validateExperienceSpec(spec);
  return v.valid ? [] : v.errors.map((e) => e.path);
};

describe("the maker's signature", () => {
  it("a spec without a signature or opening is still valid: both are optional", () => {
    expect(validateExperienceSpec(base()).valid).toBe(true);
  });

  it("takes colours as #rrggbb or null, and nothing a stylesheet could read as more", () => {
    const withSig = (signature: unknown) => ({ ...base(), style: { ...base().style, signature } });
    expect(paths(withSig({ ground: "#1a2b3c", accent: null }))).toEqual([]);
    expect(paths(withSig({ ground: "red", accent: null }))).toEqual(["style.signature.ground"]);
    expect(paths(withSig({ ground: null, accent: "#fff" }))).toEqual(["style.signature.accent"]);
    expect(paths(withSig({ ground: null, accent: "url(https://x.example/a.png)" }))).toEqual(["style.signature.accent"]);
    expect(paths(withSig({ ground: null, accent: null, font: "x" }))).toEqual(["style.signature.font"]);
    expect(paths(withSig({ ground: null }))).toEqual(["style.signature.accent"]);
  });

  it("ink always reads on the ground, light or dark, at 4.5:1 or better", () => {
    for (const ground of ["#000000", "#ffffff", "#777777", "#ff0000", "#00ff00", "#0000ff", "#f4efe6", "#808000", "#ff00ff"]) {
      expect(experienceContrast(ground, experienceInkOn(ground))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("no ground keeps the atmosphere's room; a ground makes its own, dark or light", () => {
    expect(experienceRoom(undefined, fallback)).toBe(fallback);
    expect(experienceRoom({ ground: null, accent: "#ff0000" }, fallback)).toBe(fallback);
    expect(experienceRoom({ ground: "#f6e7d0", accent: null }, fallback)).toMatchObject({ ground: "#f6e7d0", dark: false });
    expect(experienceRoom({ ground: "#20103a", accent: null }, fallback)).toMatchObject({ ground: "#20103a", dark: true });
  });

  it("an accent that would vanish into the ground gives way to the room's ink", () => {
    expect(experienceAccent(undefined, "#000000")).toBeNull();
    expect(experienceAccent({ ground: null, accent: "#ff5533" }, "#0d1018")).toEqual({ accent: "#ff5533", onAccent: "#000000" });
    const hidden = experienceAccent({ ground: null, accent: "#0e1119" }, "#0d1018");
    expect(hidden).toEqual({ accent: "#ffffff", onAccent: "#000000" });
  });
});

describe("the maker's opening words", () => {
  const withOpening = (opening: unknown) => ({ ...base(), opening });

  it("takes plain words and a name", () => {
    expect(paths(withOpening({ statement: "Ten years of looking at water.", signedBy: "A. Maker" }))).toEqual([]);
    expect(paths(withOpening({ statement: "", signedBy: "" }))).toEqual([]);
  });

  it("refuses markup, an address, extra fields and words that run long", () => {
    expect(paths(withOpening({ statement: "<b>hi</b>", signedBy: "" }))).toEqual(["opening.statement"]);
    expect(paths(withOpening({ statement: "write to me@studio.example", signedBy: "" }))).toEqual(["opening.statement"]);
    expect(paths(withOpening({ statement: "", signedBy: "me@studio.example" }))).toEqual(["opening.signedBy"]);
    expect(paths(withOpening({ statement: "x".repeat(401), signedBy: "" }))).toEqual(["opening.statement"]);
    expect(paths(withOpening({ statement: "", signedBy: "", link: "x" }))).toEqual(["opening.link"]);
  });

  it("travels in a share link and survives a change of pattern", () => {
    const spec: ExperienceSpec = {
      ...base(),
      opening: { statement: "Made slowly.", signedBy: "A. Maker" },
      style: { ...base().style, typography: "poster", signature: { ground: "#101820", accent: "#fee715" } },
    };
    const back = decodeExperienceFragment(`#${encodeExperienceFragment(spec) ?? ""}`);
    expect(back.valid && back.spec.opening).toEqual(spec.opening);
    expect(back.valid && back.spec.style.signature).toEqual(spec.style.signature);
    const switched = switchExperiencePattern(spec, "immersion");
    expect(switched.opening).toEqual(spec.opening);
    expect(switched.style.signature).toEqual(spec.style.signature);
    expect(validateExperienceSpec(switched).valid).toBe(true);
  });
});

describe("type voices", () => {
  it("serif and poster are valid, and the planner knows their words", () => {
    expect(validateExperienceSpec({ ...base(), style: { ...base().style, typography: "serif" } }).valid).toBe(true);
    expect(proposeFromIntent(base(), "a classic, bookish feel").proposed.style.typography).toBe("serif");
    expect(proposeFromIntent(base(), "make it a loud poster").proposed.style.typography).toBe("poster");
  });
});

describe("the opening words' checks", () => {
  const withOpening = (statement: string) => ({
    ...createExperienceSpec("story", [{ kind: "collection" as const, slug: "c1" }], "Tides"),
    opening: { statement, signedBy: "A. Maker" },
  });

  it("refuses a link, as the field says", () => {
    for (const text of ["See https://example.test/me", "more at www.example.test", "example.test/x", "see //example.test", "mailto:me", "ftp://example.test"]) {
      const result = validateExperienceSpec(withOpening(text));
      expect(result.errors.map((e) => e.message)).toContain("must not carry a link");
    }
    for (const text of ["Made slowly, by hand.", "Ink and/or light. Vol. 2/3, 16:9."]) expect(validateExperienceSpec(withOpening(text)).valid, text).toBe(true);
  });

  it("reads a long run of spaces after an angle bracket once, in any text field", () => {
    const spaced = `<${" ".repeat(1_000_000)}`;
    const started = Date.now();
    const spec = { ...createExperienceSpec("story", [{ kind: "collection" as const, slug: "c1" }], "Tides"), description: spaced };
    expect(validateExperienceSpec(spec).errors.map((e) => e.path)).toEqual(["description"]);
    // And within the length, the pattern itself is linear.
    expect(validateExperienceSpec({ ...spec, description: `<${" ".repeat(590)}` }).valid).toBe(true);
    expect(validateExperienceSpec({ ...spec, description: "< / b>" }).valid).toBe(false);
    expect(Date.now() - started).toBeLessThan(500);
  });

  it("refuses very long text at once, without searching it", () => {
    // A megabyte with no space and no address: the slowest input for the address pattern.
    const started = Date.now();
    const result = validateExperienceSpec(withOpening("a".repeat(1_000_000)));
    expect(result.valid).toBe(false);
    expect(result.errors.map((e) => e.path)).toEqual(["opening.statement"]);
    expect(Date.now() - started).toBeLessThan(500);
  });
});
