/**
 * Depth: a lamp inside the picture.
 *
 * The piece's depth map (made once, in the Studio) gives every part a distance.
 * A lamp lights it, things that stand forward cast shadows, haze gathers at the
 * back, and the view leans a little. With no depth map the picture is treated
 * as a relief of its own light and dark, which suits flat work.
 *
 * What the test on twelve pictures showed (docs/depth-to-scene-experiment.md):
 * the light holds on everything, while a leaning view tears around hard
 * outlines when pushed. So the light leads, `camera` is small by default, and
 * the view fills what a near thing uncovers from what is behind it, never by
 * smearing the near thing.
 */
import {
  Fn, Loop, abs, add, clamp, cos, div, dot, exp, float, length, max, mix, mul, normalize, select, sin, smoothstep, sub, uv, vec2, vec3, vec4,
} from "three/tsl";
import type { TslGraphEntry, TslGraphFactory } from "@artex/contract/tsl";
import { hash21, valueNoise2D } from "../helpers/noise";
import {
  depthMapAt, frameAspect, luminance, paramReader, pictureReader, shoulder, tentBlur, visitor, warm,
  type FloatNode, type Vec2Node, type Vec3Node,
} from "../helpers/living";
import { DEPTH_LIGHT_TSL_SCRIPT_ID } from "../scriptIds";

const VIEW_STEPS = 24;
const SHADOW_STEPS = 14;
/** How far behind a surface a ray may pass and still count as hitting it. */
const THICKNESS = 0.1;

const depthLightFactory: TslGraphFactory = (inputs) => {
  const param = paramReader(inputs, DEPTH_LIGHT_TSL_SCRIPT_ID);
  const picture = pictureReader(inputs);
  const { time, resolution } = inputs;
  const aspect = frameAspect(inputs);
  const pixel = div(1, resolution) as unknown as Vec2Node;
  const guest = visitor(inputs);
  const sound = mul(inputs.liveUniform("uAudioLevel"), param("sound"));
  const wander = param("wander");

  // The picture's own light and dark, blurred: the relief when there is no map.
  const soft = inputs.buffer({ scale: 0.25 }, () => {
    const p = uv();
    const c = add(picture(add(p, mul(pixel, vec2(-1, -1)))), picture(add(p, mul(pixel, vec2(1, 1)))));
    return vec4(luminance(c.rgb.mul(0.5)).max(0).sqrt(), 0, 0, 1);
  });
  // Red: distance, 0 far to 1 near. A light blur keeps the map's steps out of the shading.
  const relief = inputs.buffer({ scale: 0.5 }, () => {
    const p = uv();
    const r = mul(pixel, 1.5) as unknown as Vec2Node;
    const map = add(
      mul(depthMapAt(inputs, p), 0.4),
      mul(add(
        add(depthMapAt(inputs, add(p, vec2(r.x, 0))), depthMapAt(inputs, sub(p, vec2(r.x, 0)))),
        add(depthMapAt(inputs, add(p, vec2(0, r.y))), depthMapAt(inputs, sub(p, vec2(0, r.y)))),
      ), 0.15),
    );
    const own = add(0.35, mul(tentBlur(soft, p, mul(pixel, 6)).r, 0.3));
    return vec4(mix(own, map, inputs.depth.present), 0, 0, 1);
  });
  const depthAt = (p: Vec2Node): FloatNode => relief.sample(p).level(float(0)).r;

  // The lamp and the view share one slow walk, out of step with each other.
  const walk = vec2(
    add(sin(mul(time, 0.23)), mul(sin(mul(time, 0.41)), 0.4)),
    add(cos(mul(time, 0.19)), mul(sin(mul(time, 0.33)), 0.4)),
  );
  const rest = add(vec2(param("lightX"), param("lightY")), mul(mul(walk, vec2(0.2, 0.13)), wander));
  const lamp = mix(rest, guest.at, mul(inputs.face.present, param("follow"))) as unknown as Vec2Node;
  const lean = add(
    mul(vec2(sin(mul(time, 0.17)), mul(cos(mul(time, 0.13)), 0.4)), wander),
    mul(sub(guest.at, 0.5), mul(inputs.face.present, param("follow"))),
  );
  const offset = mul(mul(lean, param("camera")), vec2(0.11, 0.06)) as unknown as Vec2Node;

  return Fn(() => {
    const screen = uv();
    // Pull in just enough that a leaning view never shows past the edge.
    const p = add(mul(sub(screen, 0.5), sub(1, mul(param("camera"), 0.06))), 0.5).toVar();

    // Walk from the front to the back along the view and stop at the first
    // surface met from outside. Passing behind a near thing does not stop it.
    const found = float(0).toVar();
    const hit = p.toVar();
    const farthest = float(2).toVar();
    const behind = p.toVar();
    Loop({ start: 0, end: VIEW_STEPS, type: "int" }, ({ i }) => {
      // TSL's `float` factory converts the loop counter to a valid scalar node.
       
      const at: FloatNode = sub(1, div(float(i), VIEW_STEPS - 1));
      const point = add(p, mul(offset, sub(at, 0.5))).toVar();
      const surface = depthAt(point).toVar();
      const gap = sub(surface, at);
      const isHit = mul(gap.greaterThanEqual(0).select(1, 0), gap.lessThan(THICKNESS).select(1, 0));
      const first = mul(isHit, sub(1, found)).toVar();
      hit.assign(mix(hit, point, first));
      found.assign(max(found, isHit));
      const deeper = surface.lessThan(farthest).select(1, 0).toVar();
      behind.assign(mix(behind, point, deeper));
      farthest.assign(mix(farthest, surface, deeper));
    });
    const seen = mix(behind, hit, found).toVar();
    // One correction from the surface actually found, so the steps never band.
    const refined = add(p, mul(offset, sub(depthAt(seen), 0.5)));
    const sameSurface = abs(sub(depthAt(refined), depthAt(seen))).lessThan(THICKNESS * 0.5);
    seen.assign(select(sameSurface, refined, seen));

    const z = depthAt(seen).toVar();
    const color = picture(seen, screen).toVar();

    // Slope of the relief, plus the picture's own texture.
    const e = mul(pixel, 2.5) as unknown as Vec2Node;
    const slope = vec2(
      sub(depthAt(sub(seen, vec2(e.x, 0))), depthAt(add(seen, vec2(e.x, 0)))),
      sub(depthAt(sub(seen, vec2(0, e.y))), depthAt(add(seen, vec2(0, e.y)))),
    );
    const tone = (at: Vec2Node): FloatNode => luminance(picture(at).rgb).max(0).sqrt();
    const strokes = vec2(
      sub(tone(sub(seen, vec2(pixel.x, 0))), tone(add(seen, vec2(pixel.x, 0)))),
      sub(tone(sub(seen, vec2(0, pixel.y))), tone(add(seen, vec2(0, pixel.y)))),
    );
    const normal = normalize(vec3(
      add(mul(clamp(slope, -0.08, 0.08), 14), mul(strokes, mul(param("surface"), 1.6))),
      1,
    )).toVar();

    // The lamp hangs just in front of the nearest thing.
    const reach = vec3(mul(sub(lamp, screen), aspect), mul(sub(1.12, z), 0.55)).toVar();
    const facing = max(dot(normal, normalize(reach)), 0);
    const falloff = div(1, add(0.24, mul(dot(reach, reach), 3.6)));

    // Anything between here and the lamp that stands above the line to it. A
    // thing far in front leaves no shadow: a sky does not catch a spire's. The
    // start is shifted per pixel, so thin things blur instead of repeating.
    const blocked = float(0).toVar();
    const shift = hash21(mul(screen, resolution)).toVar();
    Loop({ start: 1, end: SHADOW_STEPS, type: "int" }, ({ i }) => {
      // TSL's `float` factory converts the loop counter to a valid scalar node.
       
      const t: FloatNode = div(sub(float(i), shift), SHADOW_STEPS);
      const above = sub(depthAt(mix(seen, lamp, mul(t, 0.6))), add(z, mul(t, 0.55)));
      blocked.assign(max(blocked, mul(mul(above, sub(1.2, t)), sub(1, smoothstep(0.16, 0.34, above)))));
    });
    const shade = sub(1, mul(smoothstep(0.015, 0.14, blocked), param("shadow")));

    const strength = mul(param("light"), add(1, mul(sound, 1.4))).toVar();
    const tint = warm(vec3(1, 1, 1), sub(mul(param("warmth"), 2.4), 0.7)).toVar();
    const lampLight = mul(tint, mul(mul(mul(facing, falloff), shade), mul(strength, 1.05)));
    const lit = shoulder(mul(color.rgb, add(param("ambient"), lampLight))).toVar();

    // Haze gathers with distance, moves slowly, and takes the lamp's colour near it.
    const near = length(mul(sub(lamp, screen), aspect));
    const drift = valueNoise2D(add(mul(screen, vec2(3.2, 2.1)), vec2(mul(time, 0.03), mul(time, 0.011))));
    const depthOfAir = mul(sub(1, z), sub(1, z));
    const air = mul(sub(1, exp(mul(depthOfAir, mul(param("haze"), -2.6)))), add(0.65, mul(drift, 0.6)));
    const airColor = add(
      mul(vec3(0.13, 0.15, 0.21), param("ambient")),
      mul(tint, mul(mul(exp(mul(near, -3.6)), strength), 0.4)),
    ) as unknown as Vec3Node;
    lit.assign(mix(lit, airColor, mul(clamp(air, 0, 0.9), color.a)));

    return vec4(lit, color.a);
  })();
};

export const DEPTH_LIGHT_TSL_GRAPH: TslGraphEntry = {
  id: DEPTH_LIGHT_TSL_SCRIPT_ID,
  label: "Depth",
  description: "A lamp inside the picture: light, shadow and haze that follow its depth.",
  tags: ["webgpu", "tsl", "artwork", "depth", "light", "living"],
  factory: depthLightFactory,
};
