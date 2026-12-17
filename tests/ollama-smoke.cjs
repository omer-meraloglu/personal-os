// Opt-in integration test only. Requires an installed model and a local server.
// The approval fixture is limited to this one synthetic task and four loopback calls.
const { agents } = require("../desktop/provider.cjs");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const esbuild = require("esbuild");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const folder = fs.mkdtempSync(path.join(os.tmpdir(), "pos-smoke-"));
const goal =
  "Read these fictional notes and produce a two-bullet report of the owner, deadline and blocker in under 70 words. The Atlas launch is Friday. Lina must send artwork by Tuesday. The missing printer proof is blocking launch.";
const model = process.argv[2];
assert(model, "Supply the exact installed model name");
const port = agents({
  confirm: async (x) =>
    x.provider === "ollama" &&
    x.model === model &&
    x.count === 4 &&
    x.goal === goal,
});
(async () => {
  try {
    const file = path.join(folder, "runner.cjs");
    esbuild.buildSync({
      entryPoints: ["src/agents/runner.ts"],
      outfile: file,
      bundle: true,
      platform: "node",
    });
    const { execute } = require(file);
    assert((await port.agentModels()).includes(model));
    const job = {
      agent: { name: "Coordinator", role: "Manager", manager: true, id: "m" },
      team: ["List the owner and deadline", "Identify the blocker"].map(
        (role, i) => ({ name: "Worker " + i, role, id: "w" + i }),
      ),
      goal,
      engine: "ollama",
      model,
    };
    const outputs = [],
      steps = [];
    const result = await execute(
      job,
      randomUUID(),
      port,
      new AbortController().signal,
      (e) => {
        console.log(e.kind, e.agent, e.detail.slice(0, 100));
        steps.push(e);
      },
      (name, text) => outputs.push({ name, text }),
    );
    assert.equal(outputs.length, 2);
    assert.equal(steps.filter((e) => e.kind === "assigned").length, 2);
    assert.match(result, /Lina/i);
    assert.match(result, /proof|printer/i);
    console.log("Manager response:", result.slice(0, 600));
  } finally {
    port.stopAll();
    fs.rmSync(folder, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
