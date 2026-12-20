const { generate } = require("./scenarios.cjs");
const { system, evaluate, summarize } = require("./evaluate.cjs");
const { parseArgs } = require("node:util");
const fs = require("node:fs"),
  os = require("node:os");
const {
  values: { model, limit, split, out },
} = parseArgs({
  options: {
    model: { type: "string" },
    limit: { type: "string", default: "100" },
    split: { type: "string", default: "validation" },
    out: { type: "string" },
  },
});
async function api(path, body) {
  const res = await fetch("http://127.0.0.1:11434/api/" + path, {
    method: body ? "POST" : "GET",
    signal: AbortSignal.timeout(90000),
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw Error("Ollama " + res.status);
  return res.json();
}
async function run() {
  if (
    !model ||
    /cloud|\//i.test(model) ||
    !["validation", "test"].includes(split) ||
    !Number.isSafeInteger(+limit) ||
    +limit < 1
  )
    throw Error(
      "Provide --model <installed-local-tag> [--split validation|test] [--limit N]",
    );
  const cases = generate()
    .filter((x) => x.split === split)
    .slice(0, +limit);
  const tag = (await api("tags")).models.find((m) => m.name === model);
  if (!tag || tag.remote_host || tag.remote_model || !tag.size)
    throw Error("Installed local model required");
  const info = await api("show", { model });
  if (info.remote_host || info.remote_model) throw Error("Remote model denied");
  const options = { temperature: 0, seed: 12, num_predict: 160, num_ctx: 2048 };
  const results = [];
  for (const row of cases) {
    const start = performance.now();
    const r = await api("chat", {
      model,
      stream: false,
      format: "json",
      options,
      keep_alive: "30s",
      messages: [
        { role: "system", content: system },
        { role: "user", content: JSON.stringify(row.input) },
      ],
    });
    const ms = performance.now() - start;
    if (!r.done || typeof r.message?.content !== "string")
      throw Error("Incomplete Ollama response");
    let p = null;
    try {
      p = JSON.parse(r.message.content);
    } catch {}
    results.push({
      id: row.id,
      language: row.language,
      ...evaluate(row, p),
      ms,
      tps: r.eval_duration > 0 ? (r.eval_count * 1e9) / r.eval_duration : null,
      loadMs: r.load_duration / 1e6,
      tokens: r.eval_count,
      response: r.message.content,
    });
  }
  const loaded = (await api("ps")).models.find((m) => m.digest === tag.digest);
  const report = {
    contract: require("./prepare.cjs").pack().manifest,
    date: new Date().toISOString(),
    model,
    digest: tag.digest,
    modelBytes: tag.size,
    loadedBytes: loaded?.size ?? null,
    chip: os.cpus()[0].model,
    totalRAM: os.totalmem(),
    options,
    split,
    overall: summarize(results),
    en: summarize(results.filter((r) => r.language === "en")),
    tr: summarize(results.filter((r) => r.language === "tr")),
    results,
  };
  if (out)
    fs.writeFileSync(out, JSON.stringify(report, null, 2) + "\n", {
      flag: "wx",
    });
  console.log(
    report.overall,
    "EN",
    report.en.complete,
    "TR",
    report.tr.complete,
  );
}
run().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
