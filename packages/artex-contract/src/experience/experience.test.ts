import { describe, expect, it } from "vitest";
import { EXPERIENCE_LIMITS } from "./validate";
import {
  EXPERIENCE_LAB_PRESETS,
  EXPERIENCE_PATTERNS,
  applyExperienceRules,
  buildExperienceGraph,
  composeMoments,
  createExperienceSpec,
  decodeExperienceFragment,
  diffExperienceSpecs,
  effectiveMotion,
  encodeExperienceFragment,
  layoutConstellation,
  parseExperienceSpec,
  proposeFromIntent,
  selectExperienceWorks,
  serializeExperienceSpec,
  switchExperiencePattern,
  validateExperienceSpec,
  type ExperienceSpec,
  type ExperienceWork,
} from "./index";

const work = (slug: string, over: Partial<ExperienceWork> = {}): ExperienceWork => ({
  slug,
  title: slug,
  artistNames: ["A"],
  artistId: "artist-a",
  imageUrl: `https://img.example/${slug}.jpg`,
  aspect: 1,
  contentType: "print",
  year: null,
  collectionSlugs: [],
  keywords: [],
  palette: [],
  ...over,
});

const baseSpec = (): ExperienceSpec => createExperienceSpec("story", [{ kind: "collection", slug: "c1" }]);

describe("patterns and presets", () => {
  it.each(EXPERIENCE_PATTERNS.map((p) => p.id))("%s creates a valid spec", (id) => {
    const r = validateExperienceSpec(createExperienceSpec(id, [{ kind: "collection", slug: "c1" }]));
    expect(r.errors).toEqual([]);
  });

  it.each(EXPERIENCE_LAB_PRESETS.map((p) => [p.id, p] as const))("Lab preset %s builds a valid spec", (_id, preset) => {
    const spec = preset.build([{ kind: "org-collection", orgSlug: "some-org", slug: "c2" }]);
    expect(validateExperienceSpec(spec).errors).toEqual([]);
    expect(spec.intent).toBe(preset.prompt);
  });

  it("Between Worlds carries the brief's configuration", () => {
    const spec = EXPERIENCE_LAB_PRESETS[0].build([{ kind: "org-collection", orgSlug: "some-org", slug: "c2" }]);
    expect(spec.pattern).toBe("story");
    expect(spec.style).toMatchObject({ atmosphere: "atmospheric", motion: 35, density: 45, palette: "artwork" });
    expect(spec.navigation.mode).toBe("free");
    expect(spec.sound.mode).toBe("opt-in");
    expect(spec.relationships.kinds).toEqual(["visual", "emotional"]);
    expect(spec.composition.kind).toBe("generative-editorial");
  });

  it("switching pattern keeps content, words and rules", () => {
    const spec = baseSpec();
    spec.narratives = [{ workSlug: "w1", text: "hello", approvedByArtist: true }];
    spec.title = "Mine";
    const next = switchExperiencePattern(spec, "immersion");
    expect(next.pattern).toBe("immersion");
    expect(next.sources).toEqual(spec.sources);
    expect(next.narratives).toEqual(spec.narratives);
    expect(next.title).toBe("Mine");
    expect(next.navigation.mode).toBe("autoplay");
  });
});

describe("validateExperienceSpec", () => {
  it("takes exactly one collection or event, an artist's or an org's, and nothing else", () => {
    const spec = baseSpec();
    expect(validateExperienceSpec({ ...spec, sources: [{ kind: "org-collection", orgSlug: "an-org", slug: "vol-8" }] }).valid).toBe(true);
    expect(validateExperienceSpec({ ...spec, sources: [{ kind: "artist-event", artistSlug: "mira", slug: "open-studio" }] }).valid).toBe(true);
    expect(validateExperienceSpec({ ...spec, sources: [{ kind: "artist-event", orgSlug: "an-org", slug: "vol-8" }] }).valid).toBe(false);
    expect(validateExperienceSpec({ ...spec, sources: [] }).errors[0]?.path).toBe("sources");
    expect(validateExperienceSpec({ ...spec, sources: [...spec.sources, ...spec.sources] }).valid).toBe(false);
    const portfolio = validateExperienceSpec({ ...spec, sources: [{ kind: "artist", artistId: "someone" }] });
    expect(portfolio.errors[0]?.path).toBe("sources[0].kind");
    const event = validateExperienceSpec({ ...spec, sources: [{ kind: "org-collection", orgSlug: "an-org" }] });
    expect(event.valid).toBe(false);
  });

  it("rejects unknown keys at any depth", () => {
    const spec = baseSpec() as unknown as Record<string, unknown>;
    const r1 = validateExperienceSpec({ ...spec, onLoad: "alert(1)" });
    expect(r1.valid).toBe(false);
    expect(r1.errors[0]?.path).toBe("onLoad");
    const r2 = validateExperienceSpec({ ...spec, style: { ...(spec.style as object), css: "body{}" } });
    expect(r2.errors.map((e) => e.path)).toContain("style.css");
  });

  it("refuses over-length text without running the markup pattern on it", () => {
    // The pattern backtracks: "<" and 100,000 spaces took it 12 seconds. That
    // the length is the only issue, on text that is also markup, shows it is skipped.
    for (const field of ["title", "description", "intent"] as const) {
      const spec = baseSpec();
      spec[field] = `<b>${" ".repeat(EXPERIENCE_LIMITS.intentMax)}`;
      const result = validateExperienceSpec(spec);
      expect(result.errors.map((issue) => issue.path)).toEqual([field]);
      expect(result.errors[0].message).toContain("at most");
    }
  });

  it("refuses an over-length list without checking its entries", () => {
    const lists = {
      rules: EXPERIENCE_LIMITS.rulesMax,
      narratives: EXPERIENCE_LIMITS.narrativesMax,
      sources: EXPERIENCE_LIMITS.sourcesMax,
    };
    for (const [field, max] of Object.entries(lists)) {
      const spec = { ...baseSpec(), [field]: Array.from({ length: max + 1 }, () => ({})) };
      expect(validateExperienceSpec(spec).errors).toEqual([{ path: field, message: `must have at most ${max} entries` }]);
    }
  });

  it("reports a bounded number of issues", () => {
    const junk = Object.fromEntries(Array.from({ length: 1000 }, (_, i) => [`junk${i}`, 0]));
    const result = validateExperienceSpec({ ...baseSpec(), ...junk });
    expect(result.valid).toBe(false);
    expect(result.errors).toHaveLength(EXPERIENCE_LIMITS.issuesMax);
  });

  it("cuts a long unknown key in the issue it reports, at any depth", () => {
    const key = "k".repeat(100_000);
    const spec = baseSpec();
    const result = validateExperienceSpec({ ...spec, [key]: 0, style: { ...spec.style, [key]: 0 } });
    expect(result.valid).toBe(false);
    const cut = (path: string) => `${path.slice(0, EXPERIENCE_LIMITS.issuePathMax)}…`;
    expect(result.errors.map((e) => e.path)).toEqual([cut(key), cut(`style.${key}`)]);
  });

  it("rejects markup and links in plain text", () => {
    const spec = baseSpec();
    spec.title = "<script>alert(1)</script>";
    expect(validateExperienceSpec(spec).errors[0]?.path).toBe("title");
    spec.title = "ok";
    spec.description = "see javascript:alert(1)";
    expect(validateExperienceSpec(spec).errors[0]?.path).toBe("description");
  });

  it("rejects a URL where a slug belongs", () => {
    const spec = baseSpec();
    spec.sources = [{ kind: "collection", slug: "https://evil.example/x" }];
    expect(validateExperienceSpec(spec).errors[0]?.path).toBe("sources[0].slug");
  });

  it("refuses a sound URL: only ambient keys", () => {
    const spec = baseSpec() as unknown as { sound: unknown };
    spec.sound = { mode: "opt-in", source: { kind: "url", url: "https://x/a.mp3" }, volume: 10 };
    expect(validateExperienceSpec(spec).valid).toBe(false);
  });

  it("refuses a work as the soundtrack, which no player can play yet", () => {
    const spec = baseSpec() as unknown as { sound: unknown };
    spec.sound = { mode: "opt-in", source: { kind: "work", slug: "a-song" }, volume: 40 };
    expect(validateExperienceSpec(spec).errors.map((e) => e.path)).toContain("sound.source");
  });

  it("refuses a rule that sets a path outside the closed list", () => {
    const spec = baseSpec() as unknown as { rules: unknown[] };
    spec.rules = [{ id: "r", label: "r", when: { input: "idle-seconds", op: "gt", value: 5 }, then: { set: "sources", value: 1 } }];
    expect(validateExperienceSpec(spec).errors.map((e) => e.path)).toContain("rules[0].then.set");
  });

  it("requires a fixed selection to name its works, and at least one source", () => {
    const spec = baseSpec();
    spec.selection = { ...spec.selection, mode: "fixed", workSlugs: [] };
    spec.sources = [];
    const paths = validateExperienceSpec(spec).errors.map((e) => e.path);
    expect(paths).toContain("selection.workSlugs");
    expect(paths).toContain("sources");
  });

  it("keeps reduced motion and the conventional view non-optional", () => {
    const spec = baseSpec() as unknown as { accessibility: unknown };
    spec.accessibility = { respectReducedMotion: false, conventionalView: true };
    expect(validateExperienceSpec(spec).valid).toBe(false);
  });

  it("round-trips through the portable JSON form", () => {
    const spec = baseSpec();
    const r = parseExperienceSpec(serializeExperienceSpec(spec));
    expect(r.valid && r.spec).toEqual(spec);
    expect(parseExperienceSpec("{nope").valid).toBe(false);
  });
});

describe("selection and composition", () => {
  const works = ["a", "b", "c", "d", "e"].map((s) => work(s));

  it("a fixed selection keeps its order and drops works that are no longer public", () => {
    const spec = baseSpec();
    spec.selection = { mode: "fixed", workSlugs: ["c", "gone", "a"], limit: 10, order: "source" };
    expect(selectExperienceWorks(spec, works).map((w) => w.slug)).toEqual(["c", "a"]);
  });

  it("a fixed selection plays a repeated work once, at its first place", () => {
    const spec = baseSpec();
    spec.selection = { mode: "fixed", workSlugs: ["b", "a", "b", "a"], limit: 10, order: "source" };
    expect(selectExperienceWorks(spec, works).map((w) => w.slug)).toEqual(["b", "a"]);
  });

  it("refuses a fixed selection that names a work twice", () => {
    const spec = baseSpec();
    spec.selection = { mode: "fixed", workSlugs: ["a", "a", "b"], limit: 10, order: "source" };
    expect(validateExperienceSpec(spec).errors.map((e) => e.path)).toEqual(["selection.workSlugs[1]"]);
  });

  it("a seeded order is reproducible and differs by seed", () => {
    const spec = baseSpec();
    spec.selection.order = "seeded";
    const one = selectExperienceWorks(spec, works).map((w) => w.slug);
    expect(selectExperienceWorks(spec, works).map((w) => w.slug)).toEqual(one);
    spec.composition.seed = 999;
    expect(selectExperienceWorks(spec, works).map((w) => w.slug)).not.toEqual(one);
  });

  it("honours the limit and removes duplicate works", () => {
    const spec = baseSpec();
    spec.selection.limit = 2;
    expect(selectExperienceWorks(spec, [works[0], works[0], works[1], works[2]]).map((w) => w.slug)).toEqual(["a", "b"]);
  });

  it("shows only narratives the artist approved, and never opens or ends on silence", () => {
    const spec = baseSpec();
    spec.composition.silence = 100;
    spec.narratives = [
      { workSlug: "a", text: "approved", approvedByArtist: true },
      { workSlug: "b", text: "not yet", approvedByArtist: false },
    ];
    const moments = composeMoments(spec, works);
    expect(moments[0]).toMatchObject({ kind: "work", narrative: "approved" });
    expect(moments.find((m) => m.kind === "work" && m.work.slug === "b")).toMatchObject({ narrative: null });
    expect(moments.at(-1)?.kind).toBe("work");
    for (let i = 1; i < moments.length; i += 1) {
      expect(moments[i].kind === "silence" && moments[i - 1].kind === "silence").toBe(false);
    }
  });
});

describe("relationships and layout", () => {
  const red = work("red", { palette: ["#cc2222", "#aa1111"], keywords: ["fire", "body"] });
  const red2 = work("red2", { palette: ["#dd3322"], keywords: ["fire"] });
  const blue = work("blue", { palette: ["#1133cc"], keywords: ["water"], artistNames: ["B"], artistId: "artist-b" });

  it("links visually close works and not distant ones", () => {
    const edges = buildExperienceGraph([red, red2, blue], ["visual"], { crossArtist: true });
    expect(edges.some((e) => e.from === "red" && e.to === "red2")).toBe(true);
    const close = edges.find((e) => e.from === "red" && e.to === "red2");
    expect(edges.find((e) => e.to === "blue" || e.from === "blue")?.strength ?? 0).toBeLessThan(close?.strength ?? 0);
  });

  it("crossArtist false never connects two artists", () => {
    const edges = buildExperienceGraph([red, red2, blue], ["visual", "semantic"], { crossArtist: false });
    expect(edges.every((e) => e.from !== "blue" && e.to !== "blue")).toBe(true);
  });

  it("prefers a supplied visual measure (Art Finds Art) over palette distance", () => {
    const edges = buildExperienceGraph([red, blue], ["visual"], { crossArtist: true, visualSimilarity: () => 0.99 });
    expect(edges[0]?.strength).toBe(0.99);
  });

  it("lays every work out on screen, deterministically", () => {
    const works = [red, red2, blue];
    const edges = buildExperienceGraph(works, ["visual"], { crossArtist: true });
    const a = layoutConstellation(works, edges, 5);
    expect(layoutConstellation(works, edges, 5)).toEqual(a);
    for (const p of a) {
      expect(p.x).toBeGreaterThanOrEqual(0.1 - 1e-9);
      expect(p.x).toBeLessThanOrEqual(0.9 + 1e-9);
    }
  });

  it("spreads a sky across the field, keeps works apart, and leaves unrelated works in it", () => {
    const works = Array.from({ length: 12 }, (_, i) => ({ ...(i < 4 ? red : blue), slug: `w${String(i)}`, artistSlugs: [`a${String(i)}`] }));
    const edges = buildExperienceGraph(works.slice(0, 4), ["visual"], { crossArtist: true });
    const sky = layoutConstellation(works, edges, 11);
    const xs = sky.map((p) => p.x);
    const ys = sky.map((p) => p.y);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.7);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(0.6);
    // Each half of the field holds at least a third of the works.
    expect(xs.filter((x) => x > 0.5).length).toBeGreaterThanOrEqual(4);
    expect(xs.filter((x) => x < 0.5).length).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < sky.length; i += 1) {
      for (let j = i + 1; j < sky.length; j += 1) {
        expect(Math.hypot(sky[i].x - sky[j].x, sky[i].y - sky[j].y)).toBeGreaterThan(0.12);
      }
    }
  });

  it("shapes the sky to a tall screen, so a phone keeps works apart", () => {
    const works = Array.from({ length: 11 }, (_, i) => ({ ...blue, slug: `p${String(i)}`, artistSlugs: [`a${String(i)}`] }));
    const aspect = 390 / 780;
    const sky = layoutConstellation(works, [], 3, 220, aspect);
    // In screen units (width 1, height 1/aspect), no two works sit closer than a quarter width.
    for (let i = 0; i < sky.length; i += 1) {
      for (let j = i + 1; j < sky.length; j += 1) {
        expect(Math.hypot(sky[i].x - sky[j].x, (sky[i].y - sky[j].y) / aspect)).toBeGreaterThan(0.25);
      }
    }
  });
});

describe("Constellation on a phone (#8236)", () => {
  // Thirty strongly connected works, the densest sky a phone showed overlapping: one colour, one artist.
  const works = Array.from({ length: 30 }, (_, i) => work(`c${String(i)}`, { palette: ["#cc2222", "#aa1111"], keywords: ["fire", "body"] }));
  const edges = buildExperienceGraph(works, ["visual", "artist"], { crossArtist: true });
  // A 316 x 800 px field (a 360px phone's, grown to fit) with 62px boxes.
  const [width, height, box] = [316, 800, 62];
  const aspect = width / height;
  const spacing = box / Math.sqrt(width * height);

  it("keeps every work's box clear of every other on screen", () => {
    const sky = layoutConstellation(works, edges, 7, 220, aspect, spacing);
    for (let i = 0; i < sky.length; i += 1) {
      for (let j = i + 1; j < sky.length; j += 1) {
        const across = Math.abs(sky[i].x - sky[j].x) * width;
        const down = Math.abs(sky[i].y - sky[j].y) * height;
        expect(Math.max(across, down)).toBeGreaterThanOrEqual(box - 0.5);
      }
    }
    for (const p of sky) {
      expect(p.x).toBeGreaterThanOrEqual(0.03 - 1e-9);
      expect(p.x).toBeLessThanOrEqual(0.97 + 1e-9);
      expect(p.y).toBeGreaterThanOrEqual(0.04 - 1e-9);
      expect(p.y).toBeLessThanOrEqual(0.96 + 1e-9);
    }
  });

  it("clears every overlap the pushes leave, on the seeds where they ran out of passes", () => {
    // Forty works of one artist and one colour in a 319 x 663 px field (a 360 x 712 phone at density 45), 50px boxes.
    const many = Array.from({ length: 40 }, (_, i) => work(`m${String(i)}`, { palette: ["#cc2222"] }));
    const links = buildExperienceGraph(many, ["visual", "artist"], { crossArtist: true });
    const [w, h, b] = [319, 663, 50];
    for (const seed of [8, 38, 54]) {
      const sky = layoutConstellation(many, links, seed, 220, w / h, b / Math.sqrt(w * h));
      for (let i = 0; i < sky.length; i += 1) {
        for (let j = i + 1; j < sky.length; j += 1) {
          expect(Math.max(Math.abs(sky[i].x - sky[j].x) * w, Math.abs(sky[i].y - sky[j].y) * h)).toBeGreaterThanOrEqual(b - 0.5);
        }
      }
      for (const p of sky) {
        expect(p.x).toBeGreaterThanOrEqual(0.03 - 1e-9);
        expect(p.x).toBeLessThanOrEqual(0.97 + 1e-9);
        expect(p.y).toBeGreaterThanOrEqual(0.04 - 1e-9);
        expect(p.y).toBeLessThanOrEqual(0.96 + 1e-9);
      }
    }
  });

  it("separates on the field's real proportions when the sky is more than four times taller than wide", () => {
    for (const aspect of [0.15, 0.2, 0.25]) {
      for (const count of [30, 45, 60]) {
        const many = Array.from({ length: count }, (_, i) => work(`t${String(i)}`, { palette: ["#cc2222"] }));
        const links = buildExperienceGraph(many, ["visual", "artist"], { crossArtist: true });
        const [w, h] = [286, 286 / aspect];
        const b = 0.8 * Math.sqrt((0.94 * w * 0.92 * h) / (2.1 * count));
        for (const seed of [9, 22]) {
          const sky = layoutConstellation(many, links, seed, 220, w / h, b / Math.sqrt(w * h));
          for (let i = 0; i < sky.length; i += 1) {
            for (let j = i + 1; j < sky.length; j += 1) {
              expect(Math.max(Math.abs(sky[i].x - sky[j].x) * w, Math.abs(sky[i].y - sky[j].y) * h)).toBeGreaterThanOrEqual(b - 0.5);
            }
          }
        }
      }
    }
  });

  it("is still the same sky for the same seed, and a sky without a screen size is unchanged", () => {
    expect(layoutConstellation(works, edges, 7, 220, aspect, spacing)).toEqual(layoutConstellation(works, edges, 7, 220, aspect, spacing));
    expect(layoutConstellation(works, edges, 7, 220, aspect, undefined)).toEqual(layoutConstellation(works, edges, 7, 220, aspect));
  });
});

describe("rules and reduced motion", () => {
  it("applies a matching rule and only its closed path", () => {
    const spec = createExperienceSpec("immersion", [{ kind: "org-collection", orgSlug: "some-org", slug: "c2" }]);
    expect(applyExperienceRules(spec, { "time-of-day": 23 }).style.motion).toBe(25);
    expect(applyExperienceRules(spec, { "time-of-day": 12 }).style.motion).toBe(spec.style.motion);
    expect(applyExperienceRules(spec, {}).style.motion).toBe(spec.style.motion);
  });

  it("reduced motion always wins", () => {
    expect(effectiveMotion(baseSpec(), true)).toBe(0);
    expect(effectiveMotion(baseSpec(), false)).toBe(35);
  });
});

describe("Imagine: intent to a proposed change", () => {
  it("reads the Between Worlds prompt as a calm, dreamlike story with emotional links", () => {
    const spec = createExperienceSpec("immersion", [{ kind: "org-collection", orgSlug: "some-org", slug: "c2" }]);
    const p = proposeFromIntent(spec, EXPERIENCE_LAB_PRESETS[0].prompt);
    expect(p.proposed.pattern).toBe("story");
    expect(p.proposed.style.atmosphere).toBe("atmospheric");
    expect(p.proposed.relationships.kinds).toEqual(expect.arrayContaining(["visual", "emotional"]));
    expect(p.changes.length).toBeGreaterThan(0);
    expect(p.reasons.some((r) => r.includes("journey"))).toBe(true);
  });

  it("never mutates the spec it was given", () => {
    const spec = baseSpec();
    const before = JSON.stringify(spec);
    proposeFromIntent(spec, "calmer, darker, no sound");
    expect(JSON.stringify(spec)).toBe(before);
  });

  it("'no sound' turns sound off rather than on", () => {
    expect(proposeFromIntent(baseSpec(), "no sound please").proposed.sound.mode).toBe("off");
  });

  it("says plainly what it will not do", () => {
    const p = proposeFromIntent(baseSpec(), "generate new images in VR");
    expect(p.unsupported.length).toBe(2);
  });

  it("diffs report the changed leaves", () => {
    const a = baseSpec();
    const b = { ...a, style: { ...a.style, motion: 10 } };
    expect(diffExperienceSpecs(a, b)).toEqual([{ path: "style.motion", before: 35, after: 10 }]);
  });
});

describe("share links", () => {
  it("round-trips a spec through a URL fragment", () => {
    const spec = baseSpec();
    spec.title = "Ünïcode — fine";
    const frag = encodeExperienceFragment(spec);
    expect(frag).not.toBeNull();
    const r = decodeExperienceFragment(`#${frag ?? ""}`);
    expect(r.valid && r.spec).toEqual(spec);
  });

  it("refuses a tampered or empty fragment", () => {
    expect(decodeExperienceFragment("#spec=%%%").valid).toBe(false);
    expect(decodeExperienceFragment("#other=1").valid).toBe(false);
    const evil = btoa(JSON.stringify({ ...baseSpec(), extra: 1 }));
    expect(decodeExperienceFragment(`#spec=${evil}`).valid).toBe(false);
  });

  it("never carries an artist's approval of a narrative (#8233)", () => {
    const spec = baseSpec();
    spec.narratives = [{ workSlug: "a", text: "approved words", approvedByArtist: true }];
    const r = decodeExperienceFragment(`#${encodeExperienceFragment(spec) ?? ""}`);
    expect(r.valid && r.spec.narratives).toEqual([{ ...spec.narratives[0], approvedByArtist: false }]);
    // A link written by hand, or made before the artist withdrew, claims nothing either.
    const forged = btoa(JSON.stringify(spec)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const f = decodeExperienceFragment(`#spec=${forged}`);
    expect(f.valid).toBe(true);
    expect(f.valid && f.spec.narratives.every((n) => !n.approvedByArtist)).toBe(true);
    expect(f.valid && composeMoments(f.spec, [work("a")]).some((m) => m.kind === "work" && m.narrative)).toBe(false);
  });
});
