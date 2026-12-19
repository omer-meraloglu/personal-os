import {
  useEffect,
  lazy,
  Suspense,
  useRef,
  useState,
  type PointerEvent as PE,
} from "react";
import {
  Hand,
  MousePointer2,
  Scan,
  Columns2,
  Minus,
  Maximize2,
  Minimize2,
  X,
  TerminalSquare,
  StickyNote,
  Layers,
  Plus,
  Unlink,
  PanelLeft,
  SquareSplitHorizontal,
} from "lucide-react";
const Terminal = lazy(() => import("./Terminal"));
import { snap, type Panel, type Space, type State } from "./model";
export function drag(e: PE, move: (x: number, y: number) => void) {
  const x = e.clientX,
    y = e.clientY;
  const run = (ev: PointerEvent) => move(ev.clientX - x, ev.clientY - y);
  function end() {
    window.removeEventListener("pointermove", run);
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
  }
  window.addEventListener("pointermove", run);
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
}
type Props = {
  s: State;
  w: Space;
  visible: boolean;
  live: Record<string, string>;
  fresh: Set<string>;
  change: (data: Partial<Space>) => void;
  act: (action: string, p?: Panel) => void;
  status: (id: string, status: string, exit?: number) => void;
  focus: (id: string) => void;
};
export default function Canvas({
  s,
  w,
  visible,
  live,
  fresh,
  change,
  act,
  status,
  focus,
}: Props) {
  // Defer xterm until the canvas is first shown. Never tear down sessions on route changes.
  const [visited, visit] = useState(visible);
  useEffect(() => {
    if (visible) visit(true);
  }, [visible]);
  const ref = useRef<HTMLDivElement>(null),
    [hand, setHand] = useState(false);
  const { panels, view: v } = w;
  const active = panels.filter((a) => !a.min).at(-1);
  function zoom(
    k: number,
    x = ref.current!.clientWidth / 2,
    y = ref.current!.clientHeight / 2,
  ) {
    k = Math.min(2, Math.max(0.15, k));
    change({
      view: { k, x: x - ((x - v.x) * k) / v.k, y: y - ((y - v.y) * k) / v.k },
    });
  }
  function pan(e: PE) {
    drag(e, (x, y) => change({ view: { ...v, x: v.x + x, y: v.y + y } }));
  }
  function move(e: PE, p: Panel, resize = false) {
    if (full || p.max || (e.target as Element).closest("button,input")) return;
    e.preventDefault();
    const r = ref.current!,
      others = panels.filter((a) => a.id !== p.id);
    const peers = others.filter(
      (a) => !a.min && (!p.group || a.group !== p.group),
    );
    drag(e, (x, y) => {
      const left = snap(p.x + x / v.k, [
        (60 - v.x) / v.k,
        (r.clientWidth - 12 - v.x) / v.k - p.w,
        ...peers.flatMap((a) => [a.x, a.x + a.w + 10, a.x - p.w - 10]),
      ]);
      const top = snap(p.y + y / v.k, [
        (54 - v.y) / v.k,
        (r.clientHeight - 72 - v.y) / v.k - p.h,
        ...peers.flatMap((a) => [a.y, a.y + a.h + 10, a.y - p.h - 10]),
      ]);
      const shift = (a: Panel) => ({
        ...a,
        x: a.x + left - p.x,
        y: a.y + top - p.y,
      });
      change({
        panels: [
          ...others.map((a) =>
            !resize && p.group && p.group === a.group ? shift(a) : a,
          ),
          resize
            ? {
                ...p,
                w: Math.max(320, p.w + x / v.k),
                h: Math.max(190, p.h + y / v.k),
              }
            : shift(p),
        ],
      });
    });
  }
  const terminalMode = s.route === "Terminal";
  const terminal = panels.filter((a) => !a.min && a.kind !== "note").at(-1);
  const full = terminalMode || active?.max;
  const shown = terminalMode ? terminal : active;
  return (
    <div
      className="canvas"
      ref={ref}
      hidden={!visible}
      onWheel={(e) => {
        if (full || (!e.ctrlKey && (e.target as Element).closest(".window")))
          return;
        const r = ref.current!.getBoundingClientRect();
        if (e.ctrlKey || e.metaKey)
          zoom(
            v.k * Math.exp(-e.deltaY * 0.012),
            e.clientX - r.left,
            e.clientY - r.top,
          );
        else change({ view: { ...v, x: v.x - e.deltaX, y: v.y - e.deltaY } });
      }}
    >
      <div
        className="ground"
        style={{ zIndex: hand && !full ? 4 : 0 }}
        onPointerDown={pan}
      />
      <div
        className="spatial"
        style={{
          transform: full
            ? "none"
            : "translate(" + v.x + "px," + v.y + "px) scale(" + v.k + ")",
        }}
      >
        {panels.map((p, i) => (
          <article
            key={p.id}
            className={
              "window glass " +
              (p.kind === "note" ? "note " : "") +
              (active === p ? "focused " : "") +
              (p.min ? "minimized" : "")
            }
            style={
              full && shown === p
                ? { inset: "52px 12px 70px 12px", zIndex: i + 1 }
                : {
                    left: p.x,
                    top: p.y,
                    width: p.w,
                    height: p.h,
                    zIndex: i + 1,
                    visibility: full ? "hidden" : undefined,
                  }
            }
            onPointerDownCapture={() => active !== p && focus(p.id)}
            onFocusCapture={() => active !== p && focus(p.id)}
            inert={!!p.min}
          >
            <header
              onPointerDown={(e) => move(e, p)}
              onDoubleClick={(e) => {
                if (!(e.target as Element).closest("button"))
                  act(terminalMode ? "canvas" : "max", p);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                act("rename", p);
              }}
            >
              {p.kind === "note" ? <StickyNote /> : <TerminalSquare />}
              <button
                className="truncate title"
                title="Rename"
                onClick={() => act("rename", p)}
              >
                {p.name}
              </button>
              {p.kind !== "note" && (
                <small className="truncate" title={p.cwd || "Home"}>
                  <i className={live[p.id]} />
                  {live[p.id] || "Ready to start"}
                </small>
              )}
              <span className="spacer" />
              {p.group && (
                <button title="Ungroup" onClick={() => act("ungroup", p)}>
                  <Unlink />
                </button>
              )}
              <button title="Split" onClick={() => act("split", p)}>
                <SquareSplitHorizontal />
              </button>
              <button title="Minimize" onClick={() => act("min", p)}>
                <Minus />
              </button>
              <button
                title={
                  terminalMode ? "Return to canvas" : "Maximize or restore"
                }
                onClick={() => act(terminalMode ? "canvas" : "max", p)}
              >
                {p.max ? <Minimize2 /> : <Maximize2 />}
              </button>
              <button title="Close window" onClick={() => act("close", p)}>
                <X />
              </button>
            </header>
            {p.kind === "note" ? (
              <textarea
                aria-label="Note"
                placeholder="Write a note…"
                maxLength={50000}
                value={p.text || ""}
                onChange={(e) =>
                  change({
                    panels: panels.map((a) =>
                      a === p ? { ...a, text: e.target.value } : a,
                    ),
                  })
                }
              />
            ) : (
              (visited || visible || fresh.has(p.id)) && (
                <Suspense fallback={<span>Opening terminal…</span>}>
                  <Terminal
                    id={p.id}
                    kind={p.kind}
                    cwd={p.cwd}
                    fontSize={s.font}
                    active={visible && shown === p}
                    autoStart={fresh.has(p.id)}
                    onStatus={(a, b) => status(p.id, a, b)}
                  />
                </Suspense>
              )
            )}
            {!full && (
              <div className="grip" onPointerDown={(e) => move(e, p, true)} />
            )}
          </article>
        ))}
      </div>
      <div className="tools">
        <button
          className="glass"
          title="Toggle sidebar"
          onClick={() => act("sidebar")}
        >
          <PanelLeft />
        </button>
        <span className="glass pill">
          <i
            className={
              panels.some((p) => live[p.id] === "running") ? "running" : ""
            }
          />
          {terminalMode ? "Terminal" : "Canvas"} · {panels.length} windows
        </span>
      </div>
      {!full && (
        <>
          <div className="tools vertical glass">
            <button
              title="Select"
              aria-pressed={!hand}
              onClick={() => setHand(false)}
            >
              <MousePointer2 />
            </button>
            <button
              title="Pan"
              aria-pressed={hand}
              onClick={() => setHand(true)}
            >
              <Hand />
            </button>
            <button title="Add note" onClick={() => act("note")}>
              <StickyNote />
            </button>
            <button title="Fit all" onClick={() => act("fit")}>
              <Scan />
            </button>
            <button title="Tile windows" onClick={() => act("tile")}>
              <Columns2 />
            </button>
            <button title="Group windows" onClick={() => act("group")}>
              <Layers />
            </button>
          </div>
          <div className="zoom glass">
            <button title="Zoom out" onClick={() => zoom(v.k - 0.1)}>
              <Minus />
            </button>
            <input
              type="range"
              aria-label="Zoom"
              min="15"
              max="200"
              value={Math.round(v.k * 100)}
              onChange={(e) => zoom(+e.target.value / 100)}
            />
            <button title="Zoom in" onClick={() => zoom(v.k + 0.1)}>
              <Plus />
            </button>
            <button onClick={() => zoom(1)}>{Math.round(v.k * 100)}%</button>
          </div>
        </>
      )}
      {(!shown || (!terminalMode && panels.some((p) => p.min))) && (
        <div className="shelf glass">
          {!shown && (
            <button onClick={() => act("shell")}>
              <Plus /> New terminal
            </button>
          )}
          {panels
            .filter((p) => p.min && (!terminalMode || p.kind !== "note"))
            .map((p) => (
              <button key={p.id} onClick={() => focus(p.id)}>
                {p.name}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
