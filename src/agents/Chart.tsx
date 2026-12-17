import { useState, useRef } from "react";
import {
  Users,
  Plus,
  Minus,
  Scan,
  Layers,
  Code2,
  Box,
  Command,
  Globe,
  PenTool,
  Database,
} from "lucide-react";
import { active, hues, type RecordEvent, type Agent } from "./model";

const icons = [Code2, Layers, Box, Database, Globe, PenTool];
const polar = (r: number, a: number) => [r * Math.cos(a), r * Math.sin(a)];
const arc = (r: number, start: number, end: number) =>
  "M" +
  polar(r, start) +
  "A" +
  [r, r, 0, +(end - start > Math.PI), 1, ...polar(r, end)];
const tau = Math.PI * 2;
const origin = { x: 0, y: 0, k: 1 };
export default function Chart({
  groups,
  agents,
  states,
  onSelect,
  selected,
  focus,
  onFocus,
  map,
  current,
}: {
  groups: string[];
  agents: Agent[];
  states: Map<string, RecordEvent>;
  onSelect: (a: string) => void;
  selected: string;
  focus: string;
  onFocus: (g: string) => void;
  map: boolean;
  current?: RecordEvent;
}) {
  const [transform, set] = useState(origin);
  const drag = useRef<{ x: number; y: number }>(null);
  const [hover, tip] = useState<{ text: string; x: number; y: number }>();
  const zoom = (s: number) =>
    set((t) => ({ ...t, k: Math.min(4, Math.max(0.5, t.k * s)) }));
  const all = groups.filter((g) => agents.some((a) => a.dept === g));
  const tree = map || !!focus;
  const count = all.length;
  const width = tau / count;
  const points = new Map<string, number[]>();
  const branches = all.map((g, i) => {
    const list = agents.filter((a) => a.dept === g);
    const color = hues[groups.indexOf(g) % 6],
      Icon = icons[groups.indexOf(g) % 6];
    const angle = -Math.PI / 3 + i * width;
    const left = angle - width * 0.5 + 0.025,
      right = angle + width * 0.5 - 0.025;
    const center = tree
      ? [((i - (count - 1) / 2) * 950) / count, -40]
      : polar(92, angle);
    const [cx, cy] = center;
    const [lx, ly] = polar(274, angle);
    const sign = lx < 0 ? -1 : 1;
    const labelX = tree ? cx : lx + sign * 24,
      labelY = tree ? cy : ly;
    const start = tree ? [0, 210] : [0, 0];
    const select = () => {
      set(origin);
      onFocus(g === focus ? "" : g);
    };
    return (
      <g key={g} color={color}>
        {tree && count === 1 && (
          <text
            y="99"
            fontWeight="750"
            fontSize="86"
            textAnchor="middle"
            fill={color}
            opacity=".26"
          >
            {g.slice(0, 15).toUpperCase()}
          </text>
        )}
        {!tree && (
          <>
            {Array.from({ length: 13 }, (_, j) => (
              <path
                key={j}
                fill="none"
                stroke={color}
                strokeWidth={j === 11 ? 2 : 0.7}
                opacity={j === 11 ? 0.86 : 0.48}
                strokeDasharray={j === 12 ? "1 3" : undefined}
                d={arc(196 + j * 5, left, right)}
              />
            ))}
            <path
              fill="none"
              stroke={color}
              d={"M" + polar(254, angle) + " L" + [lx, ly] + " h" + sign * 17}
            />
          </>
        )}
        <path
          stroke={color}
          strokeOpacity=".7"
          fill="none"
          d={
            "M" +
            start +
            " C0 " +
            (tree ? 75 : 0) +
            " " +
            cx +
            " " +
            (tree ? 115 : cy) +
            " " +
            center
          }
        />
        {list.map((a, j) => {
          const theta = left + ((right - left) * (j + 0.5)) / list.length;
          const [x, y] = tree
            ? [
                cx + ((j % 3) - 1) * Math.min(41, 224 / count),
                cy - 69 - 54 * Math.floor(j / 3),
              ]
            : polar(141 + (j % 2) * 27, theta);
          points.set(a.id, [x, y]);
          const [ex, ey] = tree ? [x, y] : polar(227 + (j % 3) * 7, theta);
          const [mx, my] = tree
            ? [count === 1 ? cx : x, cy - 32]
            : polar(116, theta);
          const event = states.get(a.id),
            live = active(event);
          const state =
            event?.kind === "failed"
              ? "#ff7662"
              : event?.kind === "approval"
                ? "#ffd982"
                : live
                  ? "#83ebc0"
                  : color;
          const showNames = tree && count === 1;
          const nx = showNames ? ((j + 0.5) / list.length - 0.5) * 940 : x,
            ny = showNames
              ? -154 - Math.cos((j / list.length - 0.5) * Math.PI) * 99
              : y;
          if (showNames) points.set(a.id, [nx, ny]);
          return (
            <g
              key={a.id}

              className="agNode"
              onPointerMove={(e) => {
                if (!drag.current)
                  tip({
                    text: a.name + " · " + (event?.detail || "Idle"),
                    x:
                      e.clientX -
                      (e.currentTarget
                        .closest(".agChart")
                        ?.getBoundingClientRect().left || 0),
                    y:
                      e.clientY -
                      (e.currentTarget
                        .closest(".agChart")
                        ?.getBoundingClientRect().top || 0),
                  });
              }}
              onPointerLeave={() => tip(undefined)}
              onClick={() => {
                tip(undefined);
                onSelect(a.id);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") onSelect(a.id);
              }}
            >
              <path
                fill="none"
                d={
                  "M" +
                  center +
                  " Q" +
                  [mx, my] +
                  " " +
                  [nx, ny] +
                  (tree ? "" : " L" + [ex, ey])
                }
                stroke={state}
                opacity={live ? 1 : 0.56}
                strokeDasharray={live ? "5 3" : "2 3"}
              />
              {!tree && (
                <circle cx={ex} cy={ey} r="3" stroke={state} fill="#17151d" />
              )}
              <g transform={"translate(" + [nx, ny] + ")"}>
                <rect
                  role="button"
                  aria-label={a.name}
                  tabIndex={0}
                  className="agSquare"
                  x="-11"
                  y="-11"
                  width="22"
                  height="22"
                  rx="5"
                  fill="#17141f"
                  stroke={selected === a.id ? "white" : state}
                  strokeWidth={selected === a.id ? 3 : 1}
                />
                {a.manager ? (
                  <Users pointerEvents="none" x={-8} y={-8} size={16} />
                ) : (
                  <Icon pointerEvents="none" x={-6} y={-6} size={12} />
                )}
                {event && <circle cx={10} cy={-9} r="3.3" fill={state} />}
                {showNames && (
                  <text y="-23" textAnchor="middle" fill="white" fontSize="12">
                    {a.name.slice(
                      0,
                      Math.min(18, Math.max(3, Math.floor(122 / list.length))),
                    )}
                  </text>
                )}
              </g>
            </g>
          );
        })}
        <g
          onClick={select}
          onKeyDown={(e) => {
            if (e.key === "Enter") select();
          }}
          className="agNode"
        >
          {!tree && (
            <g transform={"translate(" + center + ")"}>
              <rect
                className="agSquare"
                x="-13"
                y="-13"
                width="26"
                height="26"
                rx="5"
                fill="#201a27"
                stroke={color}
              />
              <Icon x={-8} y={-8} size={16} />
            </g>
          )}
          <g
            role="button"
            tabIndex={0}
            aria-label={"Expand " + g}
            transform={"translate(" + [labelX, labelY] + ")"}
            textAnchor={tree ? "middle" : sign < 0 ? "end" : "start"}
          >
            {!tree && (
              <rect
                x={sign < 0 ? -134 : 0}
                y="-22"
                width="134"
                height="45"
                fill="transparent"
              />
            )}
            {tree && (
              <rect
                x="-69"
                y="-22"
                width="138"
                height="45"
                rx="8"
                fill="#120f19"
                stroke={color}
                strokeOpacity=".68"
              />
            )}
            <text fill={color} fontSize="10" letterSpacing="1.5" y="-5">
              {list.length} {list.length === 1 ? "NODE" : "NODES"}
            </text>
            <text fill="white" fontSize="14" fontWeight="550" y="13">
              {g.slice(0, 17)}
            </text>
          </g>
        </g>
      </g>
    );
  });
  const from = current?.from && points.get(current.from),
    to = current && points.get(current.agent);
  return (
    <div className="agChart">
      <svg
        viewBox="-520 -310 1040 620"
        width="100%"
        height="100%"
        aria-label="Organization"
        onWheel={(e) => zoom(Math.exp(-e.deltaY * 0.003))}
        onPointerDown={(e) => {
          if ((e.target as Element).closest(".agNode")) return;
          drag.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (drag.current) {
            const scale = e.currentTarget.getScreenCTM()?.a || 1;
            const x = (e.clientX - drag.current.x) / scale,
              y = (e.clientY - drag.current.y) / scale;
            set((t) => ({ ...t, x: t.x + x, y: t.y + y }));
            drag.current = { x: e.clientX, y: e.clientY };
          }
        }}
        onLostPointerCapture={() => (drag.current = null)}
      >
        <g
          transform={
            "translate(" +
            [transform.x, transform.y] +
            ") scale(" +
            transform.k +
            ")"
          }
        >
          {!tree &&
            [56, 63, 92, 141, 168, 183, 262].map((r) => (
              <circle
                key={r}
                r={r}
                fill="none"
                stroke="#fff"
                strokeOpacity=".24"
                strokeDasharray={r === 63 ? "2 6" : "1 4"}
              />
            ))}
          {agents.map((a) => {
            const lead = a.reportsTo && points.get(a.reportsTo),
              worker = points.get(a.id);
            return lead && worker ? (
              <line
                pointerEvents="none"
                key={a.id}
                x1={lead[0]}
                y1={lead[1]}
                x2={worker[0]}
                y2={worker[1]}
                stroke="#ffdb98"
                strokeOpacity={0.45}
                strokeDasharray="4 5"
              />
            ) : null;
          })}
          {branches}
          {from && to && (
            <path
              key={current.id}
              d={"M" + from + " Q0 0 " + to}
              fill="none"
              stroke="#fff"
              strokeDasharray="4 5"
              className="agPath"
              pointerEvents="none"
            />
          )}
          <g transform={tree ? "translate(0 210)" : ""}>
            {hues.map((c, i) => (
              <path
                key={c}
                d={arc(45, (i * tau) / 6, (i * tau) / 6 + 0.98)}
                stroke={c}
                strokeWidth="3"
                strokeDasharray="1 2"
                fill="none"
              />
            ))}
            <circle r="38" fill="#17141c" stroke="#fff5" />
            <Command color="white" x={-13} y={-19} size={26} />
            <text fill="#fff" fontSize="9" textAnchor="middle" y="22">
              {focus ? agents.length + " nodes" : "Personal OS"}
            </text>
          </g>
        </g>
      </svg>
      {hover && (
        <div
          className="agTip"
          style={{
            left: "clamp(0px," + (hover.x + 10) + "px,100% - 250px)",
            top: Math.max(0, hover.y - 44),
          }}
        >
          {hover.text}
        </div>
      )}
      <div className="agZoom">
        <button title="Zoom out" onClick={() => zoom(0.85)}>
          <Minus />
        </button>
        <button
          title="Fit organization"
          onClick={() => {
            set(origin);
            onFocus("");
          }}
        >
          <Scan />
        </button>
        <button title="Zoom in" onClick={() => zoom(1 / 0.85)}>
          <Plus />
        </button>
      </div>
    </div>
  );
}
