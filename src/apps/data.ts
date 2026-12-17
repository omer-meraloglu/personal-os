import { z } from "zod";
import { useState } from "react";

const name = z.string().trim().min(1).max(80);
const amount = z.number().nonnegative().max(1e9);
const count = amount.int();
export const usage = z.object({
  id: name,
  date: z.iso.date(),
  provider: name,
  model: name,
  agent: name,
  project: name,
  cost: amount.nullable(),
  input: count,
  output: count,
});
export type RecordRow = z.infer<typeof usage>;
export const stages = [
  "Inquiry",
  "Negotiation",
  "Contracted",
  "Paid",
  "Lost",
] as const;
export const deal = z.object({
  id: name,
  brand: name,
  title: name,
  stage: z.enum(stages),
  value: amount,
});
export function readRows<T>(text: string | null, schema: z.ZodType<T>) {
  if (text === null) return [];
  const rows = z.array(schema).max(20000).parse(JSON.parse(text));
  return rows;
}
export function useLedger<T>(key: string, schema: z.ZodType<T>) {
  const [data, set] = useState(() => {
    try {
      return {
        rows: readRows(localStorage.getItem(key), schema),
        locked: false,
      };
    } catch {
      return { rows: [] as T[], locked: true };
    }
  });
  const [error, report] = useState("");
  function save(rows: T[]) {
    if (data.locked) return false;
    try {
      const text = JSON.stringify(rows);
      const next = readRows(text, schema);
      localStorage.setItem(key, text);
      set({ rows: next, locked: false });
      report("");
      return true;
    } catch {
      report("Unable to save. Check the values and available local storage.");
      return false;
    }
  }
  return {
    rows: data.rows,
    save,
    error: data.locked
      ? "Saved records are invalid. Writes paused to protect the original data."
      : error,
  };
}
export function day(delta = 0) {
  const d = new Date();
  d.setDate(d.getDate() + delta);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    n,
  );
export const compact = (n: number) =>
  new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);
export function simulation() {
  const models = [
    ["Claude", "Sonnet"],
    ["Codex", "GPT-5"],
    ["Claude", "Opus"],
    ["Codex", "GPT-5 mini"],
  ];
  return Array.from({ length: 120 }, (_, i) => {
    const [provider, model] = models[i % 4]!;
    const d = Math.floor(i / 4);
    const input = Math.round(
      (Math.cos(d * 1.5 + i) * 0.43 + 0.53) *
        [1, 0.1, 1.5, 0.12][i % 4]! *
        (1 + 5 * Math.pow(Math.cos(d * 0.35), 8)) *
        130000,
    );
    return {
      date: day(d - 29),
      id: "example-" + i,
      agent: ["Developer", "Reviewer", "Architect", "Planner"][i % 4]!,
      project: ["Atlas", "Archive", "Studio"][i % 3]!,
      model,
      provider,
      input,
      output: Math.round(input * 0.21),
      cost: Math.round(input * 0.003) / 100,
    };
  });
}
export const tokens = (row: RecordRow) => row.input + row.output;
export function aggregate(
  rows: RecordRow[],
  key: "model" | "agent" | "project" | "date" | "provider",
) {
  const groups = new Map<
    string,
    { cost: number; tokens: number; unknown: number; count: number }
  >();
  for (const row of rows) {
    const v = groups.get(row[key]) ?? {
      cost: 0,
      tokens: 0,
      unknown: 0,
      count: 0,
    };
    if (row.cost === null) v.unknown++;
    else v.cost += row.cost;
    v.count++;
    v.tokens += tokens(row);
    groups.set(row[key], v);
  }
  return Array.from(groups, ([label, v]) => ({ label, ...v })).sort(
    (a, b) => b.tokens - a.tokens,
  );
}
export type Period = "Daily" | "Weekly" | "Monthly";
export function periodStart(date: string, period: Period) {
  if (period === "Daily") return date;
  if (period === "Monthly") return date.slice(0, 7);
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
