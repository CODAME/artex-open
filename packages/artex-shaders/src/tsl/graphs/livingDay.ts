/**
 * The day: four moments the artist sets by hand, and the clock that moves
 * between them.
 *
 * Reads `uDayHour`, the local time where the piece plays, which every host gets
 * from the compositor. `hour` set to 0..24 holds one time, to work on it.
 */
import { Fn, add, float, max, mix, mod, mul, select, smoothstep, sub, uv, vec4 } from "three/tsl";
import type { TslGraphEntry, TslGraphFactory } from "@artex/contract/tsl";
import { contrast, paramReader, pictureReader, warm, type FloatNode } from "../helpers/living";
import { DAY_TSL_SCRIPT_ID } from "../scriptIds";

/** Hours after midnight each moment is at its fullest. */
export const DAY_MOMENTS = { dawn: 6.5, noon: 13, dusk: 19.5, night: 25 } as const;

const dayFactory: TslGraphFactory = (inputs) => {
  const param = paramReader(inputs, DAY_TSL_SCRIPT_ID);
  const picture = pictureReader(inputs);
  const held = param("hour");
  const hour = select(held.lessThan(0), inputs.liveUniform("uDayHour", 12), held) as unknown as FloatNode;
  // Hours since dawn, so the four moments run in order and night meets dawn.
  const since = mod(add(sub(hour, DAY_MOMENTS.dawn), 48), 24) as unknown as FloatNode;
  const noon = DAY_MOMENTS.noon - DAY_MOMENTS.dawn;
  const dusk = DAY_MOMENTS.dusk - DAY_MOMENTS.dawn;
  const night = DAY_MOMENTS.night - DAY_MOMENTS.dawn;
  const through = (dawnValue: FloatNode, noonValue: FloatNode, duskValue: FloatNode, nightValue: FloatNode): FloatNode => {
    const morning = mix(dawnValue, noonValue, smoothstep(0, noon, since));
    const evening = mix(morning, duskValue, smoothstep(noon, dusk, since));
    const late = mix(evening, nightValue, smoothstep(dusk, night, since));
    return mix(late, dawnValue, smoothstep(night, 24, since));
  };
  const moment = (name: "Light" | "Warmth" | "Contrast"): FloatNode =>
    through(param(`dawn${name}`), param(`noon${name}`), param(`dusk${name}`), param(`night${name}`));

  return Fn(() => {
    const p = uv();
    const color = picture(p).toVar();
    const rgb = contrast(warm(color.rgb, moment("Warmth")), moment("Contrast")).toVar();
    const sun = through(float(-1), float(0), float(1), float(0));
    const fall = add(1, mul(mul(sun, param("sweep")), mul(sub(p.x, 0.5), 1.1)));
    const light = moment("Light");
    return vec4(max(mul(rgb, mul(mul(light, light), fall)), 0), color.a);
  })();
};

export const DAY_TSL_GRAPH: TslGraphEntry = {
  id: DAY_TSL_SCRIPT_ID,
  label: "The day",
  description: "Four moments, dawn to night, blended by the clock where the piece plays.",
  tags: ["webgpu", "tsl", "artwork", "time", "light", "living"],
  factory: dayFactory,
};
