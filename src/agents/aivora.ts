import { z } from "zod";
import type { Agent, RecordEvent, Kind } from "./model";
const identifier = z.string().regex(/^[a-zA-Z0-9._:-]{1,100}$/);
const page = z.object({
  items: z
    .array(
      z.object({
        id: z.number().int().positive(),
        kind: z
          .string()
          .max(80)
          .regex(/^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/),
        timestamp: z.iso.datetime({ offset: true }),
        project: identifier,
        member: identifier.nullish(),
        task: identifier.nullish(),
        delivery: z.literal("replay").optional(),
      }),
    )
    .min(1)
    .max(10000),
  next_after: z.number().int(),
  limit: z.number().int().positive(),
  has_more: z.boolean(),
});
const kinds = new Map<string, Kind>([
  ["task.completed", "completed"],
  ["approval.requested", "approval"],
]);
// Only caller-selected replay pages. Never keep raw outcome or reference fields.
export function importHistory(text: string) {
  if (text.length > 5_000_000) throw Error();
  const { items, next_after, has_more, limit } = page.parse(JSON.parse(text));
  const project = items[0].project;
  const members = new Map<string, Agent>();
  const log: RecordEvent[] = [];
  if (items.length > limit) throw Error();
  for (const e of items.sort((a, b) => a.id - b.id)) {
    if (
      e.project !== project ||
      e.id > next_after ||
      log.at(-1)?.id === String(e.id)
    )
      throw Error();
    const agent = "history:" + (e.member || "");
    members.set(agent, {
      id: agent,
      name: e.member || "Project",
      role: "Historical record",
      dept: "Engineering",
      note: "",
    });
    log.push({
      schema: 1,
      seq: log.length + 1,
      id: String(e.id),
      origin: "import",
      at: Date.parse(e.timestamp),
      agent,
      detail: "#" + e.id + " · " + e.kind + (e.task ? " · " + e.task : ""),
      kind: kinds.get(e.kind) || "status",
    });
  }
  return {
    project,
    more: has_more,
    agents: [...members.values()],
    departments: ["Engineering"],
    log,
  };
}
