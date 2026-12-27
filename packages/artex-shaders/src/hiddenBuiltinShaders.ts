// Shaders that exist for a pipeline, not for an artist to pick freeform.
//   echo-artex             — reads u_delayed_frame from the artex.frame-buffer
//                            adapter; launched as an experience type.
//   world-signals-test-field — a V3 ShaderStackCompositor diagnostic. It expects
//                            the compositor to supply u_tempNorm/u_severity/…;
//                            the legacy backend binds none of them, so applying
//                            it renders a frozen test card with dead sliders.
//
// Players resolve a saved piece's shader from BUILTIN_SHADER_LIBRARY_ITEMS,
// which leaves these ids out. Never add an id here to take a shader out of a
// picker: published pieces that use it would lose it. Use the two lists below.
export const HIDDEN_BUILTIN_SHADER_LIBRARY_IDS = new Set<string>([
  "echo-artex",
  "world-signals-test-field",
]);

export const isBuiltinShaderHiddenFromLibrary = (shaderId: string): boolean =>
  HIDDEN_BUILTIN_SHADER_LIBRARY_IDS.has(shaderId);

/**
 * Built-ins folded into another picker entry (owner decision, Bruno,
 * 2026-12-26): shader id → the entry that stands for it. Five night-flower
 * scenes were five cards for one idea. Pickers only; saved pieces still play.
 */
export const BUILTIN_SHADER_MERGED_INTO: Readonly<Record<string, string>> = {
  "anemone-dustfield-artex": "ghost-flora-column-artex",
  "lavender-poppy-veils-artex": "ghost-flora-column-artex",
  "lupine-apparition-artex": "ghost-flora-column-artex",
  "neon-botanical-filaments-artex": "ghost-flora-column-artex",
};

/**
 * Experiments: offered in pickers only to accounts with experiment access
 * (owner decision, Bruno, 2026-12-26). Pickers only; saved pieces still play
 * for everyone.
 */
export const EXPERIMENT_BUILTIN_SHADER_IDS: ReadonlySet<string> = new Set([
  "anemone-dustfield-artex",
  "cobalt-petal-plume-artex",
  "comic-wall-mosaic-artex",
  "filament-column-artex",
  "ghost-flora-column-artex",
  "gif-tile-dancer-grid-artex",
  "golden-electric-spiral-artex",
  "golden-porous-rift-artex",
  "lavender-poppy-veils-artex",
  "lupine-apparition-artex",
  "masterpiece-mesh-artex",
  "modbod-normal-iridescent-artex",
  "neon-botanical-filaments-artex",
  "pastel-wave-trails-artex",
  "reactive-compute-splat-bloom-artex",
  "verdant-synapse-web-artex",
]);

/** Whether a picker offers this built-in for a new piece. Never ask this when playing one. */
export const isBuiltinShaderOffered = (shaderId: string, hasExperimentAccess: boolean): boolean =>
  !isBuiltinShaderHiddenFromLibrary(shaderId)
  && !(shaderId in BUILTIN_SHADER_MERGED_INTO)
  && (hasExperimentAccess || !EXPERIMENT_BUILTIN_SHADER_IDS.has(shaderId));
