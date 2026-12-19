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
import { parsePlan, type Delegation } from "../src/agents/delegate";
const delegation: Delegation = {
  providers: ["claude", "ollama"],
  limit: 2,
  review: true,
  parallel: true,
};
const planner = {
  name: "Writer",
  role: "Design",
  task: "Make a report",
  provider: "claude",
  after: 0,
};
const critic = {
  name: "QA",
  role: "Review",
  task: "Check claims",
  provider: "ollama",
  after: 1,
};
const dynamic = {
  ...job,
  engine: "codex" as const,
  model: "test",
  team: [],
  delegation,
};
it("creates isolated cross-provider sessions and respects dependencies", async () => {
  const sessions = new Map<string, string>();
  const prompts: string[] = [];
  const port = {
    agentBegin: vi.fn(async (id: string, provider: string) => {
      sessions.set(id, provider);
      return true;
    }),
    agentGenerate: vi.fn(async (id: string, prompt: string) => {
      prompts.push(prompt);
      if (prompts.length === 1)
        return JSON.stringify({ specialists: [planner, critic] });
      return sessions.get(id) + " report";
    }),
    agentEnd: vi.fn(async () => {}),
  };
  const output = vi.fn();
  expect(
    await execute(
      dynamic,
      "run",
      port,
      new AbortController().signal,
      vi.fn(),
      output,
    ),
  ).toBe("codex report");
  expect([...sessions.values()]).toEqual([
    "codex",
    "claude",
    "ollama",
    "codex",
  ]);
  expect(prompts[2]).toContain("claude report");
  expect(prompts[3]).toContain("ollama report");
  expect(prompts[4]).toContain("codex report");
  expect(output).toHaveBeenCalledTimes(3);
  expect(port.agentEnd).toHaveBeenCalledTimes(4);
});
it("rejects escalation, cycles, duplicate names, tools and over-budget plans", () => {
  for (const specialists of [
    [{ ...planner, provider: "codex" }],
    [critic],
    [planner, planner],
    [{ ...planner, tools: ["shell"] }],
    [planner, critic, { ...critic, name: "Other" }],
  ]) {
    expect(() =>
      parsePlan(JSON.stringify({ specialists }), delegation),
    ).toThrow();
  }
});
it("closes both sessions if a child launch is denied, never sends the child task", async () => {
  const port = {
    agentBegin: vi.fn(async (id: string) => id === "run"),
    agentGenerate: vi.fn(async () =>
      JSON.stringify({ specialists: [planner] }),
    ),
    agentEnd: vi.fn(async () => {}),
  };
  await expect(
    execute(
      dynamic,
      "run",
      port,
      new AbortController().signal,
      vi.fn(),
      vi.fn(),
    ),
  ).rejects.toMatchObject({ name: "AbortError" });
  expect(port.agentGenerate).toHaveBeenCalledTimes(1);
  expect(port.agentEnd).toHaveBeenCalledTimes(2);
});
it("pauses the queue and consumes direction at the next handoff", async () => {
  let paused = false;
  const gate = vi.fn(async () => {
    paused = true;
  });
  const port = {
    agentBegin: vi.fn(async () => true),
    agentGenerate: vi.fn(async () =>
      paused ? "done" : JSON.stringify({ specialists: [planner] }),
    ),
    agentEnd: vi.fn(async () => {}),
  };
  await execute(
    { ...dynamic, gate, direction: () => "Check dates" },
    "run",
    port,
    new AbortController().signal,
    vi.fn(),
    vi.fn(),
  );
  expect(port.agentGenerate.mock.calls[1][1]).toContain("Check dates");
  expect(gate).toHaveBeenCalledTimes(3);
});
it("routes one manager-requested revision to the original provider only", async () => {
  const answers = [
    JSON.stringify({ specialists: [planner] }),
    "draft",
    JSON.stringify({ index: 1, request: "clarify" }),
    "fixed",
    "final",
  ];
  const prompts: string[] = [];
  const port = {
    agentBegin: vi.fn(async () => true),
    agentEnd: vi.fn(async () => {}),
    agentGenerate: vi.fn(async (_id: string, prompt: string) => {
      prompts.push(prompt);
      return answers.shift()!;
    }),
  };
  const result = await execute(
    { ...dynamic, delegation: { ...delegation, review: false, revise: true } },
    "m",
    port,
    new AbortController().signal,
    vi.fn(),
    vi.fn(),
  );
  expect(result).toBe("final");
  expect(prompts[3]).toContain("draft");
  expect(prompts[4]).toContain("fixed");
  expect(port.agentBegin.mock.calls.map((r) => r[1])).toEqual([
    "codex",
    "claude",
    "claude",
  ]);
});
it("cancels the manager and in-flight child before dispatching any dependent", async () => {
  const controller = new AbortController();
  const sessions: string[] = [];
  const port = {
    agentBegin: vi.fn(async (id: string) => {
      sessions.push(id);
      return true;
    }),
    agentEnd: vi.fn(async () => {}),
    agentGenerate: vi.fn(async (id: string) => {
      if (id === "manager")
        return JSON.stringify({ specialists: [planner, critic] });
      controller.abort();
      throw controller.signal.reason;
    }),
  };
  await expect(
    execute(dynamic, "manager", port, controller.signal, vi.fn(), vi.fn()),
  ).rejects.toMatchObject({ name: "AbortError" });
  expect(sessions).toHaveLength(2);
  expect(port.agentEnd.mock.calls.map((c) => c[0])).toEqual(sessions);
});
