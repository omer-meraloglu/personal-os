import { Patch } from "./Patch";
import type { Provider } from "./delegate";
import { useEffect, useState } from "react";
import {
  Pencil,
  Trash2,
  Users,
  Play,
  Plus,
  UserRound,
  Square,
  Workflow,
} from "lucide-react";
import type { Agent, Registry } from "./model";
import {
  teamFor,
  removeAgent,
  runStore,
  skills,
  type Run,
  type Engine,
} from "./runner";

export function Studio({
  reg,
  update,
  selected,
  choose,
  run,
  busy,
  visible,
}: {
  reg: Registry;
  update: (r: Registry) => boolean;
  selected: string;
  choose: (id: string) => void;
  run: (id: string) => void;
  busy: boolean;
  visible: string[];
}) {
  const [dept, setDept] = useState<string>();
  const [editing, edit] = useState(selected);
  const agent = reg.agents.find((a) => a.id === editing);
  const [manager, lead] = useState(!!agent?.manager);
  const pick = (a?: Agent) => {
    edit(a?.id || "");
    lead(!!a?.manager);
  };
  function starter() {
    const id = crypto.randomUUID();
    const department = reg.departments[0] || "Operations";
    const team: Agent[] = [
      {
        id,
        name: "Mira",
        role: "Project manager",
        dept: department,
        manager: true,
        note: "",
        instructions:
          "Organize the team’s findings into a concise decision brief. Distinguish facts from suggestions.",
      },
      ...(["brief", "actions", "risks"] as const).map((skill, i) => ({
        id: crypto.randomUUID(),
        name: ["Ada", "Leo", "Noor"][i],
        role: ["Brief writer", "Action tracker", "Risk analyst"][i],
        dept: department,
        skill,
        reportsTo: id,
        note: "",
        instructions: [
          "Summarize the essential project context.",
          "Identify actions, owners and deadlines.",
          "Identify blockers, dependencies and risks.",
        ][i],
      })),
    ];
    if (
      update({
        departments: reg.departments.length ? reg.departments : [department],
        agents: team,
      })
    )
      pick();
  }
  return (
    <div className="studioGrid">
      <div className="agList teamList">
        <div className="row">
          <h3>Team directory</h3>
          <span className="spacer" />
          <button disabled={busy} onClick={() => pick()}>
            <Plus />
            New agent
          </button>
        </div>
        {reg.agents.length === 0 && (
          <div className="starter">
            <Users />
            <h3>Start with a project team</h3>
            <p>
              Mira coordinates three specialists who summarize notes, extract
              action items and flag risks. You can change every role.
            </p>
            <button className="primary" onClick={starter}>
              Create starter team
            </button>
          </div>
        )}
        {reg.agents
          .filter((a) => visible.includes(a.id))
          .map((a) => (
            <div className="person" key={a.id}>
              <button
                onClick={() => {
                  pick(a);
                  choose(a.id);
                }}
              >
                {a.manager ? <Users /> : <UserRound />}
                <span>
                  <strong>{a.name}</strong> · {a.role}
                  <small>
                    {a.dept} ·{" "}
                    {a.manager
                      ? "Manager · " + teamFor(reg, a).length + " workers"
                      : a.reportsTo
                        ? "Reports to " +
                          reg.agents.find((m) => m.id === a.reportsTo)?.name
                        : "Independent worker"}
                  </small>
                </span>
              </button>
              <button
                title={"Run " + a.name}
                disabled={busy}
                onClick={() => run(a.id)}
              >
                <Play />
              </button>
              <button
                title={"Edit " + a.name}
                disabled={busy}
                onClick={() => pick(a)}
              >
                <Pencil />
              </button>
              <button
                title={"Delete " + a.name}
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      "Delete " +
                        a.name +
                        " and their notes? Direct reports become independent. Saved runs remain.",
                    ) &&
                    update(removeAgent(reg, a.id))
                  ) {
                    if (editing === a.id) pick();
                    if (a.id === selected) choose(a.id);
                  }
                }}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        <h3>Departments</h3>
        {reg.departments.map((g) => (
          <div key={g} className="row deptLine">
            <span>{g}</span>
            <span className="spacer" />
            <button
              title={"Rename " + g}
              disabled={busy}
              onClick={() => setDept(g)}
            >
              <Pencil />
            </button>
            <button
              title={"Delete " + g}
              disabled={busy || reg.agents.some((a) => a.dept === g)}
              onClick={() => {
                if (
                  confirm("Remove empty department " + g + "?") &&
                  update({
                    ...reg,
                    departments: reg.departments.filter((v) => v !== g),
                  })
                )
                  setDept(undefined);
              }}
            >
              <Trash2 />
            </button>
          </div>
        ))}
        <form
          key={dept || "new"}
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const next = String(new FormData(form).get("dept")).trim();
            if (!next) return;
            if (
              update({
                departments: dept
                  ? reg.departments.map((d) => (d === dept ? next : d))
                  : [...reg.departments, next],
                agents: reg.agents.map((a) =>
                  a.dept === dept ? { ...a, dept: next } : a,
                ),
              })
            ) {
              form.reset();
              setDept(undefined);
            }
          }}
        >
          <input
            defaultValue={dept}
            name="dept"
            required
            maxLength={40}
            placeholder="Department name"
            aria-label="Department name"
          />
          <button disabled={busy}>
            {dept ? "Save department" : "Create department"}
          </button>
          {dept && (
            <button type="button" onClick={() => setDept(undefined)}>
              Cancel
            </button>
          )}
        </form>
        <small>
          Move agents to another department before deleting a department.
        </small>
      </div>
      <div className="agList editAgent">
        <h3>{agent ? "Edit " + agent.name : "New agent"}</h3>
        {!reg.departments.length ? (
          <p>Create a department or use the starter team first.</p>
        ) : (
          <form
            key={agent?.id || "new"}
            onSubmit={(e) => {
              e.preventDefault();
              const f = e.currentTarget;
              const fd = new FormData(f);
              const field = (k: string) => String(fd.get(k) || "").trim();
              const next: Agent = {
                id: agent?.id || crypto.randomUUID(),
                name: field("agent"),
                role: field("role"),
                dept: field("group"),
                manager,
                reportsTo: field("manager") || undefined,
                skill: (field("skill") as Agent["skill"]) || undefined,
                instructions: field("instructions"),
                note: agent?.note || "",
              };
              if (
                update({
                  ...reg,
                  agents: agent
                    ? reg.agents.map((a) => (a.id === agent.id ? next : a))
                    : [...reg.agents, next],
                })
              ) {
                pick();
                f.reset();
              }
            }}
          >
            <label>
              Name
              <input
                name="agent"
                placeholder="Name"
                maxLength={60}
                required
                defaultValue={agent?.name}
              />
            </label>
            <label>
              Role
              <input
                name="role"
                placeholder="Role"
                maxLength={200}
                required
                defaultValue={agent?.role}
              />
            </label>
            <label>
              Department
              <select
                name="group"
                aria-label="Assignment"
                defaultValue={agent?.dept}
              >
                {reg.departments.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </label>
            <label>
              Type
              <select
                aria-label="Agent type"
                value={manager ? "manager" : "worker"}
                onChange={(e) => lead(e.target.value === "manager")}
              >
                <option value="worker">Worker</option>
                <option value="manager">Manager</option>
              </select>
            </label>
            {manager ? (
              <p className="wide">
                Managers delegate the task and combine results. Assign up to
                eight workers using their Reports to field.
              </p>
            ) : (
              <>
                <label>
                  Reports to
                  <select name="manager" defaultValue={agent?.reportsTo || ""}>
                    <option value="">Independent</option>
                    {reg.agents
                      .filter((a) => a.manager && a.id !== agent?.id)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Offline tool
                  <select name="skill" defaultValue={agent?.skill || "brief"}>
                    {Object.entries(skills).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            <label className="wide">
              Instructions for AI runs
              <textarea
                rows={4}
                name="instructions"
                defaultValue={agent?.instructions}
                maxLength={2000}
                placeholder="What should this agent do?"
              />
            </label>
            <div className="row wide">
              <button disabled={busy} className="primary">
                {agent ? "Save changes" : "Register"}
              </button>
              {agent && (
                <button type="button" onClick={() => pick()}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export function Runs({
  workspace,
  reg,
  initial,
  runs,
  busy,
  studio,
}: {
  workspace: string;
  reg: Registry;
  initial: string;
  runs: Run[];
  busy: boolean;
  studio: () => void;
}) {
  const store = runStore(workspace);
  const [who, setWho] = useState(initial);
  const [engine, setEngine] = useState<Engine>("local");
  const [auto, automatic] = useState(false);
  const [limit, cap] = useState(2);
  const [review, verify] = useState(false);
  const [revise, revision] = useState(false);
  const [parallel, fork] = useState(false);
  const [allowed, allow] = useState<Provider[]>([]);
  const [note, direct] = useState("");
  const [remote, external] = useState<Record<string, string | null>>({});
  useEffect(() => {
    let mounted = true;
    const host = window.os;
    if (host)
      Promise.all([host.info(), host.aiStatus()])
        .then(([info, status]) => {
          if (mounted && status.mode !== "local") external(info.tools);
        })
        .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  const [goal, setGoal] = useState("");
  const [models, list] = useState<string[]>([]);
  const [model, setModel] = useState("");
  const [loading, load] = useState(false);
  const [id, show] = useState("");
  const current = runs.find((r) => r.id === id) || runs[0];
  const actor =
    reg.agents.find((a) => a.id === who) ||
    reg.agents.find((a) => a.manager) ||
    reg.agents[0];
  const team = actor ? teamFor(reg, actor) : [];
  const dynamic = !!actor?.manager && engine !== "local" && auto;
  const needsModel =
    engine === "ollama" || (dynamic && allowed.includes("ollama"));
  const providers: Provider[] = ["ollama", "claude", "codex"];
  const paused = store.snapshot().paused;
  async function refresh() {
    load(true);
    try {
      const items = (await window.os?.agentModels()) || [];
      list(items);
      setModel(items[0] || "");
    } catch {
      list([]);
      setModel("");
    } finally {
      load(false);
    }
  }
  return (
    <div className="studioGrid jobs">
      <div className="agList">
        <div className="row">
          <Workflow />
          <h3>New assignment</h3>
          <span className="spacer" />
          <button onClick={studio}>Manage team</button>
        </div>
        {!actor ? (
          <p>Open Studio and create a team to run a task.</p>
        ) : (
          <>
            <div className="jobFields">
              <label>
                Assign to
                <select
                  aria-label="Assign to"
                  disabled={busy}
                  value={actor.id}
                  onChange={(e) => setWho(e.target.value)}
                >
                  {reg.agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} · {a.manager ? "Manager" : a.role}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Engine
                <select
                  aria-label="Engine"
                  disabled={busy}
                  value={engine}
                  onChange={(e) => {
                    setEngine(e.target.value as Engine);
                    allow(
                      e.target.value === "local"
                        ? []
                        : [e.target.value as Provider],
                    );
                    automatic(false);
                    if (e.target.value === "ollama") void refresh();
                  }}
                >
                  <option value="local">Offline tools</option>
                  <option value="ollama">Ollama</option>
                  <option disabled={!remote.codex} value="codex">
                    Codex CLI
                  </option>
                  <option disabled={!remote.claude} value="claude">
                    Claude Code
                  </option>
                </select>
              </label>
            </div>
            {!remote.codex && !remote.claude && (
              <small>
                Enable Local + subscriptions in Models and sign in to Claude
                Code or Codex to use your plan.
              </small>
            )}
            {actor.manager && engine !== "local" && (
              <fieldset className="delegation" disabled={busy}>
                <label>
                  <input
                    type="checkbox"
                    checked={auto}
                    onChange={(e) => automatic(e.target.checked)}
                  />
                  Manager creates specialists
                </label>
                {dynamic && (
                  <>
                    <p>
                      Temporary text sessions for this run. Choose which
                      providers may receive assignments.
                    </p>
                    <div className="row">
                      {providers.map((p) => (
                        <label key={p}>
                          <input
                            type="checkbox"
                            disabled={p !== "ollama" && !remote[p]}
                            checked={allowed.includes(p)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                allow([...allowed, p]);
                                if (p === "ollama" && !model) void refresh();
                              } else allow(allowed.filter((v) => v !== p));
                            }}
                          />
                          {p === "ollama"
                            ? "Ollama"
                            : p === "codex"
                              ? "Codex"
                              : "Claude"}
                        </label>
                      ))}
                    </div>
                    <label>
                      Specialist limit
                      <select
                        value={limit}
                        onChange={(e) => cap(Number(e.target.value))}
                      >
                        {[1, 2, 3, 4].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={review}
                        onChange={(e) => verify(e.target.checked)}
                      />
                      Independent review on manager provider
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={revise}
                        onChange={(e) => revision(e.target.checked)}
                      />
                      Allow one manager-requested revision
                    </label>
                    {!allowed.includes("ollama") && limit > 1 && (
                      <label>
                        <input
                          type="checkbox"
                          checked={parallel}
                          onChange={(e) => fork(e.target.checked)}
                        />
                        Run two independent calls together
                      </label>
                    )}
                  </>
                )}
              </fieldset>
            )}
            {needsModel && (
              <div className="row">
                <select
                  aria-label="Ollama model"
                  disabled={loading || busy}
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                >
                  {models.length ? (
                    models.map((m) => <option key={m}>{m}</option>)
                  ) : (
                    <option value="">
                      {loading ? "Loading…" : "Start Ollama with a local model"}
                    </option>
                  )}
                </select>
                <button disabled={loading || busy} onClick={refresh}>
                  Refresh
                </button>
              </div>
            )}
            {actor.manager && !dynamic && (
              <p>
                {team.length
                  ? "Delegates to " + team.map((a) => a.name).join(", ")
                  : "Assign workers to this manager in Studio first."}
              </p>
            )}
            <Patch
              busy={busy}
              goal={goal}
              update={setGoal}
              answer={current?.result}
            />
            <label>
              {engine === "local" ? "Source text" : "Task and context"}
              <textarea
                aria-label="Task"
                disabled={busy}
                maxLength={8000}
                rows={6}
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder={
                  engine === "local"
                    ? "Paste meeting notes or a project brief…"
                    : "Describe the outcome you want and provide the source material…"
                }
              />
            </label>
            <p>
              {engine === "local"
                ? "Rule-based text extraction on this Mac. AI instructions apply only to model runs."
                : dynamic
                  ? "Each session requires approval. Your task and relevant reports go to selected providers. CLI runs use your subscription and any enabled extra usage. Up to " +
                    (2 + limit + Number(review) + 2 * Number(revise)) +
                    " calls."
                  : (engine !== "ollama"
                      ? "External CLI calls may incur charges. "
                      : "Uses the selected Ollama model. ") +
                    "The task, team roles, instructions and worker outputs go to the provider after approval. Up to " +
                    (actor.manager ? team.length + 2 : 1) +
                    " calls."}
            </p>
            <small>
              Results are saved locally in plain text. Leave secrets out.
            </small>
            {busy && runs[0]?.dynamic && (
              <div className="handoff">
                {paused ? (
                  <>
                    <label>
                      New direction for the next handoff (optional)
                      <textarea
                        maxLength={800}
                        value={note}
                        onChange={(e) => direct(e.target.value)}
                      />
                    </label>
                    <button
                      onClick={() => {
                        store.resume(note);
                        direct("");
                      }}
                    >
                      Resume queue
                    </button>
                  </>
                ) : (
                  <button onClick={store.pause}>
                    Pause after current calls
                  </button>
                )}
              </div>
            )}
            <div className="row runActions">
              {busy ? (
                <button className="primary" onClick={store.cancel}>
                  <Square />
                  Stop run
                </button>
              ) : (
                <button
                  className="primary"
                  disabled={
                    !goal.trim() ||
                    (actor.manager && !dynamic && !team.length) ||
                    (dynamic && !allowed.length) ||
                    (needsModel && (!model || loading))
                  }
                  onClick={() => {
                    show("");
                    void store.start({
                      agent: actor,
                      team,
                      goal: goal.trim(),
                      engine,
                      model: needsModel ? model : undefined,
                      delegation: dynamic
                        ? {
                            providers: allowed,
                            limit,
                            review,
                            parallel,
                            revise,
                          }
                        : undefined,
                    });
                  }}
                >
                  <Play />
                  Run task
                </button>
              )}
            </div>
          </>
        )}
        <h3>Recent runs</h3>
        {runs.map((r) => (
          <button
            key={r.id}
            className="agRow"
            aria-pressed={r === current}
            onClick={() => show(r.id)}
          >
            {r.title}
            <small>{new Date(r.at).toLocaleString()}</small>
            <b>{r.state}</b>
          </button>
        ))}
        <small>Last 20 runs in this workspace</small>
      </div>
      <div className="agList report" aria-live="polite">
        {!current ? (
          <>
            <h3>Results</h3>
            <p>
              Run a task to see the final response and individual contributions
              here.
            </p>
          </>
        ) : (
          <>
            <div className="row">
              <h3>{current.title}</h3>
              <span className="spacer" />
              <small>
                {current.engine === "local" ? "Offline" : current.engine} ·{" "}
                {current.model} {current.state}
              </small>
              <button
                disabled={busy}
                title="Delete run"
                onClick={() => {
                  if (
                    confirm(
                      "Delete this run, including its outputs and activity?",
                    )
                  )
                    store.remove(current.id);
                }}
              >
                <Trash2 />
              </button>
            </div>
            {current.state === "running" && (
              <p>
                {current.events.at(-1)?.detail || "Waiting for confirmation…"}
              </p>
            )}
            {current.result && (
              <div className="jobResult">{current.result}</div>
            )}
            {!!current.outputs.length && <h3>Worker results</h3>}
            {current.outputs.map((o, i) => (
              <details key={i}>
                <summary>{o.name}</summary>
                <div className="jobResult">{o.text}</div>
                {!busy && (
                  <button
                    onClick={() => {
                      setGoal(
                        (
                          "Revise this report by " +
                          o.name +
                          ":\n" +
                          o.text
                        ).slice(0, 7500),
                      );
                      const input = document.querySelector<HTMLTextAreaElement>(
                        '.jobs textarea[aria-label="Task"]',
                      );
                      input?.focus();
                    }}
                  >
                    Use in new assignment
                  </button>
                )}
              </details>
            ))}
            <h3>Activity</h3>
            {current.events.map((e) => (
              <div key={e.id} className="jobEvent">
                <small>
                  {e.child ||
                    reg.agents.find((a) => a.id === e.agent)?.name ||
                    "Removed agent"}
                  {e.provider && <div>{e.provider}</div>}
                </small>
                <span>{e.detail}</span>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
