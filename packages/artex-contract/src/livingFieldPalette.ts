import type { ProjectCustomUniformValue } from "./projectPackage";

type Uniforms = Record<string, ProjectCustomUniformValue>;
export type PaletteKey = "uColorBase" | "uColorMid" | "uColorAccent";

/** What Living Field draws when no palette is set: the constants in its shader. */
export const LIVING_FIELD_DEFAULTS = {
  uColorBase: [0.01, 0.012, 0.02],
  uColorMid: [0.42, 0.52, 0.68],
  uColorAccent: [0.82, 0.9, 0.98],
  /** The shader's floor: a lower saturation draws the same. */
  uSaturationField: 0.42,
} as const;

const PALETTE_KEYS: readonly PaletteKey[] = ["uColorBase", "uColorMid", "uColorAccent"];

/**
 * The shader reads the three colors as one set, and a missing one as black, so
 * a palette with any of them gets all three. Works saved before the Studio
 * wrote them together hold only the ones the artist changed.
 */
export function completePalette(uniforms: Uniforms): Uniforms {
  if (!PALETTE_KEYS.some((key) => key in uniforms)) return uniforms;
  const color = (key: PaletteKey): [number, number, number] => {
    const current = uniforms[key] as ProjectCustomUniformValue | undefined;
    return current?.type === "vec3" ? current.value : [...LIVING_FIELD_DEFAULTS[key]];
  };
  const mid = color("uColorMid");
  let accent = color("uColorAccent");
  // Mid and Accent both at zero is how the shader reads "no palette". This is
  // black on screen and still counts as chosen.
  if ([...mid, ...accent].every((channel) => channel === 0)) accent = [0.0015, 0.0015, 0.0015];
  return {
    ...uniforms,
    uColorBase: { type: "vec3", value: color("uColorBase") },
    uColorMid: { type: "vec3", value: mid },
    uColorAccent: { type: "vec3", value: accent },
  };
}

const LENGTHS: Partial<Record<string, number>> = { vec2: 2, vec3: 3 };

/** A package can hold anything here, and the players read every entry unchecked. */
function isUniform(entry: unknown): entry is ProjectCustomUniformValue {
  if (!entry || typeof entry !== "object") return false;
  const { type, value } = entry as { type?: unknown; value?: unknown };
  if (type === "float") return Number.isFinite(value);
  return Array.isArray(value) && value.length === LENGTHS[String(type)] && value.every((channel) => Number.isFinite(channel));
}

/** A loaded package, with its palette complete and anything that is not a uniform left out. */
export function withCompletePalette<T extends { shader: { customUniforms?: Uniforms } } | null>(projectData: T): T {
  // Not checked yet when it gets here: an old package can come without a shader.
  const shader: { customUniforms?: unknown } | undefined = projectData?.shader;
  if (!projectData || !shader?.customUniforms) return projectData;
  const customUniforms = Object.fromEntries(Object.entries(shader.customUniforms).filter(
    (entry): entry is [string, ProjectCustomUniformValue] => isUniform(entry[1]),
  ));
  return { ...projectData, shader: { ...shader, customUniforms: completePalette(customUniforms) } };
}
