import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TSL_GRAPH_LIVE_UNIFORMS } from "../scriptIds";

/**
 * A rule that drives a live uniform a graph declares moves it; one that names
 * anything else is silently skipped. The assistant connector tells artists
 * which names each shader reads from `TSL_GRAPH_LIVE_UNIFORMS`, so that list
 * must be what the graph sources declare.
 */
const dir = new URL(".", import.meta.url);
const helper = readFileSync(new URL("../helpers/living.ts", import.meta.url), "utf8");
const names = (source: string) => [...source.matchAll(/liveUniform\("([A-Za-z_]+)"/g)].map((match) => match[1]);

describe("the living systems' live uniforms", () => {
  // The Living Field is a ported artwork, not a living system: `imagePorts.test.ts` pins its list by building the graph.
  const files = readdirSync(dir).filter((file) => /^living[A-Z]\w*\.ts$/.test(file) && !file.includes(".test.") && file !== "livingField.ts");

  it("finds the graphs and the visitor's own input", () => {
    expect(files.length).toBeGreaterThanOrEqual(6);
    expect(names(helper)).toEqual(["uProximity"]);
  });

  it.each(files)("%s lists exactly what it declares", (file) => {
    const source = readFileSync(new URL(file, dir), "utf8");
    const id = /id: ([A-Z_]+_TSL_SCRIPT_ID)/.exec(source)?.[1];
    expect(id, "the graph names its script id").toBeTruthy();
    const scriptIds = readFileSync(new URL("../scriptIds.ts", import.meta.url), "utf8");
    const value = new RegExp(`export const ${id as string} = "([^"]+)"`).exec(scriptIds)?.[1];
    expect(value).toBeTruthy();
    const declared = new Set(names(source));
    if (/\bvisitor\(/.test(source)) for (const name of names(helper)) declared.add(name);
    expect([...(TSL_GRAPH_LIVE_UNIFORMS[value as string] ?? [])].sort()).toEqual([...declared].sort());
  });
});
