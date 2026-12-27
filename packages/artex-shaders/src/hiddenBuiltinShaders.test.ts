import { describe, expect, it } from "vitest";
import { getBuiltinShaderAuthorship } from "./builtinShaderAuthorship";
import { BUILTIN_SHADER_LIBRARY_ITEMS } from "./builtinShaderLibrary";
import { BUILTIN_SHADER_MERGED_INTO, EXPERIMENT_BUILTIN_SHADER_IDS, isBuiltinShaderOffered } from "./hiddenBuiltinShaders";

describe("built-ins kept out of pickers", () => {
  // Players look a saved piece's shader up in this list, not in a picker's.
  const playable = new Set(BUILTIN_SHADER_LIBRARY_ITEMS.map((shader) => shader.id));

  it("stay in the list players resolve from, so saved pieces still play", () => {
    for (const id of [...EXPERIMENT_BUILTIN_SHADER_IDS, ...Object.keys(BUILTIN_SHADER_MERGED_INTO)]) {
      expect(playable.has(id), id).toBe(true);
    }
  });

  it("offers experiments only with experiment access", () => {
    expect(isBuiltinShaderOffered("verdant-synapse-web-artex", false)).toBe(false);
    expect(isBuiltinShaderOffered("verdant-synapse-web-artex", true)).toBe(true);
    expect(isBuiltinShaderOffered("reeded-glass-portrait-artex", false)).toBe(true);
    expect(isBuiltinShaderOffered("echo-artex", true)).toBe(false);
  });

  it("offers the entry that stands for the merged ones, never the merged ones", () => {
    for (const [id, standIn] of Object.entries(BUILTIN_SHADER_MERGED_INTO)) {
      expect(isBuiltinShaderOffered(id, true), id).toBe(false);
      expect(isBuiltinShaderOffered(standIn, true), standIn).toBe(true);
    }
  });

  it("credits every experiment to its author", () => {
    for (const id of EXPERIMENT_BUILTIN_SHADER_IDS) {
      expect(getBuiltinShaderAuthorship(id).ownerDisplayName, id).toBe("Bruno Fonzi");
    }
  });
});
