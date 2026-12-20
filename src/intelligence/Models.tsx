import { stopTeams } from "../agents/runner";
import { useEffect, useState, useRef } from "react";
import {
  Download,
  RefreshCw,
  ShieldCheck,
  LockKeyhole,
  Check,
  HardDrive,
} from "lucide-react";
import "./models.css";

const GB = (n: number) => (n / 2 ** 30).toFixed(1) + " GiB";
const modes: Record<AIMode, string> = {
  local: "Local",
  hybrid: "Hybrid",
  cloud: "Cloud",
};
const error = (e: unknown) =>
  String(e).split("Error: ").at(-1) || "Request failed.";
export default function Models() {
  const api = window.os;
  const [info, status] = useState<AIStatus>();
  const [provider, choose] = useState("Ollama");
  const [model, select] = useState("");
  const [context, limit] = useState(4096);
  const [mode, switchMode] = useState<AIMode>("local");
  const [embedding, embed] = useState("");
  const [models, list] = useState<AIModel[]>([]);
  const [notice, say] = useState("");
  const [busy, working] = useState("");
  const [digest, verify] = useState("");
  const [target, pull] = useState("");
  const [custom, endpoint] = useState("");
  const [objective, prefer] = useState("balanced");
  const [key, password] = useState("");
  const [report, show] = useState("");
  const active = useRef("");
  const offRef = useRef<(() => void) | null>(null);
  const load = async () => {
    if (!api) return;
    const s = await api.aiStatus();
    status(s);
    choose(s.provider);
    endpoint(s.custom || "");
    select(s.model);
    limit(s.context);
    switchMode(s.mode);
    embed(s.embedding);
  };
  useEffect(() => {
    load().catch((e) => say(error(e)));
    return () => {
      offRef.current?.();
      if (active.current) void api?.aiCancel(active.current);
    };
  }, []);
  if (!api || !info)
    return (
      <div className="models">{notice || "Checking desktop settings…"}</div>
    );
  const local = info.local.includes(provider);
  const pending =
    provider === "Custom" &&
    (info.provider !== "Custom" || custom !== info.custom);
  const caps =
    models.find((m) => m.name === model)?.capabilities ||
    info.registry[provider];
  const ollama = provider === "Ollama";
  const allowed = (m: AIMode) =>
    Object.keys(info.endpoints).filter(
      (k) => m === "hybrid" || info.local.includes(k) === (m === "local"),
    );
  const reset = (p: string) => {
    choose(p);
    select(p === info.provider ? info.model : "");
    list([]);
    say("");
    password("");
    show("");
  };
  async function run(label: string, fn: (id: string) => Promise<string>) {
    const id = crypto.randomUUID();
    active.current =
      label === "Checking runtime…"
        ? "discovery"
        : label === "Waiting for Ollama…"
          ? id
          : "";
    working(label);
    say("");
    show("");
    const off = api!.onAI(id, working);
    offRef.current = off;
    try {
      say(await fn(id));
    } catch (e) {
      say(error(e));
    } finally {
      off();
      offRef.current = null;
      working("");
      active.current = "";
    }
  }
  const discover = () =>
    run("Checking runtime…", async () => {
      const rows = await api.aiList(provider);
      list(rows);
      return rows.length
        ? "Found " + rows.length + " on " + provider + "."
        : "No installed models reported.";
    });
  const manage = (
    action: Parameters<IntelligenceBridge["aiManage"]>[1],
    name: string,
  ) =>
    run("Waiting for Ollama…", async (id) => {
      const response = await api.aiManage(id, action, name);
      if (action === "measure") return response;
      if (action === "inspect") {
        show(response);
        return name;
      }
      if (action === "delete") {
        if (model === name) select("");
        if (embedding === name) embed("");
        status(await api.aiStatus());
      }
      if (action === "pull") pull("");
      active.current = "discovery";
      list(await api.aiList("Ollama"));
      status(await api.aiStatus());
      return response;
    });
  return (
    <div className="models">
      <div className="row">
        <ShieldCheck />
        <strong>Assistant routing</strong>
        <span className="spacer" />
        <small>
          {modes[info.mode]} · {info.provider} ·{" "}
          {info.model || "No active model"}
        </small>
      </div>
      <fieldset disabled={!!busy}>
        <div className="row">
          {(Object.keys(modes) as AIMode[]).map((m) => (
            <button
              key={m}
              aria-pressed={mode === m}
              onClick={() => {
                switchMode(m);
                reset(allowed(m).includes(provider) ? provider : allowed(m)[0]);
              }}
            >
              {modes[m]}
            </button>
          ))}
        </div>
        <p>
          {mode === "local"
            ? "Assistant requests stay on loopback. External coding providers are blocked. Ordinary shells still have network access."
            : mode === "hybrid"
              ? "Choose a local runtime or explicitly select a cloud provider. No automatic fallback."
              : "Each external assistant request requires approval. Charges may apply."}
        </p>
        <div className="aiFields">
          <label>
            Runtime
            <select value={provider} onChange={(e) => reset(e.target.value)}>
              {allowed(mode).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Model ID
            <input
              placeholder={
                local ? "Find models or enter ID" : "Provider model ID"
              }
              value={model}
              onChange={(e) => select(e.target.value)}
            />
          </label>
          {ollama && (
            <label>
              Context
              <select
                value={context}
                onChange={(e) => limit(Number(e.target.value))}
              >
                {[2048, 4096, 8192, 16384, 32768].map((n) => (
                  <option key={n} value={n}>
                    {n.toLocaleString()}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {provider === "Custom" && (
          <label>
            OpenAI-compatible base URL
            <input
              autoComplete="off"
              value={custom}
              onChange={(e) => {
                password("");
                endpoint(e.target.value);
              }}
              placeholder="https://models.example.com/v1"
            />
            {pending
              ? "Apply settings and approve this destination before entering its dedicated key. Changing destinations removes the previous custom key."
              : "Only use a key issued for this destination."}
          </label>
        )}
        <p>
          {info.endpoints[provider]}
          {local
            ? " · Use a trusted server that runs locally and does not forward prompts."
            : " · Your input and any attached context will be reviewed before sending."}
        </p>
        <details>
          <summary>Capabilities · {provider}</summary>
          <p>
            Adapter · text requests ·{" "}
            {caps.streaming === "adapter" ? "streaming" : "single response"} ·{" "}
            {caps.local ? "loopback" : "external"} · pricing unknown
          </p>
          <p>
            Model reports · text {caps.text} · context{" "}
            {caps.context?.toLocaleString() || "unknown"} · vision {caps.vision}{" "}
            · reasoning {caps.reasoning} · tools {caps.tools} · embeddings{" "}
            {caps.embeddings} · structured output {caps.structured}
          </p>
          <p>
            Use Recommend for installed Ollama metadata. A reported feature does
            not enable tools or image input in chat.
          </p>
        </details>
        {!local && !pending && (
          <div className="row">
            <LockKeyhole />
            <input
              type="password"
              autoComplete="off"
              value={key}
              placeholder={
                info.credentials.includes(provider)
                  ? "Saved · enter replacement"
                  : "API key"
              }
              aria-label="Provider API key"
              onChange={(e) => password(e.target.value)}
            />
            <button
              disabled={!key}
              onClick={() =>
                run("Saving key…", async () => {
                  await api.aiCredential(provider, key, custom);
                  password("");
                  status(await api.aiStatus());
                  return "Key protected by system storage.";
                })
              }
            >
              Save key
            </button>
            {info.credentials.includes(provider) && (
              <button
                onClick={() =>
                  run("Removing key…", async () => {
                    await api.aiCredential(provider, "");
                    status(await api.aiStatus());
                    return "Key removed.";
                  })
                }
              >
                Remove key
              </button>
            )}
          </div>
        )}
        <div className="row">
          {local && (
            <button onClick={discover}>
              <RefreshCw />
              Find models
            </button>
          )}
          <span className="spacer" />
          <button
            className="primary"
            onClick={() =>
              run("Applying…", async () => {
                await api.aiConfigure({
                  mode,
                  provider,
                  model: model.trim(),
                  context,
                  embedding,
                  custom,
                });
                if (mode !== info.mode) stopTeams();
                await load();
                return "Assistant settings saved.";
              })
            }
          >
            <Check />
            Apply settings
          </button>
        </div>
      </fieldset>
      <div className="row" role="status" aria-live="polite">
        {busy || notice}
        {busy && active.current && (
          <button onClick={() => api.aiCancel(active.current)}>Cancel</button>
        )}
      </div>
      {report && <pre>{report}</pre>}
      {local && (
        <fieldset disabled={!!busy}>
          <div className="row">
            <HardDrive />
            <strong>On this Mac</strong>
            <span className="spacer" />
            <small>
              {GB(info.memory)} RAM · {GB(info.free)} free at last check
            </small>
          </div>
          <p>
            {info.memory <= 17 * 2 ** 30
              ? "Start with a quantized 1–4B model and a 4K context."
              : "Start with a small quantized model."}{" "}
            Disk size excludes runtime overhead and context memory.
          </p>
          {ollama && (
            <>
              <div className="row">
                <label>
                  Local preference
                  <select
                    value={objective}
                    onChange={(e) => prefer(e.target.value)}
                  >
                    <option value="balanced">Balanced</option>
                    <option value="responsive">Low latency</option>
                    <option value="complex">Complex work</option>
                  </select>
                </label>
                <button
                  onClick={() =>
                    run("Waiting for Ollama…", async (id) => {
                      const { choice, models } = await api.aiRecommend(
                        id,
                        context,
                        objective,
                      );
                      list(models);
                      if (!choice)
                        return "No confirmed local fit. Try a shorter context or choose a model manually.";
                      select(choice.name);
                      return (
                        "Suggested " +
                        choice.name +
                        " · " +
                        GB(choice.budget) +
                        " estimated allocation at " +
                        context +
                        " context. Select Apply settings to use it."
                      );
                    })
                  }
                >
                  Recommend
                </button>
              </div>
              <p>
                Checks metadata for up to 24 installed models. Estimates exclude
                other running apps. Measure runs one local test prompt with the
                saved context.
              </p>
            </>
          )}
          {models.map((m) => (
            <div className="aiModel" key={m.name}>
              <button
                title={m.digest}
                aria-pressed={model === m.name}
                onClick={() => select(m.name)}
              >
                {m.name}
              </button>
              <small>
                {[
                  m.size ? GB(m.size) : "",
                  m.quantization,
                  m.loaded ? "Loaded · " + GB(m.vram) + " VRAM" : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
              {ollama && (
                <>
                  <span className="spacer" />
                  <button onClick={() => manage("measure", m.name)}>
                    Measure
                  </button>
                  <button onClick={() => manage("inspect", m.name)}>
                    Model details
                  </button>
                  <button
                    onClick={() => manage(m.loaded ? "unload" : "load", m.name)}
                  >
                    {m.loaded ? "Unload" : "Load"}
                  </button>
                  <button onClick={() => manage("delete", m.name)}>
                    Remove
                  </button>
                </>
              )}
            </div>
          ))}
          {ollama && (
            <>
              <label>
                Local embedding model
                <select
                  value={embedding}
                  onChange={(e) => embed(e.target.value)}
                >
                  <option value="">Off</option>
                  {[
                    ...new Set(
                      [embedding, ...models.map((m) => m.name)].filter(Boolean),
                    ),
                  ].map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </label>
              <p>
                Choose an embedding-capable model for semantic retrieval. Select
                Apply settings after changing models.
              </p>
              <details>
                <summary>Import a local GGUF file</summary>
                <p>
                  Choose a single file. Compare its checksum with the publisher
                  before importing. Ollama manages storage, including any cached
                  copies left by cancellation.
                </p>
                <div className="row">
                  <input
                    placeholder="Expected SHA-256 (optional)"
                    aria-label="Expected checksum"
                    value={digest}
                    onChange={(e) =>
                      verify(e.target.value.trim().toLowerCase())
                    }
                  />
                  <button
                    onClick={() =>
                      run("Waiting for Ollama…", async (id) => {
                        const name = await api.aiImport(id, digest);
                        select(name);
                        verify("");
                        list(await api.aiList("Ollama"));
                        return (
                          "Imported " + name + ". Apply settings to use it."
                        );
                      })
                    }
                  >
                    Choose GGUF
                  </button>
                </div>
              </details>
              <details>
                <summary>Download from the Ollama library</summary>
                <p>
                  Requires a running Ollama service and internet access. Check
                  the license before downloading. Cancel stops the request and
                  may leave partial files in Ollama.
                </p>
                <div className="row">
                  <input
                    placeholder="Library name and tag"
                    aria-label="Ollama download"
                    value={target}
                    onChange={(e) => pull(e.target.value)}
                  />
                  <button
                    disabled={!target}
                    onClick={() => manage("pull", target.trim())}
                  >
                    <Download />
                    Download
                  </button>
                </div>
              </details>
            </>
          )}
        </fieldset>
      )}
      <details>
        <summary>Assistant transfer history · {info.history.length}</summary>
        <p>
          Last 50 approved sends and download requests on this Mac. Excludes
          prompts, replies and third-party shell or agent activity.
        </p>
        {info.history.map((h, i) => (
          <p key={i}>
            {new Date(h.at).toLocaleString()} · {h.provider} / {h.model} ·{" "}
            {h.event} {h.chars ? "· " + h.chars + " characters" : ""}
          </p>
        ))}
      </details>
    </div>
  );
}
