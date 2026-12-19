import { importHistory } from "./aivora";
import { Studio, Runs } from "./Studio";
import { checkRegistry, runStore, mergeLog, teamFor } from "./runner";
import { useSyncExternalStore, useEffect, useState, useMemo } from "react";
import {
  Network,
  Orbit,
  Workflow,
  BookOpen,
  Radio,
  SlidersHorizontal,
  Columns3,
  ListChecks,
  Activity,
  Pause,
  Play,
  X,
} from "lucide-react";
import Chart from "./Chart";
import {
  registry,
  active,
  demo,
  sample,
  sessions,
  snapshot,
  hues,
  type Registry,
  type Lifecycle,
} from "./model";
import "./style.css";

const views = [
  "Departments",
  "Orbit",
  "Agent Map",
  "Memory",
  "Relay",
  "Studio",
  "Runs",
  "Board",
  "Activity",
];
const icons = [
  Network,
  Orbit,
  Workflow,
  BookOpen,
  Radio,
  SlidersHorizontal,
  ListChecks,
  Columns3,
  Activity,
];
type Props = {
  workspace: string;
  events: Lifecycle[];
  initialView?: string;
  query?: string;
};
export default function Agents(props: Props) {
  return (
    <Space
      key={JSON.stringify([props.workspace, props.initialView, props.query])}
      {...props}
    />
  );
}
function Space({ workspace, events, initialView = "", query = "" }: Props) {
  const key = "personal.os.registry.1:" + workspace;
  const store = runStore(workspace);
  const jobState = useSyncExternalStore(store.subscribe, store.snapshot);
  const busy = jobState.runs[0]?.state === "running";
  const [target, assign] = useState("");
  const [loaded] = useState(() => {
    try {
      return {
        data: registry.parse(
          JSON.parse(
            localStorage.getItem(key) || '{"departments":[],"agents":[]}',
          ),
        ),
        locked: false,
      };
    } catch {
      return {
        data: { departments: [], agents: [] } as Registry,
        locked: true,
      };
    }
  });
  const [local, save] = useState<Registry>(loaded.data);
  const [error, warn] = useState("");
  function update(r: Registry) {
    if (loaded.locked) {
      warn("Invalid registry. Writes paused to preserve your data.");
      return false;
    }
    const parsed = registry.safeParse(r);
    const message = parsed.success
      ? checkRegistry(r)
      : "Enter a name and role.";
    if (message) {
      warn(message);
      return false;
    }
    try {
      localStorage.setItem(key, JSON.stringify(r));
      save(r);
      warn("");
      return true;
    } catch {
      warn("Registry storage unavailable");
      return false;
    }
  }
  const [history, imported] = useState<ReturnType<typeof importHistory>>();
  const [simulation, toggle] = useState(
    ["Demo", "Approvals"].includes(initialView),
  );
  const [view, go] = useState(
    views.includes(initialView)
      ? initialView
      : initialView === "Approvals"
        ? "Activity"
        : "Orbit",
  );
  const [focus, expand] = useState("");
  const [search, setSearch] = useState(query);
  const [only, filter] = useState("");
  const [selected, select] = useState("");
  const [cursor, seek] = useState<number | null>(
    initialView === "Approvals" ? 18 : simulation ? 10 : null,
  );
  const [playing, play] = useState(false);
  const [speed, rate] = useState(1);
  const live = useMemo(() => sessions(events), [events]);
  const combined = useMemo(
    () => mergeLog(live.log, jobState.runs),
    [live, jobState],
  );
  const log = history?.log ?? (simulation ? demo : combined);
  const editable = !simulation && !history;
  const management = view === "Runs" || view === "Studio";
  function openRuns(id: string) {
    assign(id);
    play(false);
    seek(null);
    switchTo("Runs");
  }
  const children =
    jobState.runs[0]?.events
      .filter((e) => e.child && e.kind === "assigned")
      .map((e) => ({
        id: e.agent,
        name: e.child!,
        dept: "Run specialists",
        note: "",
        role: e.provider || "Specialist",
        reportsTo: e.from,
      })) || [];
  const agents: Registry["agents"] =
    history?.agents ??
    (simulation
      ? sample.agents
      : [...local.agents, ...live.agents, ...children]);
  const groups = history
    ? history.departments
    : simulation
      ? sample.departments
      : [
          ...local.departments,
          ...(children.length ? ["Run specialists"] : []),
          ...(live.agents.length ? ["Local sessions"] : []),
        ];
  const index = Math.min(cursor ?? log.length - 1, log.length - 1);
  const states = useMemo(() => snapshot(log, index), [log, index]);
  const visible = agents.filter(
    (a) =>
      (!focus || a.dept === focus) &&
      [a.name, a.role, a.dept]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (!only ||
        (only === "active"
          ? active(states.get(a.id))
          : (states.get(a.id)?.kind || "idle") === only)),
  );
  const chosen = agents.find((a) => a.id === selected);
  const recent = log.slice(0, index + 1).filter((e) => e.agent === selected);
  const names = new Map(agents.map((a) => [a.id, a.name]));
  const name = (id: string) => names.get(id) || id;
  const reset = () => {
    select("");
    expand("");
    setSearch("");
    filter("");
  };
  const switchTo = (target: string) => {
    reset();
    go(target);
  };
  useEffect(() => {
    if (!playing) return;
    if (index >= log.length - 1) {
      play(false);
      return;
    }
    const t = setTimeout(() => seek(index + 1), 1100 / speed);
    return () => clearTimeout(t);
  }, [playing, speed, index, log.length]);
  const choose = (id: string) => select(id === selected ? "" : id);
  const jump = (n: number) => {
    if (n >= 0) {
      play(false);
      seek(n);
      select(log[n].agent);
    }
  };
  const activity = view === "Activity" || view === "Relay";
  const pageSize = 100;
  const [page, setPage] = useState<number | null>(null);
  useEffect(() => {
    setPage(null);
  }, [view, focus, only, search, simulation, history]);
  const ids = new Set(visible.map((a) => a.id));
  const matching = activity
    ? log.filter((e) => ids.has(e.agent) && (view === "Activity" || e.from))
    : [];
  const last = Math.max(0, Math.ceil(matching.length / pageSize) - 1);
  const currentPage = Math.min(
    last,
    page ??
      (cursor === null
        ? last
        : Math.max(
            0,
            Math.floor(
              matching.findIndex((e) => e.seq === index + 1) / pageSize,
            ),
          )),
  );
  const chart = view === "Orbit" || view === "Agent Map";
  const board = view === "Board";
  const row = (a: (typeof agents)[number]) => (
    <button className="agRow" key={a.id} onClick={() => choose(a.id)}>
      <span>{a.name}</span>
      <small>{a.role}</small>
      <b>{states.get(a.id)?.kind || "idle"}</b>
    </button>
  );
  return (
    <section className="agentsUI">
      <div className="agBar">
        <strong>Agents</strong>
        <small>
          {history
            ? "Imported page · " +
              history.project +
              (history.more ? " · more pages available" : "")
            : simulation
              ? "Simulation · checkout replay"
              : cursor === null
                ? "Local · agents & sessions"
                : "Local · history"}
          {" · "}
          {agents.filter((a) => active(states.get(a.id))).length} active
        </small>
        {editable && view !== "Runs" && (
          <button
            className="primary"
            onClick={() =>
              busy || local.agents.length ? openRuns("") : switchTo("Studio")
            }
          >
            {busy
              ? "View running task"
              : local.agents.length
                ? "Run task"
                : "Create agents"}
          </button>
        )}
        {history ? (
          <button
            className="agDemo"
            onClick={() => {
              imported(undefined);
              seek(null);
              play(false);
              switchTo("Orbit");
            }}
          >
            Close history
          </button>
        ) : (
          <>
            {!simulation && (
              <label className="upload">
                Import Aivora history
                <input
                  type="file"
                  aria-label="Import Aivora history"
                  accept=".json"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    e.target.value = "";
                    try {
                      if (file.size > 5000000) throw Error();
                      const page = importHistory(await file.text());
                      imported(page);
                      seek(page.log.length - 1);
                      play(false);
                      switchTo("Activity");
                      warn("");
                    } catch {
                      warn(
                        "Select a single sanitized Aivora replay page under 5 MB.",
                      );
                    }
                  }}
                />
              </label>
            )}
            <button
              className="agDemo"
              onClick={() => {
                play(false);
                seek(simulation ? null : 10);
                toggle(!simulation);
                switchTo("Orbit");
              }}
            >
              {simulation ? "Exit demo" : "Explore demo"}
            </button>
          </>
        )}
      </div>
      {!management && (
        <div className="agSummary">
          {groups.slice(0, 3).map((g) => (
            <button
              key={g}
              onClick={() => {
                switchTo("Orbit");
                expand(g);
              }}
            >
              <span>{g}</span>
              <small>{agents.filter((a) => a.dept === g).length} nodes</small>
              {agents
                .filter((a) => a.dept === g)
                .slice(0, 2)
                .map((a) => (
                  <span key={a.id}>
                    {a.name}　{states.get(a.id)?.kind || "idle"}
                  </span>
                ))}
            </button>
          ))}
          {!groups.length && (
            <span>
              Register a definition in Studio or start a terminal in Build.
            </span>
          )}
        </div>
      )}
      <div className="agTabs">
        {views.map((v, i) => {
          const Icon = icons[i];
          return (
            <button
              key={v}
              aria-pressed={view === v}
              onClick={() => switchTo(v)}
            >
              <Icon />
              {v}
            </button>
          );
        })}
      </div>
      <div className="agBar">
        {view !== "Runs" && (
          <>
            <input
              type="search"
              placeholder="Find a node"
              aria-label="Find a node"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              aria-label="Department"
              value={focus}
              onChange={(e) => expand(e.target.value)}
            >
              <option value="">All departments</option>
              {groups.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
            <select
              aria-label="Status"
              value={only}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">All states</option>
              {[
                "active",
                "idle",
                ...new Set([...states.values()].map((e) => e.kind)),
              ].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <small>
              {visible.length} of {agents.length} nodes
            </small>
          </>
        )}
        {(error || jobState.error || loaded.locked) && (
          <span role="alert">
            {error || jobState.error || "Registry unreadable. Writes paused."}
          </span>
        )}
      </div>
      <div className="agMain">
        {management ? (
          !editable ? (
            <div className="agList">
              <p>Return to local sessions to manage agents and run tasks.</p>
            </div>
          ) : view === "Studio" ? (
            <Studio
              reg={local}
              update={update}
              selected={selected}
              choose={choose}
              run={openRuns}
              busy={busy}
              visible={visible.map((a) => a.id)}
            />
          ) : (
            <Runs
              workspace={workspace}
              reg={local}
              initial={target}
              runs={jobState.runs}
              busy={busy}
              studio={() => switchTo("Studio")}
            />
          )
        ) : activity ? (
          <div className="agList">
            {view === "Relay" && <p>Recorded handoffs</p>}
            {!matching.length && <p>No matching events</p>}
            {last > 0 && (
              <div className="agPages">
                <button
                  disabled={!currentPage}
                  onClick={() => setPage(currentPage - 1)}
                >
                  Earlier
                </button>{" "}
                {currentPage + 1} / {last + 1}{" "}
                <button
                  disabled={currentPage === last}
                  onClick={() => setPage(currentPage + 1)}
                >
                  Later
                </button>
                <button onClick={() => setPage(null)}>Follow playback</button>
              </div>
            )}
            {matching
              .slice(currentPage * pageSize, (currentPage + 1) * pageSize)
              .map((e) => (
                <button
                  key={e.id}
                  className="agRow"
                  ref={(el) => {
                    if (el && page === null && e.seq === index + 1)
                      el.scrollIntoView({ block: "nearest" });
                  }}
                  aria-pressed={e.seq === index + 1}
                  onClick={() => jump(e.seq - 1)}
                >
                  <small>{new Date(e.at).toLocaleTimeString()}</small>
                  <strong>
                    {e.from && name(e.from) + " → "}
                    {name(e.agent)}
                  </strong>
                  <span>{e.detail}</span>
                  <b>{e.kind}</b>
                </button>
              ))}
          </div>
        ) : !visible.length ? (
          <div className="agEmpty">
            <Orbit size={36} />
            <h3>
              {agents.length
                ? "No matching nodes"
                : "No registered agents or sessions"}
            </h3>
            <button
              onClick={() => (agents.length ? reset() : switchTo("Studio"))}
            >
              {agents.length ? "Clear filters" : "Open Studio"}
            </button>
          </div>
        ) : chart ? (
          <Chart
            current={log[index]}
            groups={groups}
            agents={visible}
            states={states}
            selected={selected}
            onSelect={choose}
            focus={focus}
            onFocus={expand}
            map={view === "Agent Map"}
          />
        ) : (
          <div className="agList">
            {view === "Memory" &&
              (simulation ? (
                <p>Simulation · switch to local definitions to store notes.</p>
              ) : (
                <p>
                  Select a definition to edit its local notes. Terminal output
                  is never included.
                </p>
              ))}
            {(board
              ? ["Idle", "Active", "Review needed", "Finished"]
              : groups
            ).map((g, i) => {
              const rows = visible.filter((a) => {
                const s = states.get(a.id);
                return board
                  ? i ===
                      (!s
                        ? 0
                        : active(s)
                          ? 1
                          : ["failed", "approval"].includes(s.kind)
                            ? 2
                            : 3)
                  : a.dept === g;
              });
              return (
                !!rows.length && (
                  <div key={g}>
                    <h3 style={{ color: hues[i % 6] }}>
                      {g} · {rows.length}
                    </h3>
                    {rows.map(row)}
                  </div>
                )
              );
            })}
          </div>
        )}
        {chosen && !management && (
          <div className="agInfo">
            <button
              style={{ float: "right" }}
              aria-label="Close inspector"
              onClick={() => select("")}
            >
              <X />
            </button>
            <small>{chosen.dept}</small>
            <h3>{chosen.name}</h3>
            {chosen.role}
            <p>
              {states.get(selected)?.kind || "Idle"} ·{" "}
              {states.get(selected)?.detail || "No assignment"}
            </p>
            <hr />
            <p>
              {simulation
                ? "Simulation · no connected model"
                : "No linked provider or model"}
            </p>
            <p>
              Tokens　
              {recent.reduce((n, e) => n + (e.tokens || 0), 0) || "Unknown"}　
              Cost　Unknown
            </p>
            {editable && local.agents.some((a) => a.id === selected) ? (
              <>
                <p>
                  {chosen.manager
                    ? "Manager · " + teamFor(local, chosen).length + " workers"
                    : chosen.reportsTo
                      ? "Reports to " + name(chosen.reportsTo)
                      : "Independent worker"}
                </p>
                <button className="agDemo" onClick={() => openRuns(selected)}>
                  Assign task
                </button>
                <button onClick={() => go("Studio")}>Edit agent</button>
              </>
            ) : (
              <p>No agent permissions</p>
            )}
            {local.agents.some((a) => a.id === chosen.id) && !simulation && (
              <textarea
                aria-label="Local notes"
                placeholder="Local notes"
                maxLength={5000}
                value={chosen.note}
                onChange={(e) =>
                  update({
                    ...local,
                    agents: local.agents.map((a) =>
                      a.id === selected ? { ...a, note: e.target.value } : a,
                    ),
                  })
                }
              />
            )}
            <h4>Recent events</h4>
            {recent
              .slice(-10)
              .reverse()
              .map((e) => (
                <button key={e.id} onClick={() => jump(e.seq - 1)}>
                  {e.detail} {e.artifact}
                </button>
              ))}
            <button
              onClick={() => {
                go("Activity");
                setSearch(chosen.name);
                expand("");
                filter("");
              }}
            >
              Show activity
            </button>
          </div>
        )}
      </div>
      {!management && !!log.length && (
        <div className="agReplay">
          <button
            title={playing ? "Pause" : "Play replay"}
            onClick={() => {
              if (index === log.length - 1) seek(0);
              play(!playing);
            }}
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <small>
            {index + 1}/{log.length}
          </small>
          <input
            type="range"
            aria-label="Replay position"
            min={0}
            max={log.length - 1}
            value={index}
            onChange={(e) => {
              play(false);
              seek(+e.target.value);
            }}
          />
          <select
            aria-label="Speed"
            value={speed}
            onChange={(e) => rate(+e.target.value)}
          >
            {[0.5, 1, 2, 4].map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
          </select>
          <span>{log[index]?.detail}</span>
          {simulation ? (
            <>
              <button onClick={() => jump(11)}>Failure</button>
              <button onClick={() => jump(18)}>Approval</button>
              <button onClick={() => jump(log.length - 1)}>Completion</button>
            </>
          ) : history ? (
            <button onClick={() => jump(log.length - 1)}>End of page</button>
          ) : (
            <button
              onClick={() => {
                seek(null);
                play(false);
              }}
            >
              Live
            </button>
          )}
        </div>
      )}
    </section>
  );
}
