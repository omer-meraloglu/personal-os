import WorkspacePrivacy from "./WorkspacePrivacy";
import Restore from "./Restore";
import { backup } from "./backup";
import { useMemo, useEffect, useRef, useState, lazy, Suspense } from "react";
import {
  ArrowUp,
  Plus,
  Search,
  NotebookPen,
  CalendarDays,
  CheckCheck,
  BookOpen,
  Brain,
  Workflow,
  LockKeyhole,
  MessageCircle,
  Folder,
  ChevronRight,
  History,
  Square,
  ShieldCheck,
  Command,
  Orbit,
  ArrowLeft,
  Layers,
  Trash2,
  Download,
} from "lucide-react";
import type { Route, Space } from "../model";
import {
  proposeAction,
  entry,
  rank,
  buildPrompt,
  type Entry,
  type Kind,
} from "./data";
import Library from "./Library";
import "./home.css";
const Models = lazy(() => import("./Models"));
export const icons = {
  Notes: NotebookPen,
  Tasks: CheckCheck,
  Knowledge: BookOpen,
  Calendar: CalendarDays,
  Memory: Brain,
  Workflows: Workflow,
  Chats: MessageCircle,
  Receipt: History,
};
type Props = {
  route: Route;
  destination: { page: string; query: string; key: number };
  workspace: Space;
  spaces: Space[];
  switchSpace: (s: string) => void;
  navigate: (r: Route, view?: string, query?: string) => void;
  commands: () => void;
  running: number;
  activeTeam: boolean;
  tools: Record<string, string | null>;
};
const api = window.os!;
export type Write = (add: Entry[], remove?: string[]) => Promise<boolean>;
const error = (e: unknown) =>
  String(e).split("Error: ").at(-1) || "Request failed.";
export default function Home({
  route,
  destination,
  workspace: w,
  spaces,
  switchSpace,
  navigate,
  commands,
  tools,
  running,
  activeTeam,
}: Props) {
  const [rows, setRows] = useState<Entry[]>([]),
    [loaded, ready] = useState(false),
    [info, status] = useState<AIStatus>(),
    [message, say] = useState(""),
    [question, ask] = useState(""),
    [turns, setTurns] = useState<Entry[]>([]),
    [draft, respond] = useState(""),
    [busy, working] = useState(""),
    [privacy, conceal] = useState(false),
    [useLibrary, include] = useState(false),
    [pinned, pin] = useState<Entry>(),
    [searching, search] = useState(false);
  const [folders, authorized] = useState<string[]>([]);
  useEffect(() => {
    if (route === "Privacy")
      void api
        ?.info()
        .then((d) => authorized(d.folders))
        .catch(() => say("Folder permissions unavailable."));
  }, [route]);
  const retentionKey = "personal.chat.retention:" + w.id;
  const [days, retain] = useState(() =>
    Number(localStorage.getItem(retentionKey) || 0),
  );
  const [clock, tick] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const live = useRef(""),
    input = useRef<HTMLTextAreaElement>(null),
    end = useRef<HTMLDivElement>(null);
  function stop() {
    if (live.current) void api.aiCancel(live.current);
    live.current = "";
    working("");
    respond("");
  }
  useEffect(() => {
    let active = true;
    api
      ?.libraryRead(w.id)
      .then((data) => {
        if (active) {
          setRows(data);
          ready(true);
        }
      })
      .catch(() =>
        say(
          "Library unavailable. Check your keychain or library version, then restart. Your files are unchanged.",
        ),
      );
    return () => {
      active = false;
      if (live.current) void api.aiCancel(live.current);
      live.current = "";
    };
  }, [w.id]);
  useEffect(() => {
    void api
      ?.aiStatus()
      .then(status)
      .catch(() => say("Unable to read model settings."));
    if (route !== "Home") {
      stop();
      if (privacy) {
        setTurns([]);
        ask("");
        conceal(false);
      }
    }
  }, [route]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [draft, turns]);
  const write: Write = async (add, remove = []) => {
    if (!loaded) {
      say("Library unavailable.");
      return false;
    }
    try {
      await api.libraryWrite(w.id, add, remove);
      const ids = new Set([...remove, ...add.map((a) => a.id)]);
      setRows((old) => [...add, ...old.filter((r) => !ids.has(r.id))]);
      if (remove.length) {
        setTurns((old) => old.filter((r) => !remove.includes(r.id)));
      }
      pin((old) =>
        old && !remove.includes(old.id)
          ? add.find((a) => a.id === old.id) || old
          : undefined,
      );
      return true;
    } catch {
      say("Could not save. Check the keychain and the 12 MiB workspace limit.");
      return false;
    }
  };
  useEffect(() => {
    if (!loaded || ![7, 30, 90].includes(days)) return;
    const expired = rows
      .filter((r) => r.kind === "Chats" && r.at < clock - days * 86400000)
      .map((r) => r.id);
    if (expired.length) void write([], expired);
  }, [loaded, clock, days]);
  const items = useMemo(() => [...rows].sort((a, b) => b.at - a.at), [rows]);
  function reset() {
    stop();
    ask("");
    setTurns([]);
    pin(undefined);
    say("");
    include(false);
    search(false);
  }
  const open = (row: Entry) => {
    if (row.kind === "Chats") {
      reset();
      conceal(false);
      setTurns(
        items
          .filter(
            (r) =>
              r.kind === "Chats" &&
              (r.source || r.id) === (row.source || row.id),
          )
          .reverse(),
      );
      navigate("Home");
    } else navigate("Library", row.kind, row.id);
  };
  const consult = (row: Entry) => {
    reset();
    conceal(false);
    pin(row);
    navigate("Home");
    requestAnimationFrame(() => input.current?.focus());
  };
  const [semantic, setSemantic] = useState<{
    text: string;
    model: string;
    query: number[];
  }>();
  const semanticVector =
    semantic?.text === question &&
    semantic.model === info?.embedding &&
    useLibrary
      ? semantic.query
      : undefined;
  const context = items.filter((r) =>
    ["Knowledge", "Memory", "Tasks", "Calendar", "Notes"].includes(r.kind),
  );
  const suggestions = useMemo(
    () =>
      useLibrary
        ? rank(context, question, semanticVector, info?.embedding).slice(0, 4)
        : [],
    [items, question, useLibrary, semanticVector],
  );
  const action =
    !privacy && !searching && !pinned && !useLibrary
      ? proposeAction(question)
      : undefined;
  const local = info?.local.includes(info.provider);
  async function submit() {
    const q = question.trim();
    if (!q || busy) return;
    if (searching) {
      navigate("Library", "All", q);
      return;
    }
    if (action) {
      navigate("Library", action.kind, "propose:" + q);
      ask("");
      return;
    }
    if (useLibrary && !suggestions.length) {
      say(
        "No matching context. Try other keywords, attach a specific record or turn off Library.",
      );
      return;
    }
    if (!info?.model) {
      say(
        "Choose an installed model in Models, or switch to Search to find local records.",
      );
      return;
    }
    if (!privacy && !loaded) {
      say(
        "Library unavailable. Start a private chat to continue without saving.",
      );
      return;
    }
    if (privacy && !local) {
      say("Private chats require a local model. Select one in Models.");
      return;
    }
    const id = crypto.randomUUID();
    live.current = id;
    working(id);
    say("");
    const unlisten = api.onAI(id, (delta) => {
      if (live.current === id) respond((s) => s + delta);
    });
    try {
      const sources = privacy
        ? []
        : pinned
          ? [pinned]
          : useLibrary
            ? suggestions
            : [];
      const prompt = buildPrompt(
        q,
        sources,
        turns,
        semanticVector,
        info?.embedding,
      );
      const answer = await api.aiGenerate(id, prompt, privacy);
      if (live.current !== id) return;
      const row = entry("Chats", q, answer, {
        question: q,
        source: turns[0]?.source || id,
        category: info.provider + " · " + info.model,
        refs: sources.map((s) => s.id),
      });
      if (!privacy) await write([row]);
      if (live.current !== id) return;
      setTurns([...turns, row]);
      ask("");
      pin(undefined);
    } catch (e) {
      if (live.current === id) say(error(e));
    } finally {
      unlisten();
      if (live.current === id) {
        live.current = "";
        working("");
        respond("");
      }
    }
  }
  const lib = (kind: Kind, create = false) =>
    navigate("Library", kind, create ? "new" : "");
  const sources = pinned ? [pinned] : useLibrary ? suggestions : [];
  const due = items.filter(
    (r) =>
      r.kind === "Workflows" &&
      r.date &&
      !r.done &&
      new Date(r.date).getTime() <= clock,
  );
  return (
    <div className={"personal " + (route === "Home" ? "landing" : "")}>
      <div className="personalBar">
        <Folder />
        <select
          title="Current workspace"
          aria-label="Current workspace"
          value={w.id}
          onChange={(e) => switchSpace(e.target.value)}
        >
          {spaces.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <ChevronRight />
        {route === "Home" ? "Assistant" : route}
        <span className="spacer" />
        {due.length > 0 && (
          <button onClick={() => open(due[0])}>
            {due.length} due for review
          </button>
        )}
        {route === "Home" && (
          <>
            <button onClick={() => lib("Chats")}>
              <History />
              History
            </button>
            <button title="New conversation" onClick={reset}>
              <Plus />
              New chat
            </button>
          </>
        )}
        <button data-tour="commands" title="Command palette" onClick={commands}>
          <Command />K
        </button>
      </div>
      {message && (
        <button role="alert" className="personalAlert" onClick={() => say("")}>
          {message} ×
        </button>
      )}
      {route === "Home" ? (
        <section
          className={"assistant " + (turns.length || busy ? "thread" : "")}
        >
          {turns.length || busy ? (
            <div className="conversation glass" aria-live="polite">
              {turns.map((t) => (
                <article key={t.id}>
                  <h3>{t.question || t.title}</h3>
                  <small>{t.category}</small>
                  <p>{t.body}</p>
                  {t.refs?.map((id, i) => {
                    const r = items.find((a) => a.id === id);
                    return r ? (
                      <button key={id} onClick={() => open(r)}>
                        [{i + 1}] {r.title}
                      </button>
                    ) : null;
                  })}
                  {!privacy && (
                    <button
                      onClick={() => {
                        void write([
                          entry("Notes", t.title, t.body, {
                            source: "Assistant draft",
                          }),
                        ]).then((ok) => ok && say("Saved to Notes."));
                      }}
                    >
                      <NotebookPen />
                      Save as note
                    </button>
                  )}
                </article>
              ))}
              {busy && (
                <article>
                  <h3>{question}</h3>
                  <p>{draft || "Waiting for " + info?.provider + "…"}</p>
                </article>
              )}
              <div ref={end} />
            </div>
          ) : (
            <div className="greeting">
              <div>
                {new Intl.DateTimeFormat("en", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                }).format(new Date())}
              </div>
              <h1>
                {searching ? (
                  "Search your library"
                ) : privacy ? (
                  "Private conversation"
                ) : (
                  <>
                    What’s on your <em>mind?</em>
                  </>
                )}
              </h1>
            </div>
          )}
          <div className="composer glass">
            {action && (
              <div className="attached">
                <button onClick={() => void submit()}>
                  Review in {action.kind} · {action.title.slice(0, 50)}{" "}
                  <ChevronRight />
                </button>
              </div>
            )}
            {!searching && useLibrary && info?.embedding && question.trim() && (
              <button
                aria-pressed={!!semanticVector}
                disabled={!!busy}
                onClick={async () => {
                  if (semanticVector) {
                    setSemantic(undefined);
                    return;
                  }
                  try {
                    const query = await api.aiEmbed(question.slice(0, 1800));
                    setSemantic({
                      text: question,
                      query,
                      model: info.embedding,
                    });
                  } catch {
                    say(
                      "Local embeddings unavailable. Use keywords or update the index.",
                    );
                  }
                }}
              >
                Hybrid search
              </button>
            )}
            {!searching && sources.length > 0 && (
              <div className="attached">
                {sources.map((s) => (
                  <span key={s.id}>{s.title}</span>
                ))}
                <button
                  onClick={() => {
                    pin(undefined);
                    include(false);
                  }}
                >
                  Remove context
                </button>
              </div>
            )}
            <textarea
              ref={input}
              disabled={!!busy}
              aria-label="Message"
              placeholder={
                searching
                  ? "Find a note, task, conversation or document…"
                  : "Ask a question, or type “Add task” followed by a title…"
              }
              value={question}
              maxLength={8000}
              onChange={(e) => ask(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  void submit();
                }
              }}
            />
            <div className="personalLine">
              <button
                disabled={!!busy}
                aria-pressed={searching}
                onClick={() => {
                  search(!searching);
                  input.current?.focus();
                }}
              >
                <Search />
                Search
              </button>
              {!searching && (
                <>
                  <button
                    disabled={!!busy || privacy}
                    aria-pressed={useLibrary || !!pinned}
                    onClick={() => {
                      pin(undefined);
                      include(!useLibrary && !pinned);
                    }}
                  >
                    <BookOpen />
                    Library
                  </button>
                  <button
                    disabled={!!busy}
                    aria-pressed={privacy}
                    onClick={() => {
                      reset();
                      conceal(!privacy);
                    }}
                    title="Starts a new unsaved conversation"
                  >
                    <LockKeyhole />
                    Private
                  </button>
                </>
              )}
              <span className="spacer" />
              {!searching && (
                <button
                  className="modelLink"
                  disabled={!!busy}
                  onClick={() => navigate("Models")}
                >
                  <Layers />
                  {info?.model
                    ? info.provider + " · " + info.model
                    : "Choose model"}
                </button>
              )}
              <button
                className="send"
                title={
                  busy
                    ? "Stop response"
                    : searching
                      ? "Search library"
                      : "Send message"
                }
                disabled={!busy && !question.trim()}
                onClick={() => (busy ? stop() : void submit())}
              >
                {busy ? <Square /> : <ArrowUp />}
              </button>
            </div>
          </div>
          {!turns.length && !busy && (
            <div className="suggest">
              {privacy ? (
                <span>Local only · This chat won’t be saved</span>
              ) : searching ? (
                <button onClick={() => navigate("Library")}>
                  Browse everything
                  <ChevronRight />
                </button>
              ) : (
                <>
                  <button onClick={() => lib("Notes", true)}>
                    <NotebookPen />
                    New note
                  </button>
                  <button onClick={() => lib("Tasks", true)}>
                    <CheckCheck />
                    Add task
                  </button>
                  <button onClick={() => lib("Knowledge")}>
                    <BookOpen />
                    Documents
                  </button>
                  <button onClick={() => navigate("Agents", "Runs")}>
                    <Orbit />
                    Run agent
                  </button>
                </>
              )}
            </div>
          )}
        </section>
      ) : (
        <div className="personalPane glass">
          {route === "Models" ? (
            <Suspense>
              <Models />
            </Suspense>
          ) : route === "Privacy" ? (
            <section className="privacyPanel">
              <ShieldCheck />
              <h2>Privacy & storage</h2>
              <h3>Inference · {info?.mode} mode</h3>
              <p>
                {info?.provider} · {info?.model || "No model selected"} ·{" "}
                {local ? "Loopback server" : "External provider"}
              </p>
              <p>
                Home chat uses local servers only. Subscription terminals send
                data through the signed-in CLI. Local mode blocks managed
                subscription sessions. Ordinary shells still have network
                access.
              </p>
              <button onClick={() => navigate("Models")}>
                Manage providers
                <ChevronRight />
              </button>
              {info?.legacyKeys ? (
                <button
                  onClick={async () => {
                    try {
                      await window.os!.aiClearLegacyKeys();
                      status(await window.os!.aiStatus());
                    } catch {
                      say("Keys unchanged.");
                    }
                  }}
                >
                  Remove disabled API keys ({info.legacyKeys})
                </button>
              ) : null}
              <h3>Access on this Mac</h3>
              <p>
                Coding tools detected ·{" "}
                {["claude", "codex"].filter((k) => tools[k]).join(", ") ||
                  "None"}
                <br />
                Active terminals here · {running} · Agent run ·{" "}
                {activeTeam ? "Active" : "Idle"}
                <br />
                Workspace folder · {w.cwd || "Home"}
              </p>
              <details>
                <summary>
                  Authorized folders on this Mac · {folders.length}
                </summary>
                {folders.map((f) => (
                  <p key={f}>{f}</p>
                ))}
                <p>
                  Home is always available for interactive shells. Imported
                  files are copies and do not grant shell access. Structured
                  agents receive text only.
                </p>
              </details>
              <button onClick={() => navigate("Settings")}>
                Review folder and tool access
                <ChevronRight />
              </button>
              <h3>
                {w.name} library · {items.length} records ·{" "}
                {items.filter((r) => r.kind === "Memory").length} memories ·{" "}
                {Math.ceil(new Blob([JSON.stringify(items)]).size / 1024)} KiB
              </h3>
              <p>
                Record contents are encrypted using a key protected by your Mac
                keychain. Workspace layouts, canvas notes and agent run logs
                remain separate and unencrypted. Exports are plaintext. Deleting
                a record does not erase references quoted in saved answers.
              </p>
              <div className="personalLine">
                <button
                  disabled={!loaded}
                  onClick={() =>
                    api
                      .exportFile(backup(w.name, items))
                      .catch(() => say("Export failed."))
                  }
                >
                  <Download />
                  Export library
                </button>
                {loaded && <Restore items={items} write={write} say={say} />}
                {[
                  ["Chats", "Forget chats"],
                  ["Memory", "Forget memories"],
                  ["All", "Clear library"],
                ].map(([type, label]) => (
                  <button
                    key={type}
                    disabled={!items.length}
                    onClick={async () => {
                      const ids = items
                        .filter((a) => type === "All" || a.kind === type)
                        .map((a) => a.id);
                      if (
                        ids.length &&
                        confirm(
                          label +
                            "? This permanently removes " +
                            ids.length +
                            " records in " +
                            w.name +
                            ".",
                        ) &&
                        (await write([], ids))
                      ) {
                        reset();
                        say("Removed " + ids.length + " records.");
                      }
                    }}
                  >
                    <Trash2 />
                    {label}
                  </button>
                ))}
              </div>
              <label className="retention">
                Keep saved chats
                <select
                  aria-label="Chat retention"
                  value={days}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (
                      n &&
                      !confirm(
                        "Delete saved chats older than " +
                          n +
                          " days in this workspace? Cleanup runs while your library is open.",
                      )
                    )
                      return;
                    localStorage.setItem(retentionKey, String(n));
                    retain(n);
                  }}
                >
                  <option value={0}>Until I delete them</option>
                  {[7, 30, 90].map((n) => (
                    <option key={n} value={n}>
                      {n} days
                    </option>
                  ))}
                </select>
              </label>
              <WorkspacePrivacy
                workspace={w.id}
                active={activeTeam}
                say={say}
              />
              <h3>Assistant transfers and downloads · excludes CLI sessions</h3>
              {info?.history.length ? (
                info.history.map((h, i) => (
                  <p key={i}>
                    {new Date(h.at).toLocaleString()} · {h.provider} · {h.event}{" "}
                    · {h.chars} characters
                  </p>
                ))
              ) : (
                <p>No assistant transfers recorded.</p>
              )}
            </section>
          ) : loaded ? (
            <Library
              key={destination.key}
              {...{ destination, items, write, consult, open, info, say }}
            />
          ) : (
            <p>Opening library…</p>
          )}
        </div>
      )}
      {route === "Home" && !turns.length && !busy && (
        <div className="homeFoot">
          <button onClick={() => navigate("Privacy")}>
            <ShieldCheck />
            {info?.mode
              ? info.mode[0].toUpperCase() + info.mode.slice(1)
              : "Loading"}{" "}
            mode
          </button>
          <span className="spacer" />
          {items.length > 0 && (
            <button onClick={() => open(items[0])}>
              Recent · {items[0].title}
              <ChevronRight />
            </button>
          )}
          <button onClick={() => navigate("Build")}>
            <ArrowLeft />
            Open workspace
          </button>
        </div>
      )}
    </div>
  );
}
