import { it, expect } from "vitest";
import { initial, read, tile, fit, snap } from "../src/model";
it("restores named layouts without runtime state", () => {
  const s = initial();
  s.spaces[0].panels[0].x = -38;
  expect(read(JSON.stringify(s))).toEqual(s);
});
it("rejects malformed and unknown schemas", () => {
  for (const raw of [
    "{",
    "{}",
    JSON.stringify({ ...initial(), version: 9 }),
    JSON.stringify({ ...initial(), current: "bad" }),
  ])
    expect(() => read(raw)).toThrow();
});
it("tiles and fits spatial windows", () => {
  const p = tile(initial().spaces[0].panels, 1100, 800);
  expect(p[1].x).toBeGreaterThan(p[0].x + p[0].w);
  expect(fit(p, 600, 400).k).toBeLessThan(1);
  expect(snap(115, [120])).toBe(120);
});
