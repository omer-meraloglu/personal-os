// Opt-in. Requires a running local Ollama instance. Approve only synthetic text.
const { agents } = require("../desktop/provider.cjs");
const { randomUUID } = require("node:crypto");
const assert = require("node:assert/strict");
const model = process.argv[2];
assert(model);
const source = require("esbuild").buildSync({
  entryPoints: ["src/agents/runner.ts"],
  write: false,
  platform: "node",
  bundle: true,
  format: "cjs",
}).outputFiles[0].text;
const runner = { exports: {} };
new Function("module", "require", source)(runner, require);
const goal =
  "Summarize this fictional note in one sentence, keeping the exact owner, action and deadline. Lina must submit printer proof on Tuesday.";
const port = agents({
  confirm: async ({ provider, goal: g, model: m, count }) =>
    provider === "ollama" &&
    m === model &&
    g.includes(goal) &&
    [1, 2].includes(count),
});
const reports = [];
runner.exports
  .execute(
    {
      agent: { id: "m", manager: true, name: "Lead", role: "Manager" },
      team: [],
      engine: "ollama",
      model,
      goal,
      delegation: {
        providers: ["ollama"],
        limit: 1,
        parallel: false,
        review: false,
      },
    },
    randomUUID(),
    port,
    new AbortController().signal,
    (e) => console.log(e.child || "Manager", e.kind, e.provider),
    (name, text) => reports.push({ name, text }),
  )
  .then((result) => {
    assert.equal(reports.length, 1);
    assert.match(result, /\bLina\b/i);
    assert.match(result, /\bTuesday\b/i);
    assert.match(result, /\bproof\b/i);
    console.log("Manager-created specialist passed", result.slice(0, 250));
  })
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => port.stopAll());
