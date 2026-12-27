/**
 * Finish: glow, halation, grade and grain over whatever is beneath, as the last
 * pass of a stack. With every control at 0 it leaves the picture untouched.
 *
 * The glow is a chain of ever smaller images summed back up, so a wide, soft
 * halo costs about as much as one more full-size pass.
 */
import { Fn, abs, add, clamp, div, dot, floor, fract, max, mix, mul, smoothstep, sub, uv, vec2, vec3, vec4 } from "three/tsl";
import type { TslGraphEntry, TslGraphFactory, TslTextureUniform } from "@artex/contract/tsl";
import { hash21 } from "../helpers/noise";
import { contrast, frameAspect, luminance, paramReader, pictureReader, tentBlur, warm, type Vec2Node, type Vec3Node } from "../helpers/living";
import { FINISH_TSL_SCRIPT_ID } from "../scriptIds";

const finishFactory: TslGraphFactory = (inputs) => {
  const param = paramReader(inputs, FINISH_TSL_SCRIPT_ID);
  const picture = pictureReader(inputs);
  const pixel = div(1, inputs.resolution) as unknown as Vec2Node;
  const aspect = frameAspect(inputs);

  const bright = inputs.buffer({ scale: 0.5 }, () => {
    const p = uv();
    let sum = vec3(0, 0, 0) as unknown as Vec3Node;
    for (const [x, y] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]] as const) {
      sum = add(sum, picture(add(p, mul(pixel, vec2(x, y)))).rgb);
    }
    const c = mul(sum, 0.25).toVar();
    const peak = max(c.x, max(c.y, c.z));
    const from = mul(param("threshold"), param("threshold"));
    return vec4(mul(c, smoothstep(from, add(from, 0.35), peak)), 1);
  });
  const shrink = (image: TslTextureUniform, scale: number): TslTextureUniform =>
    inputs.buffer({ scale }, () => tentBlur(image, uv(), mul(pixel, 0.75 / scale)));
  const grow = (large: TslTextureUniform, small: TslTextureUniform, scale: number): TslTextureUniform =>
    inputs.buffer({ scale }, () => add(large.sample(uv()), tentBlur(small, uv(), mul(pixel, 2 / scale))));

  const quarter = shrink(bright, 0.25);
  const eighth = shrink(quarter, 0.125);
  const sixteenth = shrink(eighth, 0.0625);
  const wide = grow(eighth, sixteenth, 0.125);
  const all = grow(quarter, wide, 0.25);

  return Fn(() => {
    const p = uv();
    const base = picture(p).toVar();
    const glow = div(tentBlur(all, p, mul(pixel, 4)).rgb, 3);
    const halo = div(tentBlur(wide, p, mul(pixel, 8)).rgb, 2);
    const color = base.rgb.toVar();
    // Light fills what room is left under white, so a bright picture never burns out.
    const room = sub(1, clamp(color, 0, 1));
    const light = add(
      mul(glow, mul(param("glow"), 0.8)),
      mul(vec3(1, 0.2, 0.05), mul(luminance(halo), mul(param("halation"), 0.7))),
    );
    color.addAssign(mul(mul(light, room), base.a));

    color.assign(warm(color, param("warmth")));
    color.assign(contrast(color, param("contrast")));
    color.assign(max(mix(vec3(luminance(color)), color, add(1, param("saturation"))), 0));
    color.assign(add(mul(color, sub(1, mul(param("fade"), 0.12))), mul(vec3(0.05, 0.055, 0.07), mul(param("fade"), base.a))));

    const away = mul(sub(p, 0.5), aspect) as unknown as Vec2Node;
    const corner = div(dot(away, away), dot(mul(aspect, 0.5), mul(aspect, 0.5)));
    color.mulAssign(sub(1, mul(smoothstep(0.25, 1.1, corner), mul(param("vignette"), 0.85))));

    // A new grain 24 times a second, as film has, whatever the screen's rate.
    const frame = floor(mul(fract(mul(inputs.time, 0.1)), 240));
    const at = add(floor(mul(p, inputs.resolution)), vec2(mul(frame, 17.13), mul(frame, 9.71))) as unknown as Vec2Node;
    const noise = sub(add(hash21(at), hash21(add(at, vec2(41.7, 11.3)))), 1);
    const tone = luminance(color).max(0).sqrt();
    const grain = mul(mul(noise, param("grain")), mul(0.32, max(sub(1, mul(abs(sub(tone, 0.45)), 1.5)), 0.12)));
    color.mulAssign(add(1, grain));
    return vec4(max(color, 0), base.a);
  })();
};

export const FINISH_TSL_GRAPH: TslGraphEntry = {
  id: FINISH_TSL_SCRIPT_ID,
  label: "Finish",
  description: "Glow, halation, colour and film grain over any picture.",
  tags: ["webgpu", "tsl", "artwork", "finish", "bloom", "grain", "living"],
  factory: finishFactory,
};
