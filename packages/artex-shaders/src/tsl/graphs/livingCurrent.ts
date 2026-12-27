/**
 * Current: the picture carried by water.
 *
 * Two images remember the frame before. The first is the water: its velocity,
 * carried along by itself, and the pressure that keeps it from piling up. The
 * second is how far each part of the picture has been carried. The picture is
 * always read from the artwork through that second image, never from its own
 * last frame, so it bends for hours without ever losing sharpness, and it
 * always finds its way back. `limit` is the artist's hard stop.
 */
import { Fn, add, clamp, div, exp, float, length, max, min, mix, mul, normalize, dot, pow, smoothstep, sub, uv, vec2, vec3, vec4 } from "three/tsl";
import type { TslGraphEntry, TslGraphFactory } from "@artex/contract/tsl";
import { curl, frameAspect, gridFor, paramReader, pictureReader, pictureRim, visitor, type FloatNode, type Vec2Node } from "../helpers/living";
import { CURRENT_TSL_SCRIPT_ID } from "../scriptIds";

const WATER_CELLS = 40_000;

const currentFactory: TslGraphFactory = (inputs) => {
  const param = paramReader(inputs, CURRENT_TSL_SCRIPT_ID);
  const picture = pictureReader(inputs);
  const { time, frameDelta } = inputs;
  const aspect = frameAspect(inputs);
  const guest = visitor(inputs);
  const grid = (): [number, number] => gridFor(inputs, WATER_CELLS);
  // One cell of the water, as a uv: the same square cells `gridFor` lays out.
  const cell = div(vec2(1, 1), mul(aspect, div(WATER_CELLS, aspect.x).sqrt())) as unknown as Vec2Node;

  // Red, green: velocity in frame heights a second. Blue: pressure.
  const water = inputs.buffer({ size: grid }, (previous) => Fn(() => {
    const p = uv();
    const read = (at: Vec2Node) => previous.sample(at).level(float(0));
    const here = read(p).toVar();
    const carried = read(sub(p, div(mul(here.xy, frameDelta), aspect))).toVar();
    const left = read(sub(p, vec2(cell.x, 0))).toVar();
    const right = read(add(p, vec2(cell.x, 0))).toVar();
    const up = read(sub(p, vec2(0, cell.y))).toVar();
    const down = read(add(p, vec2(0, cell.y))).toVar();

    // One step of pressure a frame, starting from the last: enough, because
    // the stirring below hardly piles water up to begin with.
    const spread = mul(add(sub(right.x, left.x), sub(down.y, up.y)), 0.5);
    const pressure = mul(sub(add(add(left.z, right.z), add(up.z, down.z)), spread), 0.25);
    const velocity = sub(carried.xy, mul(vec2(sub(right.z, left.z), sub(down.z, up.z)), 0.5)).toVar();

    const at = mul(p, aspect).toVar();
    const size = mix(float(1.4), float(6.5), param("scale"));
    const loud = mul(inputs.liveUniform("uAudioLevel"), param("sound"));
    const pulse = mul(inputs.liveUniform("uBassLevel"), param("sound"));
    const stir = curl(add(mul(at, size), vec2(mul(time, 0.07), mul(time, -0.05))));
    velocity.addAssign(mul(stir, mul(mul(param("flow"), add(add(0.42, loud), mul(pulse, 1.5))), frameDelta)));

    // A visitor turns the water around them.
    const from = sub(at, mul(guest.at, aspect)).toVar();
    const near = exp(mul(dot(from, from), -22));
    velocity.addAssign(mul(vec2(from.y.negate(), from.x), mul(mul(near, mul(guest.presence, param("visitor"))), mul(frameDelta, 9))));

    velocity.mulAssign(exp(mul(frameDelta, -0.9)));
    // Still water at the picture's edge, so nothing is drawn in from outside it.
    const rim = pictureRim(inputs, p, 0.05);
    return vec4(mul(clamp(velocity, -1.5, 1.5), rim), clamp(pressure, -2, 2), 1);
  })());

  // Red, green: where this part of the picture came from, as a uv offset.
  const carriedFrom = inputs.buffer({ scale: 0.5 }, (previous) => Fn(() => {
    const p = uv();
    const moved = div(mul(water.sample(p).xy, frameDelta), aspect).toVar();
    const offset = sub(previous.sample(sub(p, moved)).level(float(0)).xy, moved).toVar();
    offset.mulAssign(exp(mul(frameDelta, mul(mix(float(0.05), float(2.6), mul(param("settle"), param("settle"))), -1))));
    const distance = length(mul(offset, aspect));
    const most = mul(param("limit"), 0.35);
    offset.mulAssign(mul(min(1, div(most, max(distance, 0.0001))), pictureRim(inputs, p, 0.02)));
    return vec4(offset, 0, 1);
  })());

  return Fn(() => {
    const p = uv();
    const e = div(3, inputs.resolution) as unknown as Vec2Node;
    const offset = carriedFrom.sample(p).xy.toVar();
    const height = (at: Vec2Node): FloatNode => length(mul(carriedFrom.sample(at).xy, aspect));
    const normal = normalize(vec3(
      mul(sub(height(sub(p, vec2(e.x, 0))), height(add(p, vec2(e.x, 0)))), 16),
      mul(sub(height(sub(p, vec2(0, e.y))), height(add(p, vec2(0, e.y)))), 16),
      1,
    ));
    const facing = dot(normal, normalize(vec3(-0.45, -0.6, 0.9)));
    const wet = mul(smoothstep(0.002, 0.05, length(mul(offset, aspect))), param("sheen"));
    const color = picture(add(p, offset), p).toVar();
    const shaded = mul(color.rgb, mix(float(1), clamp(add(0.42, mul(facing, 0.78)), 0.5, 1.3), wet));
    const glint = mul(mul(pow(max(facing, 0), 60), wet), mul(0.22, color.a));
    return vec4(add(shaded, mul(vec3(1, 0.97, 0.9), glint)), color.a);
  })();
};

export const CURRENT_TSL_GRAPH: TslGraphEntry = {
  id: CURRENT_TSL_SCRIPT_ID,
  label: "Current",
  description: "The picture carried by slow water that always brings it back.",
  tags: ["webgpu", "tsl", "artwork", "fluid", "simulation", "living"],
  factory: currentFactory,
};
