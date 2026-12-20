import type { Entry } from "./data";

export type Passage = { offset: number; code: string };
export function segments(text: string) {
  const parts: { offset: number; text: string }[] = [];
  for (let offset = 0; ; offset += 1440) {
    const part = text.slice(offset, offset + 1600);
    parts.push({ offset, text: part });
    if (offset + part.length >= text.length) return parts;
  }
}
export function compact(values: number[]) {
  const scale = values.reduce((n, v) => Math.max(n, Math.abs(v)), 0);
  if (!Number.isFinite(scale) || !scale || values.length > 32768)
    throw Error("Invalid embedding");
  return btoa(
    String.fromCharCode(
      ...values.map((v) => 128 + Math.round((v * 127) / scale)),
    ),
  );
}
export function nearest(row: Entry, query?: number[], model?: string) {
  let score = 0,
    offset = 0;
  if (!query?.length || !model || model !== row.index) return { score, offset };
  const norm = query.reduce((n, v) => n + v * v, 0);
  for (const part of row.passages || []) {
    const bytes = atob(part.code);
    if (bytes.length !== query.length) continue;
    let dot = 0,
      squared = 0;
    for (let i = 0; i < bytes.length; i++) {
      const v = bytes.charCodeAt(i) - 128;
      dot += query[i] * v;
      squared += v * v;
    }
    const current = dot / (Math.sqrt(squared * norm) || 1);
    if (current > score) {
      score = current;
      offset = part.offset;
    }
  }
  return { score, offset };
}
