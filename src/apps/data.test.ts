import { it, expect } from "vitest";
import { simulation, usage, aggregate, readRows, deal } from "./data";
it("roundtrips simulation as validated rows", () => {
  const rows = simulation();
  expect(readRows(JSON.stringify(rows), usage)).toEqual(rows);
});
it("preserves unknown amounts and actual zeros", () => {
  const r = simulation()[0]!;
  expect(
    aggregate(
      [
        { ...r, cost: null },
        { ...r, cost: 0 },
      ],
      "model",
    )[0],
  ).toMatchObject({ count: 2, unknown: 1, cost: 0 });
});
it("rejects malformed ledgers", () => {
  expect(() => readRows("[{}]", deal)).toThrow();
  expect(() => readRows("null", usage)).toThrow();
});
import { periodStart } from "./data";
it("groups dates by Monday even across calendar years", () => {
  expect(periodStart("2026-01-01", "Weekly")).toBe("2025-12-29");
  expect(periodStart("2026-01-01", "Monthly")).toBe("2026-01");
});
