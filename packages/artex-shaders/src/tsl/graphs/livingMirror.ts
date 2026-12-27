/**
 * Mirror: the picture waits behind a veil, and whoever stands before it opens
 * it with their own outline.
 *
 * There is no body-detection model here. The camera (shader channel 1) is
 * compared, on the GPU, with a slow memory of the empty room; what differs is
 * the visitor. So it runs in the frame at no model cost, sees any number of
 * people, and no camera image leaves the graph. The price: someone who stands
 * still for half a minute or so becomes part of the room, a sudden change of
 * light shows until the room is learned again, and whoever is in view as it
 * starts is taken for the room until they move.
 *
 * With no camera the veil opens on its own, slowly, in drifting patches.
 */
import { Fn, abs, add, clamp, div, exp, float, length, max, mix, mul, smoothstep, step, sub, uv, vec2, vec3, vec4 } from "three/tsl";
import type { TslGraphEntry, TslGraphFactory } from "@artex/contract/tsl";
import { valueNoise2D } from "../helpers/noise";
import { curl, frameAspect, gridFor, luminance, paramReader, pictureReader, tentBlur, type Vec2Node, type Vec3Node } from "../helpers/living";
import { MIRROR_TSL_SCRIPT_ID } from "../scriptIds";

const OUTLINE_CELLS = 60_000;
/** Seconds for the room to be learned again. */
const LEARN_SECONDS = 30;
/** Seconds at the start when it learns fast, while the camera finds its exposure. */
const SETTLE_SECONDS = 3;

const mirrorFactory: TslGraphFactory = (inputs) => {
  const param = paramReader(inputs, MIRROR_TSL_SCRIPT_ID);
  const picture = pictureReader(inputs);
  const { time, frameDelta } = inputs;
  const aspect = frameAspect(inputs);
  const camera = inputs.channels.textures[1];
  const cameraSize = inputs.channels.resolutions[1];
  const hasCamera = step(1.5, cameraSize.x);
  const grid = (): [number, number] => gridFor(inputs, OUTLINE_CELLS);
  const cell = div(vec2(1, 1), mul(aspect, div(OUTLINE_CELLS, aspect.x).sqrt())) as unknown as Vec2Node;

  // The camera fills the frame, cropped, so a visitor's outline is never stretched.
  const cameraAt = (p: Vec2Node): Vec3Node => {
    const own = div(cameraSize.x, max(cameraSize.y, 1));
    const crop = vec2(div(aspect.x, own).min(1), div(own, aspect.x).min(1));
    const centred = mul(sub(p, 0.5), crop);
    const across = mul(centred.x, sub(1, mul(param("mirrored"), 2)));
    return camera.sample(vec2(add(0.5, across), sub(0.5, centred.y))).level(float(0)).rgb;
  };

  // The empty room. Alpha is how settled it is: 0 takes the first image whole.
  const room = inputs.buffer({ size: grid }, (previous) => Fn(() => {
    const was = previous.sample(uv()).toVar();
    const now = cameraAt(uv());
    const kept = exp(div(frameDelta, mix(float(-0.4), float(-LEARN_SECONDS), was.a.mul(was.a))));
    const known = step(0.001, was.a);
    const age = clamp(add(was.a, add(0.002, div(frameDelta, SETTLE_SECONDS))), 0, 1);
    return vec4(mix(now, was.rgb, mul(known, kept)), mul(age, hasCamera));
  })());

  const difference = inputs.buffer({ size: grid }, () => Fn(() => {
    const now = cameraAt(uv()).toVar();
    const empty = room.sample(uv()).rgb.toVar();
    // Compare colour more than brightness: a shadow or a lamp changes the second.
    const scale = add(add(luminance(now), luminance(empty)), 0.06);
    const change = div(length(sub(now, empty)), scale);
    const from = mix(float(0.55), float(0.08), param("sensitivity"));
    return vec4(smoothstep(from, add(from, 0.22), change), 0, 0, 1);
  })());
  const outline = inputs.buffer({ size: grid }, () =>
    vec4(smoothstep(0.25, 0.7, tentBlur(difference, uv(), mul(cell, 2)).r), 0, 0, 1));

  // Where someone is or has just been, thinning upward like breath.
  const trace = inputs.buffer({ size: grid }, (previous) => Fn(() => {
    const p = uv();
    const at = mul(p, aspect);
    const rise = add(mul(curl(add(mul(at, 4), mul(time, 0.13))), 0.03), vec2(0, 0.022));
    const was = previous.sample(add(p, div(mul(rise, frameDelta), aspect))).level(float(0)).r;
    const linger = mix(float(3.2), float(0.09), param("linger").sqrt());
    const kept = mul(was, exp(mul(frameDelta, linger.negate())));
    const patches = valueNoise2D(add(mul(at, 2.1), vec2(mul(time, 0.05), mul(time, 0.032))));
    const alone = smoothstep(0.5, 0.78, patches);
    const open = mix(alone, outline.sample(p).r, hasCamera);
    return vec4(max(kept, open), 0, 0, 1);
  })());

  return Fn(() => {
    const p = uv();
    const open = trace.sample(p).r.toVar();
    const e = mul(cell, 1.5) as unknown as Vec2Node;
    const slope = vec2(
      sub(trace.sample(add(p, vec2(e.x, 0))).r, trace.sample(sub(p, vec2(e.x, 0))).r),
      sub(trace.sample(add(p, vec2(0, e.y))).r, trace.sample(sub(p, vec2(0, e.y))).r),
    ).toVar();
    const bent = add(p, mul(slope, mul(param("bend"), 0.09))) as unknown as Vec2Node;
    const live = picture(bent, p).toVar();

    // The veil: the same picture, further off. Softer, darker, less colour.
    let far = vec3(0, 0, 0) as unknown as Vec3Node;
    const taps = 12;
    for (let i = 0; i < taps; i += 1) {
      const angle = i * 2.399963;
      const radius = Math.sqrt((i + 0.5) / taps) * 0.028;
      const shift = div(vec2(Math.cos(angle) * radius, Math.sin(angle) * radius), aspect);
      far = add(far, picture(add(p, mul(shift, param("veil"))), p).rgb);
    }
    const soft = div(far, taps).toVar();
    const grey = mul(mix(vec3(luminance(soft)), soft, 0.35), vec3(0.2, 0.22, 0.29));
    const here = picture(p);
    const veiled = mix(here.rgb, grey, param("veil"));

    const color = mix(veiled, live.rgb, smoothstep(0.05, 0.8, open)).toVar();
    const rim = clamp(mul(length(slope), 1.3), 0, 1);
    color.addAssign(mul(vec3(1, 0.86, 0.7), mul(mul(rim, param("edge")), mul(0.5, live.a))));
    return vec4(max(color, 0), max(here.a, abs(mul(live.a, open))));
  })();
};

export const MIRROR_TSL_GRAPH: TslGraphEntry = {
  id: MIRROR_TSL_SCRIPT_ID,
  label: "Mirror",
  description: "The picture waits behind a veil until someone opens it with their outline.",
  tags: ["webgpu", "tsl", "artwork", "camera", "webcam", "silhouette", "living"],
  factory: mirrorFactory,
};
