/**
 * Shared ground for the living systems (Depth, Swarm, Current, Mirror, The day,
 * Finish): reading the picture beneath a pass, finding a visitor, and film
 * colour. All of it works in linear colour and in screen space, where uv runs
 * DOWN from the top-left, as a pass's own `uv()` does.
 */
import { add, clamp, dot, exp, float, max, mix, mul, pow, smoothstep, step, sub, vec2, vec3, vec4 } from "three/tsl";
import type { Node } from "three/webgpu";
import type { TslPassInputs, TslTextureUniform } from "@artex/contract/tsl";
import { defaultTslParams } from "../controls";
import { mapContainedUv } from "./artexImage";
import { valueNoise2D } from "./noise";

export type FloatNode = Node<"float">;
export type Vec2Node = Node<"vec2">;
export type Vec3Node = Node<"vec3">;
export type Vec4Node = Node<"vec4">;

/** A pass's params by name, falling back to the defaults the Studio shows. */
export function paramReader(inputs: TslPassInputs, scriptId: string): (name: string) => FloatNode {
  const defaults = defaultTslParams(scriptId);
  return (name) => {
    if (!(name in defaults)) throw new Error(`${scriptId} has no control named ${name}`);
    return inputs.uniforms.get(name) ?? float(defaults[name]);
  };
}

/** Where a screen point falls on the artwork, contained in the frame, y up as artwork is stored. */
function artworkUv(inputs: TslPassInputs, p: Vec2Node): Vec2Node {
  return mapContainedUv(
    vec2(p.x, sub(1, p.y)),
    inputs.image.sourceResolution,
    inputs.resolution,
    inputs.image.mediaTransform,
  );
}

/** 1 on the artwork, 0 in the bars beside it. */
function inside(at: Vec2Node): FloatNode {
  return mul(mul(step(0, at.x), step(at.x, 1)), mul(step(0, at.y), step(at.y, 1)));
}

/**
 * The picture a pass works on, premultiplied: what the passes before it drew,
 * or the artwork itself for the first pass, transparent outside it.
 *
 * A graph that bends the picture passes the undisturbed point as `place`: the
 * colour comes from `p`, but the picture keeps its own edges, so its border
 * never tears away from the frame or lets the bars in.
 */
export function pictureReader(inputs: TslPassInputs): (p: Vec2Node, place?: Vec2Node) => Vec4Node {
  return (p, place) => {
    const at = artworkUv(inputs, p);
    const art = inputs.source.sample(clamp(at, 0, 1)).level(float(0));
    const below = inputs.prevPass.sample(p).level(float(0));
    const drawn = step(0.001, below.a);
    if (!place) {
      const alpha = mul(art.a, inside(at));
      return mix(vec4(mul(art.rgb, alpha), alpha), below, drawn);
    }
    const held = max(inside(artworkUv(inputs, place)), step(0.001, inputs.prevPass.sample(place).level(float(0)).a));
    return mul(mix(vec4(mul(art.rgb, art.a), art.a), below, drawn), held);
  };
}

/**
 * 0 at the picture's edge, 1 from `width` inside it, for motion that must come
 * to rest before the border. A pass beneath that fills the frame has only the
 * frame's edges.
 */
export function pictureRim(inputs: TslPassInputs, p: Vec2Node, width: number): FloatNode {
  const rim = (q: Vec2Node): FloatNode => mul(
    mul(smoothstep(0, width, q.x), smoothstep(0, width, sub(1, q.x))),
    mul(smoothstep(0, width, q.y), smoothstep(0, width, sub(1, q.y))),
  );
  const drawn = (x: number, y: number): FloatNode => step(0.001, inputs.prevPass.sample(vec2(x, y)).level(float(0)).a);
  const fills = mul(drawn(0.002, 0.5), drawn(0.5, 0.002));
  return mul(rim(p), mix(rim(artworkUv(inputs, p)), 1, fills));
}

/** Leaves everything under 0.7 alone and folds what is brighter in under 1, so light never burns out. */
export function shoulder(rgb: Vec3Node): Vec3Node {
  const over = max(sub(rgb, 0.7), 0);
  return add(sub(rgb, over), mul(sub(1, exp(mul(over, -1 / 0.3))), 0.3));
}

/** The piece's depth map at a screen point, 0 far to 1 near. Meaningless without `depth.present`. */
export function depthMapAt(inputs: TslPassInputs, p: Vec2Node): FloatNode {
  return inputs.depth.texture.sample(clamp(artworkUv(inputs, p), 0, 1)).level(float(0)).r;
}

export function luminance(rgb: Vec3Node): FloatNode {
  return dot(rgb, vec3(0.2126, 0.7152, 0.0722));
}

/** Frame aspect as (width / height, 1): multiply a uv by it to measure in frame heights. */
export function frameAspect(inputs: TslPassInputs): Vec2Node {
  return vec2(inputs.resolution.x.div(max(inputs.resolution.y, 1)), 1);
}

/** Grid size of about `cells` square cells for the frame's shape. */
export function gridFor(inputs: TslPassInputs, cells: number): [number, number] {
  const { x, y } = inputs.resolution.value;
  const aspect = x / Math.max(1, y);
  return [Math.max(2, Math.round(Math.sqrt(cells * aspect))), Math.max(2, Math.round(Math.sqrt(cells / aspect)))];
}

export interface Visitor {
  /** Screen uv: their face while one is seen, else the middle of the frame. */
  at: Vec2Node;
  /** 0..1: a face, or someone close to a proximity sensor. */
  presence: FloatNode;
}

export function visitor(inputs: TslPassInputs): Visitor {
  const { face } = inputs;
  // A camera facing the room sees it reversed: someone at the right of the
  // screen is at the left of its picture.
  const seen = vec2(sub(1, face.center.x), sub(1, face.center.y));
  return {
    at: mix(vec2(0.5, 0.5), seen, face.present),
    presence: max(face.present, inputs.liveUniform("uProximity")),
  };
}

/** A divergence-free drift: the curl of value noise, so it stirs without piling up. */
export function curl(p: Vec2Node): Vec2Node {
  const e = 0.07;
  const dy = sub(valueNoise2D(add(p, vec2(0, e))), valueNoise2D(sub(p, vec2(0, e))));
  const dx = sub(valueNoise2D(add(p, vec2(e, 0))), valueNoise2D(sub(p, vec2(e, 0))));
  return vec2(dy, dx.negate()).div(2 * e);
}

/** Nine taps around a point, a cheap even blur; `radius` is in uv. */
export function tentBlur(image: TslTextureUniform, p: Vec2Node, radius: Vec2Node): Vec4Node {
  let sum: Vec4Node = mul(image.sample(p).level(float(0)), 4);
  for (const [x, y, weight] of TENT) {
    sum = add(sum, mul(image.sample(add(p, mul(vec2(x, y), radius))).level(float(0)), weight));
  }
  return sum.div(16);
}

const TENT: readonly (readonly [number, number, number])[] = [
  [-1, 0, 2], [1, 0, 2], [0, -1, 2], [0, 1, 2],
  [-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 1],
];

/** Warmer above 0, cooler below, brightness held. 0 changes nothing. */
export function warm(rgb: Vec3Node, amount: FloatNode): Vec3Node {
  const tint = vec3(add(1, mul(amount, 0.45)), add(1, mul(amount, 0.06)), sub(1, mul(amount, 0.55)));
  const tinted = mul(rgb, tint) as unknown as Vec3Node;
  return mul(tinted, luminance(rgb).add(1e-4).div(luminance(tinted).add(1e-4)));
}

/** Contrast around a middle grey. 0 changes nothing. */
export function contrast(rgb: Vec3Node, amount: FloatNode): Vec3Node {
  const pivot = 0.18;
  return mul(pow(max(rgb, 0).div(pivot) as unknown as FloatNode, add(1, mul(amount, 0.6))) as unknown as Vec3Node, pivot);
}
