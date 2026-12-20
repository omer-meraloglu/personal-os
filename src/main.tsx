import Subscriptions from "./Subscriptions";
import brand from "../desktop/brand.json";
import {
  useSyncExternalStore,
  lazy,
  Suspense,
  useEffect,
  useState,
  type CSSProperties,
} from "react";
import { createRoot } from "react-dom/client";
import {
  Command,
  GraduationCap,
  Plus,
  ChevronRight,
  ChevronDown,
  Folder,
  FolderGit2,
  Monitor,
  Blocks,
  Box,
  Orbit,
  SquareTerminal,
  ChartNoAxesColumn,
  Settings,
  Search,
  Star,
  MoreHorizontal,
  ArrowUp,
  StickyNote,
  FolderOpen,
  House,
  BookOpen,
  Cpu,
  ShieldCheck,
  ArchiveRestore,
  SlidersHorizontal,
  Layers,
  BriefcaseBusiness,
} from "lucide-react";
import {
  read,
  create,
  uid,
  fit,
  tile,
  themes,
  routes,
  type State,
  type Space,
  type Panel,
  type Route,
} from "./model";
import Canvas, { drag } from "./Canvas";
import { runStore, stopTeams } from "./agents/runner";

import "./style.css";
import Tutorial from "./Tutorial";
const Agents = lazy(() => import("./agents")),
  Usage = lazy(() => import("./apps/Usage")),
  Deals = lazy(() => import("./apps/Deals")),
  Home = lazy(() => import("./intelligence/Home"));
const modules = routes.map((name, i) => ({
  name,
  icon: [
    Blocks,
    SquareTerminal,
    Box,
    Orbit,
    Monitor,
    ChartNoAxesColumn,
    Settings,
    BriefcaseBusiness,
    House,
    BookOpen,
    Cpu,
    ShieldCheck,
  ][i],
  shortcut: i < 5 ? "⌘" + (i + 1) : "",
}));
type Dialog = { title: string; value?: string; submit: (name: string) => void };
type Info = Awaited<ReturnType<NonNullable<Window["os"]>["info"]>>;
const fresh = new Set<string>();
const api = window.os;
function Desktop({ initial }: { initial: State }) {
  const [destination, direct] = useState({ page: "", query: "", key: 0 });
  const [tour, setTour] = useState(false);
  const [s, set] = useState(initial),
    [error, fail] = useState(""),
    [info, describe] = useState<Info>(),
    [git, repo] = useState(false);
  const [live, update] = useState<Record<string, string>>({}),
    [q, search] = useState(""),
    [menu, show] = useState(""),
    [dialog, ask] = useState<Dialog>(),
    [palette, input] = useState<string>(),
    [cursor, highlight] = useState(0),
    [agent, select] = useState({ view: "Orbit", query: "", key: 0 }),
    fold = s.spaces.filter((a) => a.folded).map((a) => a.id);
  const w = s.spaces.find((a) => a.id === s.current)!,
    p = w.panels.filter((a) => !a.min).at(-1);
  const team = runStore(w.id);
  const teamStatus = useSyncExternalStore(team.subscribe, team.snapshot);
  const activeTeam = teamStatus.runs[0]?.state === "running";
  const canvas = s.route === "Build" || s.route === "Terminal";
  const patch = (d: Partial<State>) => set((old) => ({ ...old, ...d }));
  const change = (d: Partial<Space>, id = w.id) =>
    set((old) => ({
      ...old,
      spaces: old.spaces.map((a) => (a.id === id ? { ...a, ...d } : a)),
    }));
  const size = () => {
    const r = document.querySelector(".canvas:not([hidden])");
    return [
      r?.clientWidth || innerWidth - 380,
      r?.clientHeight || innerHeight,
    ] as const;
  };
  function navigate(route: Route, view = "Orbit", query = "") {
    patch({ route });
    if (["Home", "Library", "Privacy", "Models"].includes(route))
      direct((d) => ({
        page: view === "Orbit" ? "" : view,
        query,
        key: d.key + 1,
      }));
    if (route === "Agents") select({ view, query, key: Date.now() });
    show("");
  }
  function activate(a: Space) {
    patch({ current: a.id, route: "Build" });
    change({ last: Date.now(), archived: false }, a.id);
    show("");
    search("");
  }
  function add(a: Space) {
    patch({ spaces: [...s.spaces, a] });
    activate(a);
  }
  function prompt(
    title: string,
    value: string | undefined,
    submit: Dialog["submit"],
  ) {
    ask({ title, value, submit });
    show("");
  }
  function focus(id: string) {
    const target = w.panels.find((a) => a.id === id);
    if (target)
      change({
        panels: [
          ...w.panels
            .filter((a) => a !== target)
            .map((a) => (a.max ? { ...a, max: false } : a)),
          { ...target, min: false },
        ],
      });
  }
  function status(space: string, id: string, status: string, exit?: number) {
    const label = status + (exit == null ? "" : " " + exit);
    update((old) => ({ ...old, [id]: label }));
    const time = Date.now();
    set((old) => ({
      ...old,
      spaces: old.spaces.map((a) => {
        const panel = a.panels.find((b) => b.id === id);
        if (a.id !== space || !panel) return a;
        if (
          status === "disconnected" &&
          !["starting", "running"].includes(
            a.events.findLast((e) => e.id === id)?.status ?? "",
          )
        )
          return a;
        return {
          ...a,
          events: [
            ...a.events,
            { id, time, name: panel.name, status: label },
          ].slice(-10000),
        };
      }),
    }));
  }
  function workspace(action: string, a: Space) {
    show("");
    if (action === "Rename")
      prompt("Rename workspace", a.name, (name) => change({ name }, a.id));
    if (action === "Change icon")
      change({ icon: ((a.icon ?? 0) + 1) % 5 }, a.id);
    if (action === "Favorite") change({ star: !a.star }, a.id);
    if (action === "Duplicate")
      add({
        ...create((a.name + " copy").slice(0, 100), a.cwd),
        wall: a.wall,
        icon: a.icon,
        view: a.view,
        panels: a.panels.map((b) => ({ ...b, id: uid() })),
      });
    if (action === "Archive")
      prompt("Archive workspace and stop its sessions?", undefined, () => {
        runStore(a.id).cancel();
        const next = s.spaces.find((b) => b !== a && !b.archived);
        change({ archived: true }, a.id);
        a.panels.forEach((b) => {
          fresh.delete(b.id);
          update((old) => ({ ...old, [b.id]: "disconnected" }));
        });
        if (a === w) {
          if (next) activate(next);
          else {
            const empty = create("Personal");
            set((old) => ({
              ...old,
              current: empty.id,
              spaces: [...old.spaces, empty],
            }));
          }
        }
      });
  }
  async function folder(newSpace: boolean) {
    try {
      if (!api) throw Error();
      const dir = await api.folder();
      if (dir) {
        if (newSpace)
          add(create(dir.split("/").at(-1)?.slice(0, 100) || "Project", dir));
        else change({ cwd: dir });
      }
    } catch {
      fail("Use the desktop app to select a local directory.");
    }
  }
  async function launchTerminal(kind: string) {
    if (kind !== "claude" && kind !== "codex") {
      act(kind);
      return;
    }
    if (!api) return;
    try {
      const state = await api.aiStatus();
      if (state.mode === "local")
        await api.aiConfigure({
          mode: "subscriptions",
          model: state.model,
          provider: state.provider,
          context: state.context,
          embedding: state.embedding,
        });
      act(kind);
    } catch {
      fail("Subscription terminal was not opened. Check Models and Settings.");
    }
  }
  function act(action: string, target = p) {
    const [width, height] = size(),
      list = w.panels;
    const edit = (d: Partial<Panel>) =>
      change({ panels: list.map((a) => (a === target ? { ...a, ...d } : a)) });
    switch (action) {
      case "canvas":
        return navigate("Build");
      case "new":
        return prompt("New workspace", "", (name) => add(create(name)));
      case "sidebar":
        return patch({ collapsed: !s.collapsed });
      case "rename":
        if (target)
          prompt("Rename window", target.name, (name) => edit({ name }));
        return;
      case "min":
        return edit({ min: true, max: false });
      case "max":
        return edit({ max: !target?.max });
      case "ungroup":
        return edit({ group: undefined });
      case "group":
        return change({ panels: list.map((a) => ({ ...a, group: "all" })) });
      case "save":
        return change({ saved: { panels: list, view: w.view } });
      case "restore":
        if (w.saved) {
          const saved = w.saved;
          const restored = saved.panels.map((a) => ({
            ...a,
            text: list.find((b) => b.id === a.id)?.text ?? a.text,
          }));
          change({
            view: saved.view,
            panels: [
              ...restored,
              ...list
                .filter((a) => !restored.some((b) => a.id === b.id))
                .map((a) => ({ ...a, min: true, max: false })),
            ],
          });
        }
        return;
      case "close":
        if (target) {
          const close = () => {
            fresh.delete(target.id);
            change({
              panels: list.filter((a) => a !== target),
              events:
                target.kind === "note"
                  ? w.events
                  : [
                      ...w.events,
                      {
                        id: target.id,
                        name: target.name,
                        time: Date.now(),
                        status: "closed",
                      },
                    ].slice(-10000),
            });
          };
          if (target.text || ["running", "starting"].includes(live[target.id]))
            prompt(
              target.text ? "Delete this note?" : "End this session?",
              undefined,
              close,
            );
          else close();
        }
        return;
      case "fit":
        navigate("Build");
        return change({
          view: fit(list, width, height),
          panels: list.map((a) => ({ ...a, max: false })),
        });
      case "tile": {
        const panels = tile(list, width, height);
        return change({ panels, view: fit(panels, width, height) });
      }
      case "split":
      case "shell":
      case "zsh":
      case "bash":
      case "codex":
      case "claude":
      case "note": {
        navigate(
          s.route === "Terminal" && action !== "note" && action !== "split"
            ? "Terminal"
            : "Build",
        );
        const kind = action === "split" ? "shell" : action;
        const id = uid(),
          offset = (list.length % 6) * 26;
        const a: Panel = {
          id,
          kind,
          name:
            {
              shell: "Shell",
              zsh: "Zsh",
              bash: "Bash",
              codex: "Codex",
              claude: "Claude Code",
              note: "Note",
            }[kind] +
            " " +
            (list.length + 1),
          cwd: w.cwd,
          x: (90 + offset - w.view.x) / w.view.k,
          y: (100 + offset - w.view.y) / w.view.k,
          w: Math.max(360, Math.min(width - 140, 620)),
          h: Math.max(230, Math.min(405, height - 230)),
        };
        if (kind !== "note") fresh.add(id);
        const all = [...list.map((b) => ({ ...b, max: false })), a];
        const panels = action === "split" ? tile(all, width, height) : all;
        change({ panels, view: fit(panels, width, height) });
        return;
      }
    }
  }
  const commands: [string, () => void][] = [
    ...modules.map(
      (m) => ["Open " + m.name, () => navigate(m.name)] as [string, () => void],
    ),
    ...Object.entries({
      new: "Create workspace",
      shell: "New terminal",
      note: "New note",
      tile: "Tile windows",
      fit: "Fit all windows",
      save: "Save layout",
      ...(w.saved ? { restore: "Restore layout" } : {}),
      group: "Group windows",
      sidebar: "Toggle sidebar",
    }).map(
      ([k, v]) =>
        [
          v,
          () => {
            navigate("Build");
            act(k);
          },
        ] as [string, () => void],
    ),
    ...[
      "Memory",
      "Knowledge",
      "Notes",
      "Tasks",
      "Calendar",
      "Workflows",
      "Chats",
    ].map(
      (kind) =>
        ["Open " + kind, () => navigate("Library", kind)] as [
          string,
          () => void,
        ],
    ),
    ["Open local project", () => folder(true)],
    ["Demo · Pending approvals", () => navigate("Agents", "Approvals")],
    ["Engineering · Agent Map", () => navigate("Agents", "Agent Map")],
    ["Manage agents", () => navigate("Agents", "Studio")],
    ["Run agent task", () => navigate("Agents", "Runs")],
    ["Execution timeline", () => navigate("Agents", "Activity")],
    ...themes.map(
      (theme) =>
        ["Theme · " + theme, () => patch({ theme })] as [string, () => void],
    ),
    ...s.spaces.map(
      (a) =>
        [
          (a.archived ? "Restore " : "Workspace · ") + a.name,
          () => activate(a),
        ] as [string, () => void],
    ),
    [
      "Stop all sessions",
      () =>
        prompt(
          "Stop all local sessions?",
          undefined,
          () => (stopTeams(), api?.stopAll()),
        ),
    ],
  ];
  const matches = commands.filter(([name]) =>
    name.toLowerCase().includes((palette || "").toLowerCase()),
  );
  if (palette?.trim())
    matches.push([
      "Find agent · " + palette,
      () => navigate("Agents", "Orbit", palette),
    ]);
  if (palette?.trim())
    matches.push([
      "Search library · " + palette,
      () => navigate("Library", "All", palette),
    ]);
  function run(i: number) {
    matches[i]?.[1]();
    input(undefined);
  }
  function open() {
    input("");
    highlight(0);
  }
  useEffect(() => {
    api
      ?.info()
      .then(describe)
      .catch(() => fail("Device information unavailable."));
  }, []);
  useEffect(() => {
    repo(false);
    if (w.cwd)
      api
        ?.isRepo(w.cwd)
        .then(repo)
        .catch(() => fail("Choose the project folder again."));
  }, [w.cwd]);
  useEffect(() => {
    const save = () => {
      try {
        const data = JSON.stringify(s);
        if (api)
          api.save(data).catch(() => fail("Could not save this workspace."));
        else localStorage.setItem("desktop", data);
      } catch {
        fail("Storage full. Changes may be lost.");
      }
    };
    const timer = setTimeout(save, 60);
    window.addEventListener("pagehide", save);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", save);
    };
  }, [s]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (tour) return;
      if (e.key === "Escape") {
        input(undefined);
        ask(undefined);
        show("");
        return;
      }
      if (dialog || palette !== undefined || !e.metaKey) return;
      if (canvas && p && e.altKey && e.key.startsWith("Arrow")) {
        const dx =
          e.key === "ArrowLeft" ? -16 : e.key === "ArrowRight" ? 16 : 0;
        const dy = e.key === "ArrowUp" ? -16 : e.key === "ArrowDown" ? 16 : 0;
        change({
          panels: w.panels.map((a) =>
            a !== p
              ? a
              : e.shiftKey
                ? {
                    ...a,
                    w: Math.max(320, a.w + dx),
                    h: Math.max(190, a.h + dy),
                  }
                : { ...a, x: a.x + dx, y: a.y + dy },
          ),
        });
        e.preventDefault();
        return;
      }
      const k = e.key.toLowerCase(),
        n = Number(k);
      if (k === "." && canvas) act("max");
      else if (n >= 1 && n <= 5) navigate(routes[n - 1]);
      else if (k === "j") navigate("Home");
      else if (k === "k") open();
      else if (k === ",") navigate("Settings");
      else if (k === "n") act("new");
      else if (k === "b") act("sidebar");
      else if (k === "t") act("shell");
      else if (k === "d") act("split");
      else if (k === "0") act("fit");
      else if (k === "]") {
        const next = w.panels[0];
        if (next) focus(next.id);
      } else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  });
  const wall =
    w.wall === "custom"
      ? s.image
      : w.wall === "solid"
        ? null
        : "./" + w.wall + ".jpg";
  const css = {
    fontFamily: brand.font,
    "--display": brand.display,
    "--accent": s.accent,
    "--alpha": s.opacity / 100,
    "--term": s.terminal / 100,
    "--side": s.width + "px",
  } as CSSProperties;
  const running = w.panels.filter((a) => live[a.id] === "running");
  const listAll = s.spaces.filter((a) => !a.archived);
  const list = s.spaces.filter(
    (a) =>
      !a.archived &&
      [a.name, ...a.panels.map((b) => b.name)].some((t) =>
        t.toLowerCase().includes(q.toLowerCase()),
      ),
  );
  return (
    <main
      style={css}
      className={[
        s.theme.split(" ")[0],
        s.motion ? "still" : "",
        s.solid ? "solid" : "",
        s.contrast ? "contrast" : "",
      ].join(" ")}
      onPointerDown={() => show("")}
    >
      <div
        className="wall"
        style={{
          backgroundImage: wall ? 'url("' + wall + '")' : "none",
          backgroundPosition: s.position + "% " + s.position + "%",
          filter: "brightness(" + s.brightness + "%) blur(" + s.blur + "px)",
          opacity:
            (1 - s.dim / 100) *
            (s.theme === "Midnight"
              ? 0.31
              : s.theme === "Classical"
                ? 1
                : 0.54),
        }}
      />
      <div className="dragbar" />
      <nav
        inert={!!dialog || palette !== undefined}
        className={"rail " + (s.compact ? "compact" : "")}
      >
        <button
          className="brand"
          title="Collapse navigation"
          onClick={() => patch({ compact: !s.compact })}
        >
          <Layers />
          {!s.compact && brand.product}
        </button>
        {[modules[8], modules[9], ...modules.slice(0, 5)].map((m) => (
          <button
            key={m.name}
            title={m.name}
            data-tour={m.name}
            aria-pressed={s.route === m.name}
            onClick={() => navigate(m.name)}
          >
            <m.icon />
            {!s.compact && (
              <>
                {m.name}
                {m.name === "Agents" && activeTeam ? (
                  <small title="Agent task in progress">
                    {teamStatus.paused ? "Paused" : "Running"}
                  </small>
                ) : (
                  <small>{m.name === "Home" ? "⌘J" : m.shortcut}</small>
                )}
              </>
            )}
          </button>
        ))}
        {!s.compact && (canvas || running.length > 0) && (
          <div className="devices">
            <h5>Devices</h5>
            <button onClick={() => navigate("Computers")}>
              <Monitor />
              <i className={info ? "running" : ""} />
              This Mac
            </button>
            <small>
              {info
                ? info.arch + " · " + Math.round(info.memory / 2 ** 30) + " GB"
                : "Offline"}
            </small>
            <h5>Active sessions</h5>
            {!running.length && <small>No active sessions</small>}
            {running.map((a) => (
              <button
                className="truncate"
                key={a.id}
                onClick={() => {
                  navigate("Build");
                  focus(a.id);
                }}
              >
                <i className="running" />
                {a.name}
              </button>
            ))}
          </div>
        )}
        <span className="spacer" />
        <button
          title="Usage"
          data-tour="Usage"
          aria-pressed={s.route === "Usage"}
          onClick={() => navigate("Usage")}
        >
          <ChartNoAxesColumn />
          {!s.compact && (
            <>
              Usage
              <ChevronRight />
            </>
          )}
        </button>
        <Subscriptions
          compact={!!s.compact}
          active={(kind) => running.some((panel) => panel.kind === kind)}
          settings={() => navigate("Models")}
          open={async (kind) => {
            const existing = running.find((panel) => panel.kind === kind);
            if (existing) {
              navigate("Build");
              focus(existing.id);
              return;
            }
            await launchTerminal(kind);
          }}
        />
        {modules.slice(10).map((m) => (
          <button
            key={m.name}
            title={m.name}
            aria-pressed={s.route === m.name}
            onClick={() => navigate(m.name)}
          >
            <m.icon />
            {!s.compact && m.name}
          </button>
        ))}
        <button
          title="Tutorial"
          aria-label="Tutorial"
          aria-haspopup="dialog"
          onClick={() => setTour(true)}
        >
          <GraduationCap />
          {!s.compact && "Tutorial"}
        </button>
        <button
          data-tour="Settings"
          title="Settings"
          aria-pressed={s.route === "Settings"}
          onClick={() => navigate("Settings")}
        >
          <Settings />
          {!s.compact && (
            <>
              Settings<small>⌘,</small>
            </>
          )}
        </button>
        {!s.compact && (
          <button
            className="profile"
            onClick={() =>
              prompt("Profile name", s.profile, (profile) => patch({ profile }))
            }
          >
            <span className="truncate">{s.profile}</span>
            <small>Local profile</small>
          </button>
        )}
      </nav>
      {canvas && !s.collapsed && (
        <aside inert={!!dialog || palette !== undefined} className="tree">
          <div className="row">
            <strong>{s.route}</strong>
            <span className="spacer" />
            <button onClick={() => navigate("Settings")}>
              <SlidersHorizontal />
              Theme
            </button>
          </div>
          <button onClick={() => folder(true)}>
            <FolderOpen />
            Open project
          </button>
          <button onClick={() => navigate("Agents", "Agent Map")}>
            <Orbit />
            Agent map
          </button>
          <button onClick={() => act("note")}>
            <StickyNote />
            New note
          </button>
          <h5>New terminal</h5>
          <div className="row launch">
            {["Shell", "Claude", "Codex"].map((t) => (
              <button
                key={t}
                title={
                  t === "Shell"
                    ? "Start shell"
                    : info?.tools[t.toLowerCase()] || "CLI not detected"
                }
                onClick={() => launchTerminal(t.toLowerCase())}
              >
                {t === "Shell" && <SquareTerminal />}
                {t}
              </button>
            ))}
          </div>
          <div className="row">
            <h5>Workspaces</h5>
            <span className="spacer" />
            <button
              data-tour="workspace"
              title="New workspace"
              onClick={() => act("new")}
            >
              <Plus />
            </button>
          </div>
          <label className="find">
            <Search />
            <input
              aria-label="Find workspace or terminal"
              placeholder="Find workspace or terminal"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <div className="scroll">
            {!list.length && <small>No matching workspaces</small>}
            {list.map((a) => (
              <div
                key={a.id}
                draggable
                onDragStart={(e) =>
                  e.dataTransfer.setData("application/workspace", a.id)
                }
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const b = s.spaces.find(
                    (t) =>
                      t.id === e.dataTransfer.getData("application/workspace"),
                  );
                  if (!b) return;
                  const spaces = s.spaces.filter((t) => t !== b);
                  spaces.splice(s.spaces.indexOf(a), 0, b);
                  patch({ spaces });
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  show(a.id);
                }}
              >
                <div className={"row branch " + (a === w ? "chosen" : "")}>
                  <button
                    title="Expand workspace"
                    onClick={() => change({ folded: !a.folded }, a.id)}
                  >
                    {fold.includes(a.id) ? <ChevronRight /> : <ChevronDown />}
                  </button>
                  <button className="truncate" onClick={() => activate(a)}>
                    {a.star ? (
                      <Star />
                    ) : (
                      [
                        a.cwd ? <FolderGit2 /> : <Folder />,
                        <BriefcaseBusiness />,
                        <Orbit />,
                        <Box />,
                        <Blocks />,
                      ][a.icon ?? 0]
                    )}
                    {a.name}
                  </button>
                  <span className="spacer" />
                  <button
                    title="Workspace options"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => show(menu === a.id ? "" : a.id)}
                  >
                    <MoreHorizontal />
                  </button>
                </div>
                {menu === a.id && (
                  <div
                    className="context glass"
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    {[
                      "Rename",
                      "Duplicate",
                      "Change icon",
                      "Favorite",
                      "Archive",
                    ].map((b) => (
                      <button key={b} onClick={() => workspace(b, a)}>
                        {b === "Favorite" && a.star ? "Unfavorite" : b}
                      </button>
                    ))}
                  </div>
                )}
                {!fold.includes(a.id) &&
                  a.panels.map((b) => (
                    <button
                      className="session"
                      key={b.id}
                      onClick={() => {
                        activate(a);
                        if (s.route === "Terminal" && b.kind !== "note")
                          patch({ route: "Terminal" });
                        change(
                          {
                            panels: [
                              ...a.panels
                                .filter((t) => t !== b)
                                .map((t) => ({ ...t, max: false })),
                              { ...b, min: false },
                            ],
                          },
                          a.id,
                        );
                      }}
                    >
                      <i className={live[b.id]} />
                      <span className="truncate">
                        {b.name}
                        <small>
                          {b.min
                            ? "Minimized"
                            : b.kind === "note"
                              ? "Local note"
                              : (live[b.id] || "Not running") + " · " + b.kind}
                        </small>
                      </span>
                    </button>
                  ))}
              </div>
            ))}
            {["Favorites", "Recent projects"].map((label, i) => (
              <div key={label}>
                <h5>{label}</h5>
                {list
                  .filter((a) => (i ? a.cwd : a.star))
                  .sort((a, b) => b.last - a.last)
                  .slice(0, 5)
                  .map((a) => (
                    <button
                      className="truncate"
                      key={a.id}
                      onClick={() => activate(a)}
                    >
                      <Folder />
                      {a.name}
                    </button>
                  ))}
                {!list.some((a) => (i ? a.cwd : a.star)) && (
                  <small>
                    {i ? "No projects yet" : "Star a workspace to pin it"}
                  </small>
                )}
              </div>
            ))}
          </div>
          <button
            title={w.cwd}
            className="truncate"
            onClick={() => folder(false)}
          >
            {git ? <FolderGit2 /> : <FolderOpen />}
            {w.cwd?.split("/").pop() || "Choose working folder"}
          </button>
          <div
            className="divider"
            onPointerDown={(e) =>
              drag(e, (x) =>
                patch({ width: Math.max(194, Math.min(380, s.width + x)) }),
              )
            }
          />
        </aside>
      )}
      <div className="stage" inert={!!dialog || palette !== undefined}>
        {s.spaces
          .filter((a) => !a.archived)
          .map((a) => (
            <Canvas
              key={a.id}
              s={s}
              w={a}
              visible={canvas && w === a}
              live={live}
              fresh={fresh}
              change={(d) => change(d, a.id)}
              act={act}
              status={(id, statusText, exit) =>
                status(a.id, id, statusText, exit)
              }
              focus={focus}
            />
          ))}
        {canvas ? (
          <button data-tour="commands" className="glass command" onClick={open}>
            <Command />
            <span>Search commands or find an agent</span>
            <kbd>⌘ K</kbd>
            <ArrowUp />
          </button>
        ) : (
          <div className="module">
            <Suspense fallback={<span className="glass">Opening…</span>}>
              {["Home", "Library", "Privacy", "Models"].includes(s.route) ? (
                <Home
                  key={w.id}
                  route={s.route}
                  destination={destination}
                  workspace={w}
                  spaces={listAll}
                  navigate={navigate}
                  switchSpace={(id) => {
                    navigate(s.route);
                    patch({ current: id });
                  }}
                  commands={open}
                  tools={info?.tools || {}}
                  running={running.length}
                  activeTeam={activeTeam}
                />
              ) : s.route === "Agents" ? (
                <Agents
                  key={w.id + agent.key}
                  workspace={w.id}
                  events={w.events}
                  initialView={agent.view}
                  query={agent.query}
                />
              ) : s.route === "Usage" ? (
                <Usage key={w.id} workspace={w.id} />
              ) : s.route === "Brand Deals" ? (
                <Deals key={w.id} workspace={w.id} />
              ) : (
                <section className="sheet glass">
                  <h2>{s.route}</h2>
                  {s.route === "Apps" &&
                    modules
                      .filter((m) => !["Apps", "Settings"].includes(m.name))
                      .map((m) => (
                        <button
                          className="appLink"
                          key={m.name}
                          onClick={() => navigate(m.name)}
                        >
                          <m.icon />
                          {m.name}
                          <ChevronRight />
                        </button>
                      ))}
                  {s.route === "Computers" && (
                    <>
                      <h3>This Mac</h3>
                      <p>
                        {info
                          ? info.arch +
                            " · " +
                            info.cpus +
                            " logical CPUs · " +
                            Math.round(info.memory / 2 ** 30) +
                            " GB memory"
                          : "Desktop connection unavailable"}
                      </p>
                      <p>
                        {running.length} running in {w.name}
                      </p>
                      <button onClick={() => act("shell")}>
                        <SquareTerminal /> Start local shell
                      </button>
                      <h3>Remote computers</h3>No devices connected
                    </>
                  )}
                  {s.route === "Settings" && (
                    <>
                      <h3>Appearance</h3>
                      <div className="row">
                        {themes.map((theme) => (
                          <button
                            key={theme}
                            aria-pressed={s.theme === theme}
                            onClick={() => patch({ theme })}
                          >
                            {theme}
                          </button>
                        ))}
                      </div>
                      <h3>Wallpaper · {w.name}</h3>
                      <div className="row">
                        {(["harbor", "empire", "solid", "custom"] as const).map(
                          (wall) =>
                            (wall !== "custom" || s.image) && (
                              <button
                                key={wall}
                                aria-pressed={wall === w.wall}
                                onClick={() => change({ wall })}
                              >
                                {wall}
                              </button>
                            ),
                        )}
                        <label className="upload">
                          Import image
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              try {
                                if (f.size > 25000000) throw Error();
                                const b = await createImageBitmap(f);
                                const c = document.createElement("canvas"),
                                  k = Math.min(
                                    1,
                                    2600 / Math.max(b.width, b.height),
                                  );
                                c.width = b.width * k;
                                c.height = b.height * k;
                                c.getContext("2d")!.drawImage(
                                  b,
                                  0,
                                  0,
                                  c.width,
                                  c.height,
                                );
                                b.close();
                                const image = c.toDataURL("image/jpeg", 0.83);
                                if (image.length > 4000000) throw Error();
                                patch({ image });
                                change({ wall: "custom" });
                              } catch {
                                fail("Choose a smaller JPG, PNG or WebP.");
                              }
                            }}
                          />
                        </label>
                      </div>
                      {(
                        [
                          ["position", "Position", 0, 100],
                          ["brightness", "Brightness", 30, 150],
                          ["dim", "Dimming", 0, 100],
                          ["blur", "Blur", 0, 24],
                          ["opacity", "Glass opacity", 22, 95],
                          ["terminal", "Terminal opacity", 30, 100],
                          ["font", "Terminal font size", 10, 24],
                        ] as const
                      ).map(([k, label, min, max]) => (
                        <label key={k}>
                          {label}
                          <input
                            type="range"
                            min={min}
                            max={max}
                            value={s[k]}
                            onChange={(e) => patch({ [k]: +e.target.value })}
                          />
                          <output>{s[k]}</output>
                        </label>
                      ))}
                      <label>
                        Accent
                        <input
                          type="color"
                          value={s.accent}
                          onChange={(e) => patch({ accent: e.target.value })}
                        />
                      </label>
                      {(["motion", "solid", "contrast"] as const).map(
                        (k, i) => (
                          <label key={k}>
                            {
                              [
                                "Reduce motion",
                                "Reduce transparency",
                                "Increase contrast",
                              ][i]
                            }
                            <input
                              type="checkbox"
                              checked={s[k]}
                              onChange={() => patch({ [k]: !s[k] })}
                            />
                          </label>
                        ),
                      )}
                      <h3>Local tools</h3>
                      {(["zsh", "bash", "claude", "codex"] as const).map(
                        (k) => (
                          <div className="row" key={k}>
                            <button onClick={() => launchTerminal(k)}>
                              Launch {k}
                            </button>
                            <small className="truncate">
                              {info?.tools[k] || "Not found"}
                            </small>
                            {(k === "claude" || k === "codex") && (
                              <button
                                onClick={async () => {
                                  try {
                                    await api?.pickTool(k);
                                    describe(await api?.info());
                                  } catch {
                                    fail("Choose a trusted executable file.");
                                  }
                                }}
                              >
                                Choose path
                              </button>
                            )}
                          </div>
                        ),
                      )}
                      <button
                        onClick={() =>
                          prompt(
                            "Stop all local sessions?",
                            undefined,
                            () => (stopTeams(), api?.stopAll()),
                          )
                        }
                      >
                        Stop all sessions
                      </button>
                      <button
                        onClick={() =>
                          prompt(
                            "Forget all folder grants and CLI overrides? Existing sessions keep running.",
                            undefined,
                            async () => {
                              try {
                                await api?.revoke();
                                describe(await api?.info());
                                repo(false);
                              } catch {
                                fail("Unable to revoke selections.");
                              }
                            },
                          )
                        }
                      >
                        Forget folder and CLI selections
                      </button>
                      {s.spaces
                        .filter((a) => a.archived)
                        .map((a) => (
                          <button key={a.id} onClick={() => activate(a)}>
                            <ArchiveRestore />
                            Restore {a.name}
                          </button>
                        ))}
                    </>
                  )}
                </section>
              )}
              {!["Home", "Models", "Privacy", "Library"].includes(s.route) && (
                <button
                  data-tour="commands"
                  className="invoke glass"
                  title="Commands"
                  onClick={open}
                >
                  <Command />
                </button>
              )}
            </Suspense>
          </div>
        )}
      </div>
      {tour && <Tutorial onDismiss={() => setTour(false)} />}
      {(dialog || palette !== undefined) && (
        <div
          className="shade"
          onPointerDown={() => {
            ask(undefined);
            input(undefined);
          }}
        >
          <div
            className="modal glass"
            role="dialog"
            aria-modal="true"
            aria-label={dialog?.title || "Commands"}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {dialog ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const name = String(
                    new FormData(e.currentTarget).get("value") || "",
                  ).trim();
                  if (!name && dialog.value !== undefined) return;
                  dialog.submit(name);
                  ask(undefined);
                }}
              >
                <h3>{dialog.title}</h3>
                {dialog.value !== undefined && (
                  <input
                    autoFocus
                    required
                    name="value"
                    aria-label={dialog.title}
                    maxLength={100}
                    defaultValue={dialog.value}
                  />
                )}
                <div className="row">
                  <button type="button" onClick={() => ask(undefined)}>
                    Cancel
                  </button>
                  <button type="submit">Confirm</button>
                </div>
              </form>
            ) : (
              <>
                <input
                  autoFocus
                  placeholder="Find commands, workspaces or agents"
                  aria-label="Commands"
                  value={palette}
                  onChange={(e) => {
                    input(e.target.value);
                    highlight(0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") run(cursor);
                    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                      e.preventDefault();
                      const i =
                        (cursor +
                          (e.key === "ArrowDown" ? 1 : -1) +
                          matches.length) %
                        matches.length;
                      highlight(i);
                      document
                        .getElementById("cmd" + i)
                        ?.scrollIntoView({ block: "nearest" });
                    }
                  }}
                />
                <div className="results">
                  {matches.map(([label], i) => (
                    <button
                      id={"cmd" + i}
                      aria-pressed={i === cursor}
                      key={i}
                      onClick={() => run(i)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {error && (
        <button role="alert" className="toast glass" onClick={() => fail("")}>
          {error} ×
        </button>
      )}
    </main>
  );
}
const root = createRoot(document.getElementById("root")!);
async function boot() {
  try {
    document.title = brand.product;
    root.render(
      <Desktop
        initial={read(api ? await api.load() : localStorage.getItem("desktop"))}
      />,
    );
  } catch {
    root.render(
      <div style={{ color: "white", padding: 80 }}>
        Unable to read your saved workspace. Your data has been left intact.{" "}
        <button onClick={() => root.render(<Desktop initial={read(null)} />)}>
          Reset workspace settings
        </button>
      </div>,
    );
  }
}
boot();
