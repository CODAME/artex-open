/**
 * Swarm: the picture as a crowd of pieces that leave and find their way home.
 *
 * Each piece remembers where it is and how fast it moves, so a push lasts and
 * the picture heals over seconds. At rest the picture is shown itself, sharp,
 * not a mosaic of it: a piece appears only once it has left, and the place it
 * left fades to a trace.
 */
import { Fn, add, clamp, cos, div, exp, float, fract, length, max, mix, mul, sin, smoothstep, sub, uv, vec2, vec4 } from "three/tsl";
import type { TslGraphEntry, TslGraphFactory } from "@artex/contract/tsl";
import { hash21 } from "../helpers/noise";
import { curl, frameAspect, gridFor, paramReader, pictureReader, visitor, type FloatNode, type Vec2Node } from "../helpers/living";
import { SWARM_TSL_SCRIPT_ID } from "../scriptIds";

const MIN_PIECES = 6_000;
const MAX_PIECES = 160_000;
const DEFAULT_DENSITY = 0.4;

const swarmFactory: TslGraphFactory = (inputs) => {
  const param = paramReader(inputs, SWARM_TSL_SCRIPT_ID);
  const picture = pictureReader(inputs);
  const { time, frameDelta } = inputs;
  const aspect = frameAspect(inputs);
  const guest = visitor(inputs);
  const density = inputs.uniforms.get("density");
  const grid = (): [number, number] => {
    const amount = Math.min(1, Math.max(0, density?.value ?? DEFAULT_DENSITY));
    return gridFor(inputs, MIN_PIECES * (MAX_PIECES / MIN_PIECES) ** amount);
  };
  const reach = add(0.05, mul(param("reach"), 0.3));
  const seedOf = (home: Vec2Node): FloatNode => hash21(mul(home, vec2(911.3, 577.1)));

  // Red, green: how far from home, in frame heights. Blue, alpha: velocity.
  // Distance from home rather than position, because a half float keeps far
  // more detail near zero, and home is where pieces should land exactly.
  const state = inputs.buffer({ size: grid, filter: "nearest" }, (previous) => Fn(() => {
    const home = uv();
    const was = previous.sample(home).level(float(0)).toVar();
    const away = was.xy.toVar();
    const speed = was.zw.toVar();
    const seed = seedOf(home).toVar();
    const at = add(mul(home, aspect), away).toVar();

    const hold = mul(param("form"), param("form"));
    const force = mul(away.negate(), mul(add(0.6, mul(hold, 26)), add(0.6, mul(seed, 0.8)))).toVar();

    const push = (centre: Vec2Node, strength: FloatNode): void => {
      const from = sub(at, mul(centre, aspect)).toVar();
      const distance = length(from).toVar();
      // Each piece shies at its own distance, so an opening frays instead of cutting a ring.
      const shy = add(0.3, fract(mul(seed, 7.31)));
      const near = max(sub(1, div(distance, mul(reach, shy))), 0);
      force.addAssign(mul(div(from, max(distance, 0.001)), mul(mul(near, near), mul(strength, add(3, mul(seed, 9))))));
    };
    const gust = add(0.5, vec2(mul(sin(mul(time, 0.31)), 0.42), mul(sin(add(mul(time, 0.47), 1.3)), 0.36))) as unknown as Vec2Node;
    push(gust, mul(param("breeze"), add(0.55, mul(sin(mul(time, 0.21)), 0.45))));
    push(guest.at, mul(mul(param("visitor"), guest.presence), 2));

    const loose = smoothstep(0, 0.08, length(away));
    const swirl = curl(add(mul(at, 3.1), vec2(mul(seed, 0.7), mul(time, 0.12))));
    force.addAssign(mul(swirl, mul(param("drift"), add(0.05, mul(loose, 4)))));
    const kick = mul(inputs.liveUniform("uBassLevel"), param("sound"));
    force.addAssign(mul(vec2(cos(mul(seed, 40)), sin(mul(seed, 40))), mul(kick, mul(seed, 3.2))));

    speed.assign(mul(add(speed, mul(force, frameDelta)), exp(mul(frameDelta, -2.4))));
    away.addAssign(mul(speed, frameDelta));
    return vec4(clamp(away, -2, 2), clamp(speed, -4, 4));
  })());

  const looseness = (away: Vec2Node): FloatNode => smoothstep(0.004, 0.02, length(away));
  // The same distances, smooth between pieces, so an opening has a soft edge.
  const opening = inputs.buffer({ size: grid }, () => vec4(looseness(state.sample(uv()).xy), 0, 0, 1));

  const pieces = inputs.points(grid, (home) => {
    const now = state.sample(home).level(float(0));
    const away = now.xy;
    const loose = looseness(away);
    const color = picture(home);
    const [columns] = [inputs.resolution.y];
    // One cell in pixels: the grid's cells are square in the frame.
    const cell = mul(columns, cellHeight(inputs, density));
    const energy = clamp(mul(length(now.zw), 0.7), 0, 0.8);
    return {
      position: add(home, div(away, aspect)),
      size: mul(cell, mix(float(1.25), mul(param("size"), add(0.75, mul(seedOf(home), 0.8))), loose)),
      color: vec4(mul(div(color.rgb, max(color.a, 0.001)), add(1, energy)), mul(color.a, loose)),
      roundness: float(1),
    };
  });

  return Fn(() => {
    const p = uv();
    const base = picture(p).toVar();
    const left = opening.sample(p).r;
    const still = mul(base, mix(float(1), param("ghost"), left)).toVar();
    // Bars beside the artwork stay clear; where it stood, its place stays opaque.
    const ground = vec4(still.rgb, base.a);
    const over = pieces.sample(p).toVar();
    return add(over, mul(ground, sub(1, over.a)));
  })();
};

/** A cell's height as a share of the frame's, live with the density slider. */
function cellHeight(inputs: Parameters<TslGraphFactory>[0], density: { value: number } | undefined): FloatNode {
  const amount = clamp(density ? (density as unknown as FloatNode) : float(DEFAULT_DENSITY), 0, 1);
  const count = mul(MIN_PIECES, exp(mul(amount, Math.log(MAX_PIECES / MIN_PIECES))));
  return div(count, div(inputs.resolution.x, inputs.resolution.y)).sqrt().reciprocal();
}

export const SWARM_TSL_GRAPH: TslGraphEntry = {
  id: SWARM_TSL_SCRIPT_ID,
  label: "Swarm",
  description: "The picture breaks into thousands of pieces that remember their way back.",
  tags: ["webgpu", "tsl", "artwork", "particles", "simulation", "living"],
  factory: swarmFactory,
};
