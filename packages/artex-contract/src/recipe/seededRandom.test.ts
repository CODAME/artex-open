import { describe, expect, it } from "vitest";
import { seededRandom } from "./random";

// #8235: `seededRandom` is ARTEX's one seeded generator (mulberry32). The
// ghost-font sandbox and plug-in, the point-cloud sampler, the fracture player
// and the creator's shuffles and drawings all draw from it, and each used to
// carry its own copy. These values were recorded from those copies, edge seeds
// included (each copy read its seed as `seed >>> 0`), so every saved seed
// still reproduces.
describe("seededRandom", () => {
  it.each([
    [1, [0.6270739405881613, 0.002735721180215478, 0.5274470399599522]],
    [42, [0.6011037519201636, 0.44829055899754167, 0.8524657934904099]],
    [2654435761, [0.5464560757391155, 0.45955629041418433, 0.2470416973810643]],
    [0, [0.26642920868471265, 0.0003297457005828619, 0.2232720274478197]],
    [-1, [0.8964226141106337, 0.189478256739676, 0.7156526781618595]],
    [4294967296 + 5, [0.6897749109193683, 0.7727432732935995, 0.21976301027461886]],
    [Number.NaN, [0.26642920868471265, 0.0003297457005828619, 0.2232720274478197]],
    [7.5, [0.011704753153026104, 0.06195825757458806, 0.97690763277933]],
  ])("seed %s yields the recorded sequence", (seed, expected) => {
    const rand = seededRandom(seed);
    expect(expected.map(() => rand())).toEqual(expected);
  });
});
