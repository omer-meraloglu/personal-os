import { z } from "zod";

export const registry = z.object({
  departments: z.array(z.string().min(1).max(40)),
  agents: z.array(
    z.object({
      id: z.string(),
      name: z.string().min(1).max(60),
      dept: z.string(),
      role: z.string().max(200),
      note: z.string().max(5000),
      manager: z.boolean().optional(),
      reportsTo: z.string().optional(),
      instructions: z.string().max(2000).optional(),
      skill: z.enum(["brief", "actions", "risks", "topics"]).optional(),
    }),
  ),
});
export type Registry = z.infer<typeof registry>;
export type Agent = Registry["agents"][number];
export type Lifecycle = {
  id: string;
  time: number;
  name: string;
  status: string;
};
export const hues = [
  "#c4a5ff",
  "#81c5ff",
  "#78ded7",
  "#a6d493",
  "#f6b764",
  "#ef92ac",
];
const groups = {
  Engineering: [
    "CTO",
    "Architect",
    "API engineer",
    "UI engineer",
    "QA",
    "Reviewer",
    "Release",
  ],
  Operations: [
    "Director",
    "Scheduler",
    "Infrastructure",
    "Compliance",
    "Security",
  ],
  Clients: ["Accounts", "Onboarding", "Success", "Support", "Partnerships"],
  Finance: ["Controller", "Analyst", "Budget", "Forecasts"],
  Growth: ["Strategy", "Brand", "Copy", "Campaigns", "Social", "Search"],
  Product: [
    "Product lead",
    "Research",
    "UX designer",
    "Visual design",
    "Accessibility",
  ],
};
export const sample: Registry = {
  departments: Object.keys(groups),
  agents: Object.entries(groups).flatMap(([dept, list]) =>
    list.map((name, i) => ({
      id: name,
      name,
      dept,
      role: i ? "Specialist" : "Department lead",
      note: "",
    })),
  ),
};
export function read(raw: string | null): Registry {
  try {
    return registry.parse(JSON.parse(raw || ""));
  } catch {
    return { agents: [], departments: [] };
  }
}
export type Kind =
  | "started"
  | "assigned"
  | "completed"
  | "failed"
  | "approval"
  | "approved"
  | "changed"
  | "review"
  | "stopped"
  | "status";
export type RecordEvent = {
  schema: 1;
  seq: number;
  id: string;
  at: number;
  agent: string;
  kind: Kind;
  detail: string;
  origin: "simulation" | "pty" | "import" | "team";
  from?: string;
  artifact?: string;
  tokens?: number;
};
export function history(
  steps: [string, Kind, string, string?, string?, number?][],
): RecordEvent[] {
  return steps.map(([agent, kind, detail, from, artifact, tokens], i) => ({
    schema: 1,
    seq: i + 1,
    id: "preview-" + i,
    at: Date.UTC(2026, 11, 12, 9, 42, i * 9),
    agent,
    kind,
    detail,
    from,
    artifact,
    tokens,
    origin: "simulation",
  }));
}
export const demo = history([
  ["CTO", "started", "Received checkout accessibility request"],
  ["Architect", "assigned", "Plan changes to checkout state", "CTO"],
  [
    "Architect",
    "completed",
    "Split the work at the validation boundary",
    undefined,
    "plan.md",
    821,
  ],
  [
    "API engineer",
    "assigned",
    "Expose field errors through the validation API",
    "CTO",
  ],
  ["UI engineer", "assigned", "Connect labels to validation errors", "CTO"],
  ["API engineer", "started", "Updating error codes"],
  ["UI engineer", "started", "Binding inline form hints"],
  [
    "API engineer",
    "changed",
    "Added field identifiers",
    undefined,
    "validation.ts",
    1530,
  ],
  ["API engineer", "completed", "Validation contract ready"],
  [
    "UI engineer",
    "completed",
    "Error hints attached",
    undefined,
    "Checkout.tsx",
    1244,
  ],
  ["QA", "assigned", "Verify keyboard and screen reader flows", "CTO"],
  [
    "QA",
    "failed",
    "Keyboard focus test failed on invalid email",
    undefined,
    "focus.spec.ts",
    507,
  ],
  ["UI engineer", "assigned", "Correct first error focus", "QA"],
  [
    "UI engineer",
    "changed",
    "Focused the first invalid input",
    undefined,
    "Checkout.tsx",
    711,
  ],
  ["UI engineer", "completed", "Correction ready for verification"],
  [
    "QA",
    "completed",
    "All 14 checkout checks passed",
    undefined,
    "focus.spec.ts",
    382,
  ],
  ["Reviewer", "review", "Independent review of focus handling", "CTO"],
  ["Reviewer", "completed", "No blocking findings", undefined, undefined, 594],
  ["Release", "approval", "Awaiting human approval to deliver", "CTO"],
  ["Release", "approved", "Delivery authorized in scenario"],
  [
    "Release",
    "completed",
    "Prepared release candidate",
    undefined,
    "changes.diff",
  ],
  ["CTO", "completed", "Checkout request complete"],
]);
export function sessions(events: Lifecycle[]) {
  const map = new Map<string, Agent>();
  const log: RecordEvent[] = [];
  const seen = new Set<string>();
  for (const { id, name, time, status } of [...events].sort(
    (a, b) => a.time - b.time,
  )) {
    const key = JSON.stringify([id, time, status]);
    if (seen.has(key)) continue;
    seen.add(key);
    map.set(id, {
      id,
      name,
      dept: "Local sessions",
      role: "Terminal process",
      note: "",
    });
    log.push({
      schema: 1,
      id: key,
      seq: log.length + 1,
      at: time,
      agent: id,
      origin: "pty",
      kind: /^(running|live)$/i.test(status)
        ? "started"
        : /failed|error|^exited [1-9]/i.test(status)
          ? "failed"
          : /exit|closed|stopped|disconnected/i.test(status)
            ? "stopped"
            : "status",
      detail: status,
    });
  }
  return { agents: [...map.values()], log };
}
export function snapshot(log: RecordEvent[], cursor: number) {
  const states = new Map<string, RecordEvent>();
  for (let i = 0; i <= Math.min(cursor, log.length - 1); i++) {
    const row = log[i];
    states.set(row.agent, row);
  }
  return states;
}
export const active = (event?: RecordEvent) =>
  !!event && ["assigned", "started", "changed", "review"].includes(event.kind);
