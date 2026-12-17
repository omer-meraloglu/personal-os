import { it, expect } from "vitest";
import { read, demo, snapshot, sample, sessions } from "./model";
it("isolates definitions from simulation", () => {
  expect(read("invalid").agents).toHaveLength(0);
  expect(read(JSON.stringify(sample)).agents).toHaveLength(32);
});
it("reconstructs failure, correction, approval and completion without future state", () => {
  expect(snapshot(demo, 11).get("QA")?.kind).toBe("failed");
  expect(snapshot(demo, 15).get("QA")?.kind).toBe("completed");
  expect(snapshot(demo, 15).has("Release")).toBe(false);
  expect(snapshot(demo, 18).get("Release")?.kind).toBe("approval");
  expect(snapshot(demo, 21).get("CTO")?.kind).toBe("completed");
});
it("orders and deduplicates local events", () => {
  const a = { id: "x", name: "zsh", time: 10, status: "running" };
  const { log, agents } = sessions([
    { ...a, time: 12, status: "exited" },
    a,
    a,
  ]);
  expect(log.map((e) => e.kind)).toEqual(["started", "stopped"]);
  expect(agents).toHaveLength(1);
});
