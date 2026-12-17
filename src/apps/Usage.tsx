import { useState } from "react";
import { Download, Plus, Trash2 } from "lucide-react";
import {
  aggregate,
  compact,
  day,
  money,
  simulation,
  tokens,
  usage,
  useLedger,
  type RecordRow,
  type Period,
  periodStart,
} from "./data";
import "./apps.css";

function Series({
  rows,
  mode,
  period,
}: {
  rows: RecordRow[];
  period: Period;
  mode: "cost" | "tokens";
}) {
  const [hover, set] = useState<number>();
  const groups = aggregate(rows, "date").sort((a, b) =>
    a.label.localeCompare(b.label),
  );
  const max = Math.max(0.01, ...groups.map((g) => g[mode]));
  const x = (i: number) =>
    groups.length === 1 ? 300 : (600 * i) / (groups.length - 1);
  const y = (n: number) => 158 - (146 * n) / max;
  const selected = hover === undefined ? undefined : groups[hover];
  return (
    <div className="ledger-chart">
      <svg
        viewBox="0 0 600 175"
        preserveAspectRatio="none"
        role="img"
        aria-label={period + " " + mode + " by provider, recorded dates only"}
        onMouseLeave={() => set(undefined)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          set(
            Math.round(
              ((e.clientX - rect.left) / rect.width) * (groups.length - 1),
            ),
          );
        }}
      >
        {[12, 85, 158].map((v) => (
          <path
            key={v}
            d={"M0 " + v + "H600"}
            stroke="var(--line)"
            strokeDasharray="3 4"
          />
        ))}
        {aggregate(rows, "provider").map((p, i) => {
          const map = new Map(
            aggregate(
              rows.filter((r) => r.provider === p.label),
              "date",
            ).map((d) => [d.label, d]),
          );
          const points = groups.map((g, j) => {
            const v = map.get(g.label);
            return !v || (mode === "cost" && v.unknown === v.count)
              ? null
              : ([x(j), y(v[mode])] as const);
          });
          return (
            <g key={p.label} color={color(i)}>
              {points.map((point, k) => {
                if (!point) return null;
                const [a, b] = point;
                const prev = points[k - 1];
                if (!prev)
                  return (
                    <circle key={k} cx={a} cy={b} r={2} fill="currentColor" />
                  );
                const mid = (prev[0] + a) / 2;
                const path =
                  "M" +
                  prev.join(" ") +
                  " C" +
                  mid +
                  " " +
                  prev[1] +
                  " " +
                  mid +
                  " " +
                  b +
                  " " +
                  a +
                  " " +
                  b;
                return (
                  <g key={k}>
                    <path
                      d={path + "V158H" + prev[0] + "Z"}
                      fill="currentColor"
                      opacity=".12"
                    />
                    <path
                      d={path}
                      stroke="currentColor"
                      strokeWidth="1.65"
                      fill="none"
                    />
                  </g>
                );
              })}
            </g>
          );
        })}
        {selected && (
          <line
            x1={x(hover!)}
            x2={x(hover!)}
            y2="158"
            stroke="currentColor"
            opacity=".55"
          />
        )}
      </svg>
      <div className="ledger-row">
        {[groups[0], groups.at(-1)].map((g, i) => (
          <small key={i}>{g?.label}</small>
        ))}
      </div>
      {selected && (
        <strong style={{ left: Math.min(72, x(hover!) / 6) + "%" }}>
          {selected.label} ·{" "}
          {mode === "tokens" ? compact(selected.tokens) : price(selected)}
        </strong>
      )}
    </div>
  );
}
function color(i: number) {
  return ["#ed8d76", "#86abe6", "#78cbb0", "#d5adf2"][i % 4];
}
function price(v: { unknown: number; count: number; cost: number }) {
  return v.unknown === v.count
    ? "Unknown"
    : money(v.cost) + (v.unknown ? " + unknown" : "");
}
export default function Usage({ workspace = "local" }: { workspace?: string }) {
  return <Ledger key={workspace} workspace={workspace} />;
}
function Ledger({ workspace }: { workspace: string }) {
  const { rows, save, error } = useLedger("usage.v1." + workspace, usage);
  const [demo, toggle] = useState(false);
  const [adding, add] = useState(false);
  const [query, search] = useState("");
  const [provider, choose] = useState("");
  const [start, from] = useState(day(-29)),
    [end, to] = useState(day());
  const [mode, setMode] = useState<"cost" | "tokens">("cost");
  const [period, setPeriod] = useState<Period>("Daily");
  const data = demo ? simulation() : rows;
  const results = data.filter(
    (r) =>
      (!provider || provider === r.provider) &&
      r.date >= start &&
      r.date <= end &&
      [r.model, r.project, r.agent, r.provider]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const providers = aggregate(results, "provider");
  const total = results.reduce((sum, r) => sum + tokens(r), 0);
  const sum = results.reduce((v, r) => v + (r.cost ?? 0), 0);
  const unknown = results.filter((r) => r.cost === null).length;
  return (
    <section className="ledger">
      <article>
        <header>
          <b>Usage</b>
          {["Manual records", "Simulation"].map((v, i) => (
            <button
              key={v}
              aria-pressed={!!i === demo}
              onClick={() => {
                toggle(!!i);
                choose("");
                search("");
                add(false);
                from(day(-29));
                to(day());
              }}
            >
              {v}
            </button>
          ))}
          <span style={{ flex: 1 }} />
          {!demo && (
            <button onClick={() => add(!adding)}>
              <Plus size={14} /> Add record
            </button>
          )}
          {results.length > 0 && (
            <button
              onClick={async () => {
                const data = JSON.stringify({
                  provenance: demo ? "simulation" : "manual",
                  currency: "USD",
                  records: results,
                });
                try {
                  if (window.os) {
                    await window.os.exportFile(data);
                    return;
                  }
                  const a = document.createElement("a");
                  a.download = (demo ? "simulation" : "manual") + "-usage.json";
                  a.href = URL.createObjectURL(
                    new Blob([data], { type: "application/json" }),
                  );
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
                } catch {
                  alert("Could not export the selected usage records.");
                }
              }}
            >
              <Download size={14} /> Export JSON
            </button>
          )}
        </header>
        {error && <p role="alert">{error}</p>}
        {adding && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const d = Object.fromEntries(new FormData(e.currentTarget));
              const row = usage.safeParse({
                ...d,
                id: crypto.randomUUID(),
                input: Number(d.input),
                output: Number(d.output),
                cost: d.cost ? Number(d.cost) : null,
              });
              if (!row.success) {
                alert("Enter names and valid amounts.");
                return;
              }
              if (save([row.data, ...rows])) {
                add(false);
                choose("");
                search("");
                from(row.data.date < start ? row.data.date : start);
                to(row.data.date > end ? row.data.date : end);
              }
            }}
          >
            {[
              "provider",
              "model",
              "agent",
              "project",
              "date",
              "input",
              "output",
              "cost",
            ].map((k, i) => (
              <label key={k}>
                {k}
                {i === 7 ? " (USD, optional)" : i >= 5 ? " tokens" : ""}
                <input
                  type={i === 4 ? "date" : i > 4 ? "number" : "text"}
                  defaultValue={i === 4 ? day() : undefined}
                  maxLength={80}
                  min={i > 4 ? 0 : undefined}
                  max={i > 4 ? 1e9 : undefined}
                  step={i === 7 ? "any" : 1}
                  name={k}
                  required={i !== 7}
                />
              </label>
            ))}
            <button>Save</button>
          </form>
        )}
        <p>
          {demo
            ? "Simulation · Synthetic token and cost data only. No billing or account connection."
            : "Manually entered · USD · No provider connection"}
        </p>
        <header>
          <select
            aria-label="Provider"
            value={provider}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">All providers</option>
            {aggregate(data, "provider").map((p) => (
              <option key={p.label}>{p.label}</option>
            ))}
          </select>
          <input
            type="search"
            placeholder="Search usage"
            aria-label="Search usage"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <input
            type="date"
            aria-label="From"
            value={start}
            onChange={(e) => from(e.target.value)}
          />
          –
          <input
            type="date"
            aria-label="To"
            value={end}
            onChange={(e) => to(e.target.value)}
          />
          <select
            aria-label="Chart interval"
            value={period}
            onChange={(e) => setPeriod(e.target.value as Period)}
          >
            <option>Daily</option>
            <option>Weekly</option>
            <option>Monthly</option>
          </select>
          <span style={{ flex: 1 }} />
          {(["cost", "tokens"] as const).map((v) => (
            <button
              key={v}
              aria-pressed={mode === v}
              onClick={() => setMode(v)}
            >
              {v}
            </button>
          ))}
        </header>
        {!results.length ? (
          <p className="ledger-empty">
            {data.length
              ? "No records in this selection. Adjust dates or filters."
              : "Add a usage record or open Simulation to explore the charts."}
          </p>
        ) : (
          <>
            <div className="ledger-overview">
              <div>
                <small>
                  {mode === "cost" ? "Recorded cost" : "Processed tokens"}
                </small>
                <h2>
                  {mode === "tokens"
                    ? compact(total)
                    : price({ cost: sum, unknown, count: results.length })}
                </h2>
                {providers.map((p, i) => (
                  <div key={p.label} className="ledger-row">
                    <span>
                      <i style={{ background: color(i) }} />
                      {p.label}
                    </span>
                    {mode === "tokens" ? compact(p.tokens) : price(p)}
                  </div>
                ))}
              </div>
              <Series
                rows={results.map((r) => ({
                  ...r,
                  date: periodStart(r.date, period),
                }))}
                mode={mode}
                period={period}
              />
            </div>
            <div className="ledger-stats">
              {Object.entries({
                "Processed tokens": compact(total),
                "Input tokens": compact(
                  results.reduce((v, r) => v + r.input, 0),
                ),
                "Output tokens": compact(
                  results.reduce((v, r) => v + r.output, 0),
                ),
                Records: results.length,
                "Unknown costs": unknown,
              }).map(([k, v]) => (
                <div key={k}>
                  <small>{k}</small>
                  {v}
                </div>
              ))}
            </div>
            <div className="ledger-grid">
              {(["model", "project", "agent", "provider"] as const).map((k) => (
                <table key={k}>
                  <thead>
                    <tr>
                      <th>{k}</th>
                      <th>Cost</th>
                      <th>Share¹</th>
                      <th>Tokens</th>
                    </tr>
                  </thead>
                  <tbody>
                    {aggregate(results, k).map((g) => (
                      <tr key={g.label}>
                        <td>{g.label}</td>
                        <td>{price(g)}</td>
                        <td>
                          {total
                            ? Math.round((g.tokens * 100) / total) + "%"
                            : "—"}
                        </td>
                        <td>{compact(g.tokens)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ))}
            </div>
            <p>
              ¹ Share of processed tokens. Chart shows dates with records only.
              Unknown costs excluded from subtotals.
            </p>
            <details>
              <summary>Individual records ({results.length})</summary>
              {results.map((r) => (
                <div className="ledger-row" key={r.id}>
                  {r.date} · {r.provider} / {r.model} · {r.agent} · {r.project}{" "}
                  · {tokens(r)} tokens ·{" "}
                  {r.cost === null ? "Unknown" : money(r.cost)}
                  {!demo && (
                    <button
                      aria-label="Delete record"
                      onClick={() => {
                        if (confirm("Delete this record?"))
                          save(rows.filter((v) => v.id !== r.id));
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </details>
          </>
        )}
      </article>
    </section>
  );
}
