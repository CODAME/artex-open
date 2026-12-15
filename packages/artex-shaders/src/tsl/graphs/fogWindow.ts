import { add, float, floor, fract, length, max, mix, mul, smoothstep, sub, uv, vec2, vec3, vec4 } from "three/tsl";
import type { TslGraphEntry } from "@artex/contract/tsl";
import { hash21, hash22, valueNoise2D } from "../helpers/noise";

import { FOG_WINDOW_TSL_SCRIPT_ID } from "../scriptIds";

export const FOG_WINDOW_TSL_GRAPH: TslGraphEntry = {
  id: FOG_WINDOW_TSL_SCRIPT_ID,
  label: "Fog Window",
  description: "Condensation over artwork, cleared by a painted mask.",
  tags: ["artwork", "fog"],
  factory: ({ source, channels, uniforms, resolution }) => {
    const screen = uv();
    const at = vec2(screen.x, sub(1, screen.y));
    const sharp = source.sample(at);
    const radius = uniforms.get("blur") ?? float(20);
    const fog = uniforms.get("fog") ?? float(0.94);
    // Stable variation in the water film lets colour bleed through in places.
    const billows = valueNoise2D(mul(screen, vec2(5, 8)));
    const wisps = valueNoise2D(add(mul(screen, vec2(20, 33)), mul(billows, 3)));
    const film = smoothstep(0.2, 0.83, mix(billows, wisps, 0.38));
    const streak = valueNoise2D(vec2(add(screen.x.mul(58), wisps.mul(2)), screen.y.mul(19)));
    const spread = radius.mul(add(0.62, mul(film, 0.75)));
    const delta = vec2(spread.div(resolution.x), spread.div(resolution.y));
    // A spiral avoids the repeated outlines of a blur with taps in a grid.
    let sum = sharp.rgb.mul(0.35);
    const taps = 24;
    for (let i = 0; i < taps; i += 1) {
      const angle = i * 2.399963;
      const distance = Math.sqrt((i + 0.5) / taps);
      const shift = vec2(Math.cos(angle) * distance, Math.sin(angle) * distance);
      sum = add(sum, source.sample(add(at, mul(shift, delta))).rgb);
    }
    const soft = sum.div(taps + 0.35);
    // Condensation scatters light rather than tinting it: the artwork lifts
    // toward a pale, low-contrast grey, thickest where the film is.
    const scattered = add(mul(soft, 0.82), 0.14);
    const haze = mix(scattered, vec3(0.76, 0.8, 0.83), add(0.12, mul(film, 0.26)));

    // Tiny droplets catch light on one side and bend it away on the other.
    const dropGrid = mul(screen, resolution.div(5));
    const cell = floor(dropGrid);
    const drop = sub(fract(dropGrid), mix(vec2(0.2), vec2(0.8), hash22(cell)));
    const bead = sub(1, smoothstep(0.07, 0.19, length(mul(drop, vec2(1.25, 0.85)))));
    const rim = mul(mul(bead, smoothstep(0.15, 0.8, hash21(cell))), mul(sub(drop.y, 0.025), 0.64));
    // A second, finer field of micro-droplets glints in the light.
    const fineGrid = mul(screen, resolution.div(2.2));
    const fineCell = floor(fineGrid);
    const fineDrop = sub(fract(fineGrid), mix(vec2(0.25), vec2(0.75), hash22(fineCell)));
    const glint = mul(sub(1, smoothstep(0.04, 0.12, length(fineDrop))), mul(smoothstep(0.55, 0.95, hash21(fineCell)), 0.09));
    const grain = mul(sub(hash21(floor(mul(screen, resolution))), 0.5), 0.025);
    const moisture = add(add(add(grain, rim), glint), mul(sub(streak, 0.5), 0.063));
    // The wipe mask is uploaded exactly as the artwork is, so it is read at
    // the same flipped coordinate. Reading it at the raw uv mirrored every
    // wipe top-to-bottom (a stroke near the top cleared the bottom).
    const roughness = valueNoise2D(mul(screen, vec2(110, 150))).sub(0.5);
    const edgeShift = vec2(roughness, streak.sub(0.5)).mul(5.5).div(resolution);
    const residual = channels.textures[1].sample(add(at, edgeShift)).a;
    // Three full passes leave 0.4³ of the condensation. At that point the
    // exposed artwork is completely clear, while feathered edges still fade.
    const coverage = max(0, sub(residual, 0.07)).div(0.93);
    const wetEdge = mul(smoothstep(0.02, 0.2, coverage), sub(1, smoothstep(0.22, 0.66, coverage)));
    const edge = mul(wetEdge, mul(add(0.026, mul(streak, 0.047)), fog));
    const glass = mix(sharp.rgb, add(haze, moisture), mul(coverage, fog));
    return vec4(add(glass, edge), sharp.a);
  },
};
