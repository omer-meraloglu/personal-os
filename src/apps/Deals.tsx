import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { deal, money, stages, useLedger } from "./data";
import "./apps.css";

export default function Deals({ workspace = "local" }: { workspace?: string }) {
  return <Pipeline key={workspace} workspace={workspace} />;
}
function Pipeline({ workspace }: { workspace: string }) {
  const { rows, error, save } = useLedger("deals.v1." + workspace, deal);
  const [adding, add] = useState(false);
  const [stage, filter] = useState("");
  const [query, search] = useState("");
  const open = rows.filter((r) => r.stage !== "Paid" && r.stage !== "Lost");
  const shown = rows.filter(
    (r) =>
      (!stage || stage === r.stage) &&
      (r.brand + " " + r.title).toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <section className="ledger deals">
      <article>
        <header>
          <b>Brand Deals</b>
          <span style={{ flex: 1 }} />{" "}
          <button onClick={() => add(!adding)}>
            <Plus size={14} /> New deal
          </button>
        </header>
        {error && <p role="alert">{error}</p>}
        {adding && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const d = Object.fromEntries(new FormData(e.currentTarget));
              const row = deal.safeParse({
                ...d,
                id: crypto.randomUUID(),
                stage: "Inquiry",
                value: Number(d.value),
              });
              if (!row.success) {
                alert("Enter a brand and campaign.");
                return;
              }
              if (save([row.data, ...rows])) {
                add(false);
                filter("");
                search("");
              }
            }}
          >
            <label>
              Brand
              <input name="brand" maxLength={80} required />
            </label>
            <label>
              Campaign
              <input name="title" maxLength={80} required />
            </label>
            <label>
              Value (USD)
              <input
                type="number"
                name="value"
                step=".01"
                min={0}
                max={1e9}
                required
              />
            </label>
            <button>Save deal</button>
          </form>
        )}
        <p>Pipeline · Open value</p>
        <h2>{money(open.reduce((s, r) => s + r.value, 0))}</h2>
        <div className="ledger-stats">
          {stages.map((s) => {
            const list = rows.filter((r) => r.stage === s);
            return (
              <button
                key={s}
                aria-pressed={stage === s}
                onClick={() => filter(stage === s ? "" : s)}
              >
                <small>
                  {s} · {list.length}
                </small>
                {money(list.reduce((v, r) => v + r.value, 0))}
                <progress max={rows.length || 1} value={list.length} />
              </button>
            );
          })}
        </div>
        <header>
          <input
            type="search"
            aria-label="Search deals"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Brand or campaign"
          />
          <button
            onClick={() => {
              search("");
              filter("");
            }}
          >
            All deals ({rows.length})
          </button>
        </header>
        {!shown.length ? (
          <p className="ledger-empty">
            {rows.length
              ? "No matching deals."
              : "Create your first deal to track a campaign from inquiry to payment."}
          </p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Brand</th>
                <th>Campaign</th>
                <th>Value</th>
                <th>Stage</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td>{r.brand}</td>
                  <td>{r.title}</td>
                  <td>{money(r.value)}</td>
                  <td>
                    <select
                      aria-label={r.brand + " stage"}
                      value={r.stage}
                      onChange={(e) => {
                        const next = deal.parse({
                          ...r,
                          stage: e.target.value,
                        });
                        save(rows.map((v) => (r.id === v.id ? next : v)));
                      }}
                    >
                      {stages.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <button
                      aria-label="Delete deal"
                      onClick={() => {
                        if (confirm("Delete this deal?"))
                          save(rows.filter((v) => r.id !== v.id));
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </article>
    </section>
  );
}
