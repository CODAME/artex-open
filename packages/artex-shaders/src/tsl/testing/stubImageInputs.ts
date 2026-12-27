/**
 * `TslImageInputs` (and the face and vector inputs) for graph tests, shaped as the compositor builds it: the
 * identity media transform, no states, and one transparent 1x1 texture per
 * state slot (never shared: three merges texture bindings by uuid at compile).
 * Test-only; nothing in the package barrel imports this.
 */
import { texture, uniform, vec2 } from "three/tsl";
import { DataTexture, Vector2, Vector3, Vector4 } from "three/webgpu";
import type { TslChannelInputs, TslDepthInputs, TslFaceInputs, TslImageInputs, TslPassInputs } from "@artex/contract/tsl";

const blank = (): DataTexture => {
  const tex = new DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  tex.needsUpdate = true;
  return tex;
};

export function stubImageInputs(sourceWidth = 1, sourceHeight = 1): TslImageInputs {
  return {
    sourceResolution: uniform(new Vector2(sourceWidth, sourceHeight)),
    mediaTransform: uniform(new Vector4(0, 0, 1, 0)),
    states: [texture(blank()), texture(blank()), texture(blank()), texture(blank())],
    stateResolutions: [
      uniform(new Vector2(1, 1)),
      uniform(new Vector2(1, 1)),
      uniform(new Vector2(1, 1)),
      uniform(new Vector2(1, 1)),
    ],
    stateCount: uniform(0),
    blendFactor: uniform(0),
  };
}

/** A `TslFaceInputs` at the compositor's defaults: no face reported. */
export function stubFaceInputs(): TslFaceInputs {
  return {
    center: uniform(new Vector2(0.5, 0.52)),
    leftEye: uniform(new Vector2(0.42, 0.56)),
    rightEye: uniform(new Vector2(0.58, 0.56)),
    present: uniform(0),
  };
}

/** A `TslChannelInputs` with every slot empty, as the compositor starts. */
export function stubChannelInputs(): TslChannelInputs {
  return {
    textures: [texture(blank()), texture(blank()), texture(blank()), texture(blank())],
    resolutions: [
      uniform(new Vector2(1, 1)),
      uniform(new Vector2(1, 1)),
      uniform(new Vector2(1, 1)),
      uniform(new Vector2(1, 1)),
    ],
  };
}

/** A `TslDepthInputs` for a piece with no depth map. */
export function stubDepthInputs(): TslDepthInputs {
  return { texture: texture(blank()), resolution: uniform(new Vector2(1, 1)), present: uniform(0) };
}

/**
 * Buffers and points that are declared but never run: enough to build a graph.
 * What they draw is tested through the real compositor
 * (`livingSystems.headless.test.ts` in `@artex/runtime-web`).
 */
function stubMemory(): Pick<TslPassInputs, "depth" | "frameDelta" | "buffer" | "points"> {
  return {
    depth: stubDepthInputs(),
    frameDelta: uniform(0),
    buffer: (_options, build) => {
      build(texture(blank()));
      return texture(blank());
    },
    points: (_size, build) => {
      build(vec2(0.5, 0.5));
      return texture(blank());
    },
  };
}

/**
 * `liveVec2` / `liveVec3` as the compositor implements them: one node per
 * name, zero until set. Spread into a test's inputs; `vectors` lets the test
 * set them. Also carries the depth, buffer and point inputs, inert.
 */
export function stubLiveVectors(): Pick<TslPassInputs, "liveVec2" | "liveVec3" | "depth" | "frameDelta" | "buffer" | "points"> & {
  vectors: Map<string, { value: Vector2 | Vector3 }>;
} {
  const vectors = new Map<string, { value: Vector2 | Vector3 }>();
  return {
    ...stubMemory(),
    vectors,
    liveVec2(name, initial = [0, 0]) {
      const node = vectors.get(name) ?? uniform(new Vector2(...initial));
      vectors.set(name, node);
      // TSL's `uniform` factory returns a valid node without `new`.
      // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
      return node as ReturnType<TslPassInputs["liveVec2"]>;
    },
    liveVec3(name, initial = [0, 0, 0]) {
      const node = vectors.get(name) ?? uniform(new Vector3(...initial));
      vectors.set(name, node);
      // TSL's `uniform` factory returns a valid node without `new`.
      // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
      return node as ReturnType<TslPassInputs["liveVec3"]>;
    },
  };
}
