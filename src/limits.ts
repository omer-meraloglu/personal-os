export type Subscription = "claude" | "codex";
export type Limits = { session?: number; weekly?: number };
// Only inspect rendered rows of a managed CLI. Do not retain screen text.
export function parseLimits(kind: Subscription, lines: string[]): Limits {
  const out: Limits = {};
  for (let i = 0; i < lines.length; i++) {
    const row = lines[i].replace(/^[\s│┃║╭┌]+/, "");
    const match =
      kind === "claude"
        ? /^(Current session|Current week(?:\s*\(all models\))?)(?!\s*\()(?:\s|:|$)/i.exec(
            row,
          )
        : /^(5h limit|week(?:ly)? limit|7d limit)\s*:/i.exec(row);
    if (!match) continue;
    const key = /session|5h/i.test(match[1]) ? "session" : "weekly";
    const block = [row.slice(match[0].length), ...lines.slice(i + 1, i + 3)]
      .join(" ")
      .split(
        /current (?:week|session)|weekly limit|7d limit|context window|resets/i,
      )[0];
    const amount =
      /(?:^|[\s│┃║\]])(100|[1-9]?\d)\s*%\s*(used|left|remaining)\b/i.exec(
        block,
      );
    if (amount)
      out[key] =
        amount[2].toLowerCase() === "used"
          ? 100 - Number(amount[1])
          : Number(amount[1]);
  }
  return out;
}
type Snapshot = Limits & { at: number };
let values: Partial<Record<Subscription, Snapshot>> = {};
const observers = new Set<() => void>();
export const snapshots = () => values;
export function watch(fn: () => void) {
  observers.add(fn);
  return () => {
    observers.delete(fn);
  };
}
export function report(kind: Subscription, limits: Limits) {
  if (limits.session === undefined && limits.weekly === undefined) return;
  values = { ...values, [kind]: { ...limits, at: Date.now() } };
  observers.forEach((fn) => fn());
}
