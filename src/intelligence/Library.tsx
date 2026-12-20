import { segments, compact, type Passage } from "./retrieval";
import { useEffect, useRef, useState } from "react";
import {
  Plus,
  Trash2,
  Search,
  ArrowUpRight,
  Check,
  FilePlus,
  FolderPlus,
  Undo2,
  PenLine,
  ArrowLeft,
  Play,
} from "lucide-react";
import { icons, type Write } from "./Home";
import {
  proposeAction,
  shelves,
  entry,
  rank,
  duplicate,
  plan,
  workflowBatch,
  routines,
  type Entry,
  type Kind,
} from "./data";
const api = window.os!;
const date = () => new Date().toLocaleDateString("sv-SE");
type Props = {
  items: Entry[];
  destination: { page: string; query: string };
  write: Write;
  consult: (r: Entry) => void;
  open: (r: Entry) => void;
  say: (msg: string) => void;
  info?: AIStatus;
};
export default function Library({
  items,
  destination,
  write,
  consult,
  open,
  say,
  info,
}: Props) {
  const initial = ([...shelves, "Receipt"] as string[]).includes(
    destination.page,
  )
    ? (destination.page as Kind)
    : "All";
  const [kind, tab] = useState<Kind | "All">(initial),
    [q, query] = useState(initial === "All" ? destination.query : "");
  const [selected, select] = useState(
      initial !== "All" ? destination.query : "",
    ),
    [draft, edit] = useState<Entry>(),
    [preview, propose] = useState<Entry[]>(),
    [undo, restore] = useState<Entry>(),
    [busy, progress] = useState(""),
    [max, show] = useState(60);
  const [vec, vector] = useState<number[]>();
  const searchId = useRef(0);
  const cancel = useRef(false);
  useEffect(
    () => () => {
      cancel.current = true;
    },
    [],
  );
  useEffect(() => {
    if (selected === "new" && kind !== "All") create(kind);
    if (selected.startsWith("propose:")) edit(proposeAction(selected.slice(8)));
  }, []);
  const current = items.find((r) => r.id === selected);
  function focus(id = "") {
    select(id);
    edit(undefined);
    propose(undefined);
  }
  function change(k: Kind | "All") {
    searchId.current++;
    tab(k);
    query("");
    show(60);
    vector(undefined);
    focus();
  }
  function create(k: Kind) {
    focus();
    edit(
      entry(k, "", "", {
        category:
          k === "Memory" ? "Fact" : k === "Workflows" ? routines[0] : undefined,
      }),
    );
  }
  const list = rank(
    items.filter((a) => kind === "All" || a.kind === kind),
    q,
    vec,
    info?.embedding,
  );
  if (!q && kind === "Calendar")
    list.sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  if (!q && kind === "Tasks")
    list.sort((a, b) => Number(!!a.done) - Number(!!b.done));
  async function save() {
    if (!draft || !draft.title.trim()) return;
    const next = {
      ...draft,
      title: draft.title.trim(),
      at: Date.now(),
      vector: undefined,
      passages: undefined,
      index: undefined,
      done: draft.kind === "Workflows" ? false : draft.done,
      source: draft.source || "Added by you",
    };
    const conflict = duplicate(items, next);
    if (conflict) {
      say(
        "Already recorded · " +
          conflict.title +
          ". Edit the existing record or choose another title or time.",
      );
      return;
    }
    if (
      next.kind === "Workflows" &&
      next.category === routines[3] &&
      (!next.body.trim() || next.body.split("\n").length > 12)
    ) {
      say("Enter one to twelve task lines.");
      return;
    }
    if (await write([next])) {
      focus(next.id);
      query("");
      vector(undefined);
    }
  }
  async function ingest(files?: File[]) {
    cancel.current = false;
    progress("Reading selected copies…");
    try {
      const source = files
        ? await Promise.all(
            files.slice(0, 40).map(async (f) => ({
              name: f.name,
              text:
                f.size <= 250000 &&
                /\.(txt|md|csv|json|py|js|ts|rs|swift)$/i.test(f.name)
                  ? await f.text()
                  : "",
            })),
          )
        : await api.pickDocuments(folder.current);
      if (cancel.current) return;
      const add: Entry[] = [];
      for (const file of source) {
        if (!file.text.trim() || file.text.includes("\0")) continue;
        const row = entry("Knowledge", file.name, file.text, {
          source: "Imported copy",
        });
        if (duplicate([...items, ...add], row)) continue;
        const older = items.find(
          (a) => a.kind === "Knowledge" && a.title === row.title,
        );
        if (older) row.source = "Changed copy · previous version kept";
        add.push(row);
      }
      if (add.length && (await write(add))) {
        change("Knowledge");
        focus(add[0].id);
      } else if (add.length) return;
      if (source.length)
        say(
          "Imported " +
            add.length +
            " copies. " +
            (source.length - add.length) +
            " duplicate, unreadable or over limit.",
        );
    } catch {
      say("Import failed. Check file access or select smaller files.");
    } finally {
      progress("");
    }
  }
  const folder = useRef(false);
  async function index() {
    cancel.current = false;
    const rows = items.filter(
      (a) =>
        ["Knowledge", "Memory", "Notes", "Tasks", "Calendar"].includes(
          a.kind,
        ) &&
        (a.index !== info?.embedding || !a.passages?.length),
    );
    try {
      for (const [i, row] of rows.entries()) {
        const passages: Passage[] = [];
        const chunks = segments(row.body);
        for (const [k, part] of chunks.entries()) {
          if (cancel.current) return;
          progress(
            "Indexing " +
              (i + 1) +
              " of " +
              rows.length +
              " · passage " +
              (k + 1) +
              " of " +
              chunks.length,
          );
          const v = await api.aiEmbed(row.title + "\n" + part.text);
          passages.push({ offset: part.offset, code: compact(v) });
        }
        if (
          cancel.current ||
          !(await write([
            { ...row, index: info?.embedding, passages, vector: undefined },
          ]))
        )
          return;
      }
      say("Index up to date.");
    } catch {
      say(
        "Indexing stopped. Check the local embedding model in Models and retry.",
      );
    } finally {
      progress("");
    }
  }
  async function run(rule: Entry) {
    if (!preview?.length) return;
    if (rule.done && !window.confirm("This workflow already ran. Apply again?"))
      return;
    const batch = workflowBatch(rule, preview);
    if (await write(batch)) {
      propose(undefined);
      say("Saved locally. Open Receipt to review or undo.");
    }
  }
  async function rollback(r: Entry) {
    const results = items.filter((a) => r.refs?.includes(a.id));
    if (results.length !== r.refs?.length || results.some((a) => a.at > r.at)) {
      say("A result changed or was deleted. Review it individually.");
      return;
    }
    const rule = items.find((a) => a.id === r.source);
    if (
      await write(
        [
          { ...r, body: "Undone", refs: [] },
          ...(rule && rule.kind === "Workflows" && rule.at === r.at
            ? [
                {
                  ...rule,
                  done: r.previousDone,
                  date: r.previousDate,
                  at: Date.now(),
                },
              ]
            : []),
        ],
        results.map((a) => a.id),
      )
    )
      say("Workflow changes undone.");
  }
  const where =
    kind === "All" ? "Library" : kind === "Receipt" ? "Receipts" : kind;
  return (
    <div
      className="library"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (!busy && e.dataTransfer.files.length)
          void ingest(Array.from(e.dataTransfer.files));
      }}
    >
      <div className="shelves">
        {(["All", ...shelves, "Receipt"] as const).map((k) => {
          const Icon = k === "All" ? Search : icons[k];
          return (
            <button
              key={k}
              disabled={!!busy}
              aria-pressed={kind === k}
              onClick={() => change(k)}
            >
              <Icon />
              {k}
            </button>
          );
        })}
      </div>
      <div className="personalLine">
        <h2>{where}</h2>
        <span className="spacer" />
        {busy ? (
          <>
            <span>{busy}</span>
            <button
              onClick={() => {
                cancel.current = true;
                if (busy.startsWith("Indexing")) void api.aiCancel("embedding");
              }}
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            {kind !== "Receipt" && kind !== "Chats" && kind !== "Knowledge" && (
              <button
                className="primary"
                onClick={() => create(kind === "All" ? "Notes" : kind)}
              >
                <Plus />
                New{" "}
                {kind === "All"
                  ? "note"
                  : kind === "Calendar"
                    ? "event"
                    : kind.toLowerCase().replace(/s$/, "")}
              </button>
            )}
            {(kind === "All" || kind === "Knowledge") && (
              <>
                <button
                  onClick={() => {
                    folder.current = false;
                    void ingest();
                  }}
                >
                  <FilePlus />
                  Import files
                </button>
                <button
                  onClick={() => {
                    folder.current = true;
                    void ingest();
                  }}
                >
                  <FolderPlus />
                  Folder
                </button>
              </>
            )}
            {info?.embedding && (
              <button disabled={!!draft} onClick={index}>
                Update index
              </button>
            )}
          </>
        )}
      </div>
      <div className="libraryGrid" inert={!!busy}>
        <div className="libraryList">
          <div className="personalLine">
            <input
              type="search"
              aria-label="Search records"
              placeholder="Search records"
              value={q}
              onChange={(e) => {
                searchId.current++;
                query(e.target.value);
                vector(undefined);
                show(60);
              }}
            />
            {q && info?.embedding && (
              <button
                aria-pressed={!!vec}
                onClick={() => {
                  if (vec) {
                    vector(undefined);
                    return;
                  }
                  const id = ++searchId.current;
                  void api
                    .aiEmbed(q.slice(0, 1800))
                    .then((v) => {
                      if (searchId.current === id) vector(v);
                    })
                    .catch(() => say("Local embeddings unavailable."));
                }}
              >
                Hybrid
              </button>
            )}
          </div>
          {list.slice(0, max).map((row) => {
            const Icon = icons[row.kind];
            return (
              <button
                key={row.id}
                aria-pressed={row === current}
                disabled={!!busy}
                onClick={() => focus(row.id)}
              >
                <Icon />
                <span className="truncate">
                  {row.title}
                  <small>
                    {row.done ? "Done · " : ""}
                    {row.kind} ·{" "}
                    {row.date?.replace("T", " ") ||
                      new Date(row.at).toLocaleDateString()}
                  </small>
                </span>
              </button>
            );
          })}
          {list.length > max && (
            <button onClick={() => show(max + 60)}>More results</button>
          )}
          {!list.length && (
            <p>{q ? "No matching records." : "No records yet."}</p>
          )}
          {undo && (
            <button
              onClick={async () => {
                if (!duplicate(items, undo) && (await write([undo]))) {
                  restore(undefined);
                  focus(undo.id);
                } else say("Check for a conflicting record.");
              }}
            >
              <Undo2 />
              Undo delete
            </button>
          )}
        </div>
        <div className="reader">
          {draft ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void save();
              }}
            >
              <label>
                Title
                <input
                  required
                  autoFocus
                  maxLength={220}
                  value={draft.title}
                  onChange={(e) => edit({ ...draft, title: e.target.value })}
                />
              </label>
              {(draft.kind === "Memory" || draft.kind === "Workflows") && (
                <label>
                  Category
                  <select
                    value={draft.category}
                    onChange={(e) =>
                      edit({ ...draft, category: e.target.value })
                    }
                  >
                    {(draft.kind === "Memory"
                      ? [
                          "Fact",
                          "Preference",
                          "Relationship",
                          "Decision",
                          "Project",
                          "Goal",
                        ]
                      : routines
                    ).map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              )}
              {draft.kind === "Memory" && (
                <label>
                  Confidence
                  <select
                    value={draft.confidence || "Confirmed"}
                    onChange={(e) =>
                      edit({
                        ...draft,
                        confidence:
                          e.target.value === "Tentative"
                            ? "Tentative"
                            : "Confirmed",
                      })
                    }
                  >
                    <option>Confirmed</option>
                    <option>Tentative</option>
                  </select>
                </label>
              )}
              {["Tasks", "Calendar", "Workflows"].includes(draft.kind) && (
                <label>
                  {draft.kind === "Workflows"
                    ? "Review time (optional, while open)"
                    : "When"}
                  <input
                    required={draft.kind === "Calendar"}
                    type="datetime-local"
                    value={draft.date || ""}
                    onChange={(e) => edit({ ...draft, date: e.target.value })}
                  />
                </label>
              )}
              {draft.kind === "Workflows" && (
                <>
                  {draft.date && (
                    <label>
                      Repeat review
                      <select
                        value={draft.repeat || "Once"}
                        onChange={(e) =>
                          edit({
                            ...draft,
                            repeat: e.target.value as Entry["repeat"],
                          })
                        }
                      >
                        <option>Once</option>
                        <option>Daily</option>
                        <option>Weekly</option>
                      </select>
                    </label>
                  )}
                  {draft.category !== routines[3] && (
                    <label>
                      Only include records containing
                      <input
                        maxLength={100}
                        placeholder="Optional word or phrase"
                        value={draft.filter || ""}
                        onChange={(e) =>
                          edit({ ...draft, filter: e.target.value })
                        }
                      />
                    </label>
                  )}
                  <small>
                    Due reviews appear in Home. You approve each run.
                  </small>
                </>
              )}
              {(draft.kind !== "Workflows" ||
                draft.category === routines[3]) && (
                <label>
                  {draft.kind === "Workflows" ? "One task per line" : "Details"}
                  <textarea
                    rows={7}
                    maxLength={50000}
                    value={draft.body}
                    required={draft.kind === "Memory"}
                    onChange={(e) => edit({ ...draft, body: e.target.value })}
                  />
                </label>
              )}
              <div className="personalLine">
                <button className="primary" disabled={!draft.title.trim()}>
                  Save
                </button>
                <button type="button" onClick={() => focus()}>
                  Cancel
                </button>
              </div>
            </form>
          ) : current ? (
            <>
              <small>
                {current.category || current.kind} ·{" "}
                {current.kind === "Chats"
                  ? "Model response"
                  : current.source || "Local"}{" "}
                · {new Date(current.at).toLocaleString()}
              </small>
              <h2>{current.question || current.title}</h2>
              {current.kind === "Memory" && (
                <small>{current.confidence || "Confirmed"} by you</small>
              )}
              {current.date && (
                <p>
                  {current.date.replace("T", " ")}{" "}
                  {current.repeat && " · " + current.repeat}
                </p>
              )}
              {current.filter &&
                current.kind === "Workflows" &&
                current.category !== routines[3] && (
                  <p>Contains “{current.filter}”</p>
                )}
              <div className="personalLine">
                {current.kind === "Tasks" && (
                  <button
                    onClick={() =>
                      write([
                        { ...current, at: Date.now(), done: !current.done },
                      ])
                    }
                  >
                    <Check />
                    {current.done ? "Reopen" : "Mark done"}
                  </button>
                )}
                {current.kind === "Chats" ? (
                  <button onClick={() => open(current)}>Continue chat</button>
                ) : current.kind === "Receipt" ? (
                  !!current.refs?.length && (
                    <button onClick={() => rollback(current)}>
                      <Undo2 />
                      Undo workflow
                    </button>
                  )
                ) : current.kind === "Workflows" ? (
                  <button onClick={() => propose(plan(current, items, date()))}>
                    <Play />
                    Preview
                  </button>
                ) : (
                  <button onClick={() => consult(current)}>
                    <ArrowUpRight />
                    Ask about this
                  </button>
                )}
                {!["Chats", "Knowledge", "Receipt"].includes(current.kind) && (
                  <button title="Edit record" onClick={() => edit(current)}>
                    <PenLine />
                    Edit
                  </button>
                )}
                <button
                  disabled={!!busy}
                  title="Delete record"
                  onClick={async () => {
                    if (
                      confirm("Delete this record from the library?") &&
                      (await write([], [current.id]))
                    ) {
                      restore(current);
                      focus();
                    }
                  }}
                >
                  <Trash2 />
                  Delete
                </button>
              </div>
              {preview && (
                <div className="workflow">
                  <h3>
                    {preview.length
                      ? "Proposed local changes"
                      : "No matching records"}
                  </h3>
                  {preview.map((a) => (
                    <p key={a.id}>
                      {a.kind} · {a.title}
                      {"\n"}
                      {a.body}
                    </p>
                  ))}
                  <button
                    disabled={!preview.length}
                    className="primary"
                    onClick={() => run(current)}
                  >
                    Apply changes
                  </button>
                  <button onClick={() => propose(undefined)}>Cancel</button>
                </div>
              )}
              <p>{current.body}</p>
            </>
          ) : (
            <div className="libraryEmpty">
              <ArrowLeft />
              <h3>
                {list.length
                  ? "Select a record"
                  : kind === "Knowledge"
                    ? "Bring your files into the conversation"
                    : kind === "Memory"
                      ? "What should the assistant remember?"
                      : kind === "Workflows"
                        ? "Prepare a local workflow"
                        : kind === "Chats"
                          ? "Conversations appear here"
                          : kind === "Receipt"
                            ? "Review workflow changes"
                            : "Make this space yours"}
              </h3>
              <p>
                {kind === "Knowledge"
                  ? "Import PDF, DOCX, images, text or source files. Drop text files here. Reimport to capture changes. The originals stay untouched."
                  : kind === "Workflows"
                    ? "Create a briefing, collect an agenda or turn a list into tasks. Review the changes before applying them."
                    : "Records belong to this workspace. Attach selected context from Home when you want to use it."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
