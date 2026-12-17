import { it, expect, vi } from "vitest";
import {
  checkRegistry,
  removeAgent,
  teamFor,
  execute,
} from "../src/agents/runner";
const agent = {
  name: "Lead",
  id: "m",
  manager: true,
  role: "Coordinator",
  note: "",
  dept: "Design",
};
const worker = {
  ...agent,
  id: "w",
  name: "Relay",
  role: "Editor",
  manager: false,
  reportsTo: "m",
};
const reg = { departments: ["Design"], agents: [agent, worker] };
const job = { agent, team: [worker], goal: "Lina must deliver by Friday." };
it("maintains valid manager assignments and detaches workers on removal", () => {
  expect(checkRegistry(reg)).toBe("");
  expect(teamFor(reg, agent)).toEqual([worker]);
  expect(removeAgent(reg, "m").agents[0].reportsTo).toBeUndefined();
  expect(checkRegistry({ ...reg, agents: [worker] })).toBeTruthy();
  expect(
    checkRegistry({
      ...reg,
      agents: [
        agent,
        ...Array.from({ length: 9 }, (_, i) => ({
          ...worker,
          name: "a" + i,
          id: String(i),
        })),
      ],
    }),
  ).toMatch(/eight/);
});
it("delegates and returns a combined offline result", async () => {
  const events: string[] = [];
  const result = await execute(
    { ...job, engine: "local" },
    "test",
    undefined,
    new AbortController().signal,
    (e) => events.push(e.kind),
    vi.fn(),
  );
  expect(events).toEqual([
    "started",
    "assigned",
    "started",
    "completed",
    "review",
    "completed",
  ]);
  expect(result).toContain("Friday");
  expect(result).toContain("Relay");
});
it("never generates after refusal", async () => {
  const port = {
    agentBegin: vi.fn(async () => false),
    agentEnd: vi.fn(async () => {}),
    agentGenerate: vi.fn(async () => ""),
  };
  await expect(
    execute(
      { ...job, engine: "codex" },
      "test",
      port,
      new AbortController().signal,
      vi.fn(),
      vi.fn(),
    ),
  ).rejects.toMatchObject({ name: "AbortError" });
  expect(port.agentGenerate).not.toHaveBeenCalled();
});
