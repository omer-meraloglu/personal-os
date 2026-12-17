import { it, expect } from "vitest";
import { importHistory } from "../src/agents/aivora";
import { sessions, snapshot } from "../src/agents/model";
const row = {
  project: "sample",
  id: 1,
  kind: "approval.requested",
  timestamp: "2026-10-22T12:00:00Z",
  outcome: "DO NOT STORE",
  member: "reviewer",
};
const page = (items: unknown[]) =>
  JSON.stringify({ items, next_after: 2, limit: 2, has_more: false });
it("projects read-only historical records without free text", () => {
  const result = importHistory(
    page([{ ...row, id: 2, kind: "task.completed" }, row]),
  );
  expect(result.log.map((e) => e.kind)).toEqual(["approval", "completed"]);
  expect(JSON.stringify(result)).not.toContain(row.outcome);
});
it("rejects live, ambiguous, oversized, or cross-project data", () => {
  for (const b of [
    row,
    { ...row, id: 3 },
    { ...row, id: 2, delivery: "live" },
    { ...row, id: 2, project: "other" },
  ])
    expect(() => importHistory(page([row, b]))).toThrow();
});
it("rebuilds 10k events for 100 agents", () => {
  const rows = Array.from({ length: 10000 }, (_, time) => ({
    id: String(time % 100),
    name: "Session",
    time,
    status: "running",
  }));
  const start = performance.now();
  const { log } = sessions(rows);
  const states = snapshot(log, 9999);
  console.log(
    "10k local events normalize + snapshot ms",
    performance.now() - start,
  );
  expect(states.size).toBe(100);
  expect(log.length).toBe(rows.length);
});
