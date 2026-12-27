/**
 * What an artist can set on each builtin WebGPU shader: name, range, default,
 * and one sentence on what it does. The Studio's settings panel is built from
 * this, and the graphs take their defaults from it, so the two cannot drift.
 *
 * Data only. Keep it free of `three` imports, for the reason `scriptIds.ts`
 * gives: light pages list shaders without loading the renderer.
 */
import type { TslGraphControl } from "@artex/contract/tsl";
import {
  CURRENT_TSL_SCRIPT_ID,
  DAY_TSL_SCRIPT_ID,
  DEPTH_LIGHT_TSL_SCRIPT_ID,
  FINISH_TSL_SCRIPT_ID,
  FLOW_FIELD_TSL_SCRIPT_ID,
  MIRROR_TSL_SCRIPT_ID,
  MOTION_GRID_TSL_SCRIPT_ID,
  SWARM_TSL_SCRIPT_ID,
} from "./scriptIds";

function control(
  param: string,
  label: string,
  hint: string,
  defaultValue: number,
  [min, max, step]: readonly [number, number, number] = [0, 1, 0.01],
  group?: string,
): TslGraphControl {
  return { param, label, hint, min, max, step, defaultValue, ...(group ? { group } : {}) };
}

const DEPTH_LIGHT_CONTROLS = [
  control("light", "Light", "How strong the lamp is.", 1, [0, 2, 0.01], "Light"),
  control("ambient", "Room light", "How much of the picture shows where the lamp does not reach.", 0.42, undefined, "Light"),
  control("warmth", "Warmth", "Cool at 0, candlelight at 1.", 0.6, undefined, "Light"),
  control("lightX", "Left to right", "Where the lamp rests.", 0.68, undefined, "Light"),
  control("lightY", "Top to bottom", "Where the lamp rests.", 0.36, undefined, "Light"),
  control("shadow", "Shadows", "How dark the shadows fall behind things that stand forward.", 0.6, undefined, "Light"),
  control("surface", "Brushwork", "Lets the lamp catch the texture of the picture itself.", 0.35, undefined, "Light"),
  control("haze", "Haze", "Air between the front and the back.", 0.15, undefined, "Space"),
  control("camera", "Camera", "How far the view leans. Small moves hold together best.", 0.15, undefined, "Space"),
  control("wander", "Wander", "How far the lamp and the view drift on their own.", 0.4, undefined, "Movement"),
  control("follow", "Follow a visitor", "How much the lamp turns to a face the camera sees.", 0.6, undefined, "Movement"),
  control("sound", "Sound", "How much the lamp flickers with sound.", 0.3, undefined, "Movement"),
] as const;

const FINISH_CONTROLS = [
  control("glow", "Glow", "Bright parts bleed light around them.", 0.35, [0, 1.5, 0.01], "Light"),
  control("threshold", "Glow from", "How bright a part must be before it glows.", 0.55, undefined, "Light"),
  control("halation", "Halation", "The red halo film leaves around highlights.", 0.2, undefined, "Light"),
  control("contrast", "Contrast", "Deeper darks and clearer lights.", 0.12, [-0.5, 1, 0.01], "Colour"),
  control("warmth", "Warmth", "Cooler below 0, warmer above.", 0.05, [-1, 1, 0.01], "Colour"),
  control("saturation", "Colour", "0 leaves it as it is.", 0, [-1, 1, 0.01], "Colour"),
  control("fade", "Faded blacks", "Lifts the darkest parts, like an old print.", 0.08, undefined, "Colour"),
  control("grain", "Grain", "Film grain, strongest in the middle tones.", 0.18, undefined, "Film"),
  control("vignette", "Vignette", "Darkens the corners.", 0.2, undefined, "Film"),
] as const;

const SWARM_CONTROLS = [
  control("density", "Particles", "How many pieces the picture is made of. More needs a stronger screen.", 0.4, undefined, "Shape"),
  control("size", "Size", "How large each loose piece is.", 0.8, [0.2, 2, 0.01], "Shape"),
  control("ghost", "Trace", "How much of the picture stays behind where pieces have left.", 0.2, undefined, "Shape"),
  control("form", "Hold", "How firmly pieces return to the picture.", 0.5, undefined, "Movement"),
  control("drift", "Drift", "How much loose pieces wander.", 0.45, undefined, "Movement"),
  control("breeze", "Breeze", "A slow gust that crosses the picture when nobody is there.", 0.5, undefined, "Movement"),
  control("reach", "Reach", "How wide a visitor or the breeze parts the picture.", 0.45, undefined, "Movement"),
  control("visitor", "Visitor", "How strongly a face, or someone close, pushes pieces away.", 0.7, undefined, "Movement"),
  control("sound", "Sound", "How much bass lifts the pieces.", 0.4, undefined, "Movement"),
] as const;

const CURRENT_CONTROLS = [
  control("flow", "Flow", "How strongly the current pulls.", 0.35, undefined, "Movement"),
  control("scale", "Eddies", "Broad swells at 0, small eddies at 1.", 0.35, undefined, "Movement"),
  control("limit", "Limit", "The furthest any part of the picture may travel.", 0.15, undefined, "Movement"),
  control("settle", "Settle", "How quickly the picture finds its way back.", 0.35, undefined, "Movement"),
  control("sheen", "Sheen", "Light on the surface where it moves.", 0.35, undefined, "Light"),
  control("visitor", "Visitor", "How strongly a face, or someone close, stirs the water.", 0.6, undefined, "Response"),
  control("sound", "Sound", "How much sound stirs the water.", 0.5, undefined, "Response"),
] as const;

const MIRROR_CONTROLS = [
  control("veil", "Veil", "How far the picture withdraws while it waits.", 0.75, undefined, "Picture"),
  control("linger", "Linger", "How long the picture stays after someone has passed.", 0.5, undefined, "Picture"),
  control("edge", "Edge light", "Light along the outline of whoever is there.", 0.4, undefined, "Picture"),
  control("bend", "Bend", "How much the outline bends the picture.", 0.4, undefined, "Picture"),
  control("sensitivity", "Sensitivity", "Raise it in low light. Lower it if the empty room shows.", 0.5, undefined, "Camera"),
  control("mirrored", "Mirrored", "1 moves with you like a mirror, 0 like a camera.", 1, [0, 1, 1], "Camera"),
] as const;

const DAY_CONTROLS = [
  control("hour", "Time", "-1 follows the clock where the piece plays. Set an hour to preview it.", -1, [-1, 24, 0.25], "Clock"),
  control("sweep", "Sun", "Light comes from the left at dawn and the right at dusk.", 0.35, undefined, "Clock"),
  control("dawnLight", "Light", "Brightness at dawn.", 0.85, [0, 1.5, 0.01], "Dawn"),
  control("dawnWarmth", "Warmth", "Cooler below 0, warmer above.", 0.2, [-1, 1, 0.01], "Dawn"),
  control("dawnContrast", "Contrast", "Softer below 0, harder above.", -0.2, [-1, 1, 0.01], "Dawn"),
  control("noonLight", "Light", "Brightness at noon.", 1, [0, 1.5, 0.01], "Noon"),
  control("noonWarmth", "Warmth", "Cooler below 0, warmer above.", 0, [-1, 1, 0.01], "Noon"),
  control("noonContrast", "Contrast", "Softer below 0, harder above.", 0, [-1, 1, 0.01], "Noon"),
  control("duskLight", "Light", "Brightness at dusk.", 0.8, [0, 1.5, 0.01], "Dusk"),
  control("duskWarmth", "Warmth", "Cooler below 0, warmer above.", 0.55, [-1, 1, 0.01], "Dusk"),
  control("duskContrast", "Contrast", "Softer below 0, harder above.", 0.1, [-1, 1, 0.01], "Dusk"),
  control("nightLight", "Light", "Brightness at night.", 0.4, [0, 1.5, 0.01], "Night"),
  control("nightWarmth", "Warmth", "Cooler below 0, warmer above.", -0.45, [-1, 1, 0.01], "Night"),
  control("nightContrast", "Contrast", "Softer below 0, harder above.", 0.15, [-1, 1, 0.01], "Night"),
] as const;

const FLOW_FIELD_CONTROLS = [
  control("speed", "Speed", "How fast the field moves.", 0.15, [0, 1, 0.01]),
  control("scale", "Scale", "Broad shapes when low, fine ones when high.", 3, [0.5, 10, 0.1]),
  control("warp", "Warp", "How far the field folds into itself.", 0.6, [0, 2, 0.01]),
] as const;

const MOTION_GRID_CONTROLS = [
  control("cells", "Cells", "How many cells across the frame.", 16, [2, 64, 1]),
  control("abstraction", "At rest", "How broken the picture is while nothing moves.", 0.06),
  control("response", "Response", "How strongly movement breaks a cell.", 1, [0, 3, 0.01]),
  control("displacement", "Reach", "How far a broken cell reaches for its picture.", 2.5, [0, 8, 0.1]),
  control("stretch", "Streaks", "How far a broken cell stretches its picture.", 1),
  control("lines", "Lines", "Strength of the lines between cells.", 0.5),
  control("threshold", "Ignore flicker", "Change smaller than this counts as camera noise.", 0.03, [0, 0.3, 0.005]),
  control("sensitivity", "Sensitivity", "How quickly movement counts as strong.", 10, [1, 40, 0.5]),
] as const;

/** Each builtin WebGPU shader's controls, by `scriptId`. A graph with none is absent. */
export const TSL_GRAPH_CONTROLS: Readonly<Record<string, readonly TslGraphControl[]>> = {
  [DEPTH_LIGHT_TSL_SCRIPT_ID]: DEPTH_LIGHT_CONTROLS,
  [FINISH_TSL_SCRIPT_ID]: FINISH_CONTROLS,
  [SWARM_TSL_SCRIPT_ID]: SWARM_CONTROLS,
  [CURRENT_TSL_SCRIPT_ID]: CURRENT_CONTROLS,
  [MIRROR_TSL_SCRIPT_ID]: MIRROR_CONTROLS,
  [DAY_TSL_SCRIPT_ID]: DAY_CONTROLS,
  [FLOW_FIELD_TSL_SCRIPT_ID]: FLOW_FIELD_CONTROLS,
  [MOTION_GRID_TSL_SCRIPT_ID]: MOTION_GRID_CONTROLS,
};

/** A shader's starting settings, as a pass's `params`. */
export function defaultTslParams(scriptId: string): Record<string, number> {
  if (!Object.prototype.hasOwnProperty.call(TSL_GRAPH_CONTROLS, scriptId)) return {};
  return Object.fromEntries(TSL_GRAPH_CONTROLS[scriptId].map((c) => [c.param, c.defaultValue]));
}

/** The WebGPU shaders an artist can add to a stack, in the order they are offered. */
export const TSL_PICKER_ITEMS: readonly { scriptId: string; label: string }[] = [
  { scriptId: DEPTH_LIGHT_TSL_SCRIPT_ID, label: "Depth" },
  { scriptId: SWARM_TSL_SCRIPT_ID, label: "Swarm" },
  { scriptId: CURRENT_TSL_SCRIPT_ID, label: "Current" },
  { scriptId: MIRROR_TSL_SCRIPT_ID, label: "Mirror" },
  { scriptId: DAY_TSL_SCRIPT_ID, label: "The day" },
  { scriptId: FINISH_TSL_SCRIPT_ID, label: "Finish" },
  { scriptId: FLOW_FIELD_TSL_SCRIPT_ID, label: "Flow Field" },
  { scriptId: MOTION_GRID_TSL_SCRIPT_ID, label: "Motion Grid" },
];
