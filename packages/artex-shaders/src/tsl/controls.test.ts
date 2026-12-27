import { describe, expect, it } from "vitest";
import { BUILTIN_TSL_GRAPHS_BY_ID, MOTION_GRID_DEFAULT_PARAMS } from "./index";
import { defaultTslParams, TSL_GRAPH_CONTROLS, TSL_PICKER_ITEMS } from "./controls";

describe("WebGPU shader controls", () => {
  it("starts every control inside its own range, with a sentence on what it does", () => {
    for (const control of Object.values(TSL_GRAPH_CONTROLS).flat()) {
      expect(control.min).toBeLessThan(control.max);
      expect(control.defaultValue).toBeGreaterThanOrEqual(control.min);
      expect(control.defaultValue).toBeLessThanOrEqual(control.max);
      expect(control.hint.length).toBeGreaterThan(10);
    }
  });

  it("keeps Motion Grid's own defaults", () => {
    expect(defaultTslParams("motion-grid-tsl")).toEqual(MOTION_GRID_DEFAULT_PARAMS);
  });

  it("offers only registered graphs that have settings", () => {
    for (const { scriptId } of TSL_PICKER_ITEMS) {
      expect(BUILTIN_TSL_GRAPHS_BY_ID[scriptId]).toBeTypeOf("function");
      expect(TSL_GRAPH_CONTROLS[scriptId].length).toBeGreaterThan(0);
    }
  });

  it("gives an unknown id no settings, even an inherited name", () => {
    expect(defaultTslParams("toString")).toEqual({});
  });
});
