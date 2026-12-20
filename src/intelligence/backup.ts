import { z } from "zod";
import { type Entry, routines, shelves, normalized } from "./data";

const item = z
  .object({
    id: z.uuid(),
    kind: z.enum([...shelves, "Receipt"]),
    title: z.string().trim().min(1).max(250),
    body: z.string().max(1500000),
    at: z.number().int().min(0).max(8640000000000000),
    question: z.string().max(8000).optional(),
    source: z.string().max(500).optional(),
    category: z.string().max(500).optional(),
    confidence: z.enum(["Confirmed", "Tentative"]).optional(),
    date: z.string().max(24).optional(),
    done: z.boolean().optional(),
    refs: z.array(z.uuid()).max(12).optional(),
    repeat: z.enum(["Once", "Daily", "Weekly"]).optional(),
    filter: z.string().max(100).optional(),
  })
  .refine(
    (r) => r.kind !== "Workflows" || routines.some((s) => s === r.category),
  )
  .refine(
    (r) =>
      !r.date ||
      (/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(r.date) &&
        Number.isFinite(new Date(r.date).getTime())),
  );
const archive = z.object({
  version: z.literal(1),
  workspace: z.string().min(1).max(100),
  records: z.array(item).max(5000),
});

// Leave out derived vectors. A restored library can be reindexed locally.
export function backup(workspace: string, rows: Entry[]) {
  return JSON.stringify({
    version: 1,
    workspace,
    records: rows.map((row) => ({
      ...row,
      vector: undefined,
      index: undefined,
      passages: undefined,
    })),
  });
}

// Never let an imported ID, undo receipt or schedule affect existing records.
export function restorePlan(raw: string, existing: Entry[]) {
  if (raw.length > 16 * 1024 * 1024) throw Error("Oversized copy");
  const parsed = archive.parse(JSON.parse(raw));
  const used = new Set(existing.map((row) => row.id));
  const incoming = new Set<string>();
  const memories = new Set(
    existing.filter((r) => r.kind === "Memory").map((r) => normalized(r.title)),
  );
  const dates = new Set(
    existing.filter((r) => r.kind === "Calendar").map((r) => r.date),
  );
  const threads = new Map<string, string>();
  const add: Entry[] = [];
  for (const row of parsed.records) {
    if (incoming.has(row.id)) throw Error("Duplicate record identity");
    incoming.add(row.id);
    if (used.has(row.id)) continue;
    if (row.kind === "Memory") {
      if (memories.has(normalized(row.title))) continue;
      memories.add(normalized(row.title));
    }
    if (row.kind === "Calendar") {
      if (!row.date || dates.has(row.date)) continue;
      dates.add(row.date);
    }
    const imported: Entry = {
      ...row,
      source: "Restored copy",
      refs: undefined,
    };
    if (row.kind === "Chats") {
      const key = row.source || row.id;
      if (!threads.has(key)) threads.set(key, crypto.randomUUID());
      imported.source = threads.get(key);
      imported.refs = row.refs;
    }
    if (row.kind === "Workflows") {
      imported.done = true;
      imported.repeat = "Once";
    }
    add.push(imported);
  }
  const allowed = new Set(add.map((r) => r.id));
  for (const row of add)
    if (row.refs) row.refs = row.refs.filter((id) => allowed.has(id));
  return {
    from: parsed.workspace,
    add,
    skipped: parsed.records.length - add.length,
  };
}
