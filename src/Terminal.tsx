import { parseLimits, report } from "./limits";
import { useEffect, useRef, useState } from "react";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { SearchAddon } from "@xterm/addon-search";
import { Search, Play, Square, X, TerminalSquare } from "lucide-react";
import "@xterm/xterm/css/xterm.css";

type Props = {
  id: string;
  kind: TerminalKind;
  cwd?: string;
  fontSize?: number;
  active?: boolean;
  autoStart?: boolean;
  onStatus?: (status: string, exitCode?: number) => void;
};
export default function Terminal({
  id,
  kind,
  cwd,
  fontSize = 13,
  active,
  autoStart,
  onStatus,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const handler = useRef(onStatus);
  handler.current = onStatus;
  const [status, setStatus] = useState("disconnected");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState(false);
  const api = useRef<{
    term: XTerm;
    fit: () => void;
    find: SearchAddon;
    start: () => void;
    interrupt: () => void;
    stop: () => void;
  } | null>(null);
  const autostart = useRef(autoStart);
  useEffect(() => {
    const el = host.current,
      os = window.os!;
    if (!el || !os) return;
    const term = new XTerm({
      allowTransparency: true,
      fontSize,
      fontFamily: "Menlo, monospace",
      lineHeight: 1.16,
      scrollback: 6000,
      theme: {
        background: "#00000000",
        foreground: "#fff9f4",
        selectionBackground: "#e5d6ff55",
        cursor: "#ffc18d",
      },
      minimumContrastRatio: 4.5,
    });
    const fitAddon = new FitAddon(),
      find = new SearchAddon();
    term.loadAddon(fitAddon);
    term.loadAddon(find);
    term.open(el);
    term.textarea?.setAttribute("aria-label", kind + " terminal input");
    term.parser.registerOscHandler(52, () => true);
    term.attachCustomKeyEventHandler((e) => {
      if (e.metaKey && e.key === "f") {
        if (e.type === "keydown") setSearch(true);
        return false;
      }
      return true;
    });
    let state = "disconnected",
      disposed = false,
      session = "",
      unsubscribe = () => {};
    function change(next: string, code?: number) {
      if (disposed) return;
      state = next;
      setStatus(next);
      handler.current?.(next, code);
    }
    function fit() {
      if (el?.clientWidth && el.clientHeight && !disposed) fitAddon.fit();
    }
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    term.onResize(({ cols, rows }) => {
      if (state === "running") void os.resize(session, cols, rows);
    });
    term.onData((data) => {
      if (state === "running") void os.input(session, data);
    });
    let pending: number | undefined,
      previous = "";
    function scanLimits() {
      if (pending !== undefined || (kind !== "claude" && kind !== "codex"))
        return;
      pending = window.setTimeout(() => {
        pending = undefined;
        if (disposed || state !== "running") return;
        const b = term.buffer.active;
        const rows = Array.from(
          { length: term.rows },
          (_, i) => b.getLine(b.baseY + i)?.translateToString(true) ?? "",
        );
        const limits = parseLimits(kind, rows);
        const next = JSON.stringify(limits);
        if (next !== previous) report(kind, limits);
        previous = next;
      }, 180);
    }
    async function start() {
      if (disposed || state === "running" || state === "starting") return;
      setMessage("");
      change("starting");
      previous = "";
      term.reset();
      fit();
      const key = crypto.randomUUID();
      session = key;
      unsubscribe();
      unsubscribe = os.subscribe(key, (event) => {
        if (event.data !== undefined) {
          const data = event.data;
          term.write(data, () => {
            void os.ack(key, data.length);
            if (!disposed) scanLimits();
          });
        } else {
          change("exited", event.exitCode);
          setMessage("Exited with code " + event.exitCode);
        }
      });
      const error = await os
        .start(key, kind, cwd, term.cols, term.rows)
        .catch(() => "Desktop unavailable");
      if (disposed) {
        void os.stop(key);
        return;
      }
      if (error) {
        setMessage(error);
        change("error");
        return;
      }
      if (state === "starting") {
        change("running");
        void os.resize(key, term.cols, term.rows);
      }
    }
    api.current = {
      term,
      fit,
      find,
      start,
      interrupt: () => {
        if (state === "running") {
          void os.input(session, "\x03");
          term.focus();
        }
      },
      stop: () => void os.stop(session),
    };
    queueMicrotask(() => {
      if (disposed) return;
      if (autostart.current) {
        autostart.current = false;
        void start();
      } else change("disconnected");
    });
    return () => {
      disposed = true;
      clearTimeout(pending);
      observer.disconnect();
      unsubscribe();
      if (session) void os.stop(session);
      api.current = null;
      term.dispose();
    };
  }, [id, kind, cwd]);
  useEffect(() => {
    if (api.current) {
      api.current.term.options.fontSize = fontSize;
      api.current.fit();
    }
  }, [fontSize]);
  useEffect(() => {
    if (active && status === "running" && !search) api.current?.term.focus();
  }, [active, status, search]);
  const running = status === "running";
  return (
    <div
      style={{
        height: "100%",
        position: "relative",
        display: "flex",
        flexDirection: "column",
        padding: "4px 12px 6px",
        color: "#fff9f4",
      }}
      onKeyDown={(e) => {
        if (e.metaKey && e.key === "f") e.preventDefault();
      }}
    >
      <div
        style={{
          minHeight: 0,
          flex: 1,
          visibility:
            status === "disconnected" || status === "error"
              ? "hidden"
              : undefined,
        }}
        ref={host}
      />
      {(status === "disconnected" || status === "error") && (
        <div
          style={{
            position: "absolute",
            inset: "0 16px 34px",
            display: "grid",
            alignContent: "center",
            justifyItems: "center",
            gap: 9,
            overflow: "hidden",
          }}
        >
          <TerminalSquare
            style={{
              color: "var(--accent,#edb675)",
              width: 26,
              height: 26,
              strokeWidth: 1.4,
            }}
          />
          <strong style={{ fontSize: 13, fontWeight: 500 }}>
            {kind === "shell"
              ? "Local shell"
              : kind === "codex"
                ? "Codex CLI"
                : kind === "claude"
                  ? "Claude Code"
                  : kind}
          </strong>
          <span
            style={{
              font: "11px Menlo,monospace",
              opacity: 0.75,
              maxWidth: "100%",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
            title={cwd}
          >
            {cwd || "~"}
          </span>
          {window.os && (
            <button
              style={{
                marginTop: 3,
                background: "#ffffff18",
                padding: "5px 12px",
                border: "1px solid #ffffff22",
                borderRadius: 7,
              }}
              onClick={() => api.current?.start()}
            >
              <Play size={11} /> Start session
            </button>
          )}
        </div>
      )}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          fontSize: 11,
          minHeight: 28,
          borderTop: "1px solid #ffffff1c",
        }}
      >
        {search ? (
          <>
            <input
              aria-label="Find in terminal"
              autoFocus
              placeholder="Find text · Enter for next"
              style={{ flex: 1, minWidth: 0 }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setSearch(false);
                if (e.key === "Enter")
                  e.shiftKey
                    ? api.current?.find.findPrevious(e.currentTarget.value)
                    : api.current?.find.findNext(e.currentTarget.value);
              }}
            />
            <button
              aria-label="Previous match"
              title="Previous match (Shift+Enter)"
              onClick={(e) => {
                const input =
                  e.currentTarget.parentElement?.querySelector("input");
                if (input) {
                  api.current?.find.findPrevious(input.value);
                  input.focus();
                }
              }}
            >
              ↑
            </button>
            <button
              aria-label="Next match"
              title="Next match (Enter)"
              onClick={(e) => {
                const input =
                  e.currentTarget.parentElement?.querySelector("input");
                if (input) {
                  api.current?.find.findNext(input.value);
                  input.focus();
                }
              }}
            >
              ↓
            </button>
            <button aria-label="Close search" onClick={() => setSearch(false)}>
              <X size={13} />
            </button>
          </>
        ) : (
          <>
            <span
              role="status"
              title={message || cwd}
              style={{
                flex: 1,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                opacity: 0.82,
              }}
            >
              {!window.os
                ? "Open the desktop app to run a shell"
                : message ||
                  (status === "disconnected"
                    ? "Offline · No process attached"
                    : cwd || "~")}
            </span>
            {window.os && status !== "disconnected" && status !== "error" && (
              <>
                <button
                  aria-label="Search terminal"
                  title="Find (⌘F)"
                  onClick={() => setSearch(true)}
                >
                  <Search size={12} />
                </button>
                {running ? (
                  <>
                    <button
                      aria-label="Interrupt foreground process"
                      aria-keyshortcuts="Control+C"
                      title="Interrupt foreground process (Ctrl+C)"
                      onClick={() => api.current?.interrupt()}
                    >
                      ⌃C
                    </button>
                    <button
                      title="End terminal session"
                      onClick={() => api.current?.stop()}
                    >
                      <Square size={10} /> Stop
                    </button>
                  </>
                ) : (
                  <button
                    disabled={status === "starting"}
                    onClick={() => api.current?.start()}
                  >
                    <Play size={11} />{" "}
                    {status === "exited" ? "Restart" : "Start"}
                  </button>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
