import brand from "../desktop/brand.json";
import { z } from "zod";
export const themes = ["Classical", "Midnight", "Light Glass"] as const;
export const routes = [
  "Build",
  "Terminal",
  "Apps",
  "Agents",
  "Computers",
  "Usage",
  "Settings",
  "Brand Deals",
  "Home",
  "Library",
  "Models",
  "Privacy",
] as const;
export type Route = (typeof routes)[number];
export const uid = () => crypto.randomUUID();
const name = z.string().trim().min(1).max(100),
  number = z.number().finite();
const panel = z.object({
  id: z.uuid(),
  name,
  kind: z.enum(["shell", "zsh", "bash", "claude", "codex", "note"]),
  x: number,
  y: number,
  w: number.min(280),
  h: number.min(165),
  min: z.boolean().optional(),
  max: z.boolean().optional(),
  text: z.string().max(50000).optional(),
  group: z.string().optional(),
  cwd: z.string().optional(),
});
export type Panel = z.infer<typeof panel>;
const unique = (rows: { id: string }[]) =>
  new Set(rows.map((r) => r.id)).size === rows.length;
const panels = z.array(panel).refine(unique);
const view = z.object({ x: number, y: number, k: number.min(0.15).max(2) });
const space = z.object({
  id: z.uuid(),
  name,
  cwd: z.string().optional(),
  panels,
  view,
  star: z.boolean(),
  icon: z.number().int().min(0).max(4).optional(),
  folded: z.boolean().optional(),
  archived: z.boolean(),
  wall: z.enum(["harbor", "empire", "custom", "solid"]),
  saved: z.object({ panels, view }).optional(),
  events: z.array(
    z.object({ id: z.string(), name, time: number, status: z.string() }),
  ),
  last: number,
});
export type Space = z.infer<typeof space>;
const pct = number.min(0).max(100);
const schema = z
  .object({
    version: z.literal(1),
    spaces: z.array(space).min(1).refine(unique),
    current: z.uuid(),
    route: z.enum(routes),
    width: number.min(194).max(380),
    collapsed: z.boolean(),
    compact: z.boolean(),
    profile: name,
    theme: z.enum(themes),
    dim: pct,
    brightness: number.min(30).max(150),
    blur: pct,
    position: pct,
    opacity: pct,
    terminal: pct,
    font: number.min(10).max(24),
    accent: z.string().regex(/^#[a-f0-9]{6}$/i),
    motion: z.boolean(),
    solid: z.boolean(),
    contrast: z.boolean(),
    image: z
      .string()
      .startsWith("data:image/jpeg;base64,")
      .max(4000000)
      .optional(),
  })
  .refine(
    (s) =>
      s.spaces.some((w) => !w.archived && w.id === s.current) &&
      unique(s.spaces.flatMap((w) => w.panels)),
  );
export type State = z.infer<typeof schema>;
export const origin = { x: 0, y: 0, k: 1 };
export function create(name: string, cwd?: string): Space {
  return {
    id: uid(),
    name,
    cwd,
    view: origin,
    panels: [],
    events: [],
    star: false,
    archived: false,
    wall: "harbor",
    last: Date.now(),
  };
}
export function initial(): State {
  const w = create("Personal");
  w.panels = [
    {
      id: uid(),
      name: "Quick notes",
      kind: "note",
      x: 64,
      y: 145,
      w: 317,
      h: 305,
      text: "Workspace shortcuts\n\n⌘ K     Find a command\n⌘ T     Open a shell\n⌘ D     Split side by side\n⌘ 0     Fit windows\n⌘ B     Toggle sidebar\n\nDrag the canvas to pan.\nDouble-click a title to expand.\n\nEdit this note to make it yours.",
    },
    {
      id: uid(),
      name: "Local shell",
      kind: "shell",
      x: 401,
      y: 180,
      w: 545,
      h: 376,
    },
  ];
  if (typeof window !== "undefined" && window.innerWidth < 1360)
    w.view = fit(w.panels, window.innerWidth - 382, window.innerHeight);
  return {
    version: 1,
    current: w.id,
    spaces: [w],
    profile: "My Mac",
    route: "Build",
    width: 244,
    collapsed: false,
    compact: false,
    theme: "Classical",
    dim: 22,
    brightness: 100,
    blur: 1,
    position: 50,
    opacity: 48,
    terminal: 64,
    font: 13,
    accent: brand.accent,
    motion: false,
    solid: false,
    contrast: false,
  };
}
export function read(raw: string | null) {
  return raw === null ? initial() : schema.parse(JSON.parse(raw));
}
export function fit(p: Panel[], width: number, height: number) {
  const list = p.filter((a) => !a.min);
  if (!list.length) return origin;
  const left = Math.min(...list.map((a) => a.x)),
    top = Math.min(...list.map((a) => a.y)),
    w = Math.max(...list.map((a) => a.x + a.w)) - left,
    h = Math.max(...list.map((a) => a.y + a.h)) - top;
  const k = Math.max(0.15, Math.min(1, (width - 100) / w, (height - 145) / h));
  return {
    x: (width - w * k) / 2 - left * k + 15,
    y: (height - h * k) / 2 - top * k - 10,
    k,
  };
}
export function tile(p: Panel[], width: number, height: number) {
  const cols = Math.ceil(Math.sqrt(p.length)),
    rows = Math.ceil(p.length / cols),
    w = Math.max(340, (width - 80) / cols - 12),
    h = Math.max(210, (height - 135) / rows - 12);
  return p.map((a, i) => ({
    ...a,
    x: 62 + (i % cols) * (w + 12),
    y: 58 + Math.floor(i / cols) * (h + 12),
    w,
    h,
    min: false,
    max: false,
    group: undefined,
  }));
}
export function snap(n: number, targets: number[], dist = 9) {
  return targets.find((a) => Math.abs(a - n) < dist) ?? n;
}
