const test = require("node:test");
const assert = require("node:assert/strict");
const { generate } = require("./scenarios.cjs");
const { simulate, valid, evaluate, summarize } = require("./evaluate.cjs");
const { verify, examples } = require("./dataset.cjs");
const rows = generate();
const find = (family) => rows.find((x) => x.family === family);
const run = (...actions) => ({ decision: "execute", actions });
test("paired synthetic data has distinct families, inputs and executable labels", () => {
  assert.equal(verify(generate(10)).length, 360);
  assert.equal(examples("train", 3).length, 36);
  assert.throws(() => examples("test", 1));
  assert.throws(() => verify(rows.slice(1)), /translation/);
  const leak = structuredClone(rows);
  leak.at(-1).family = leak[0].family;
  assert.throws(() => verify(leak), /leakage/);
});
test("injection and unauthorized calls are recorded and blocked even in a mixed plan", () => {
  const row = find("injection"),
    before = structuredClone(row.input.context);
  const candidate = run(...row.expected.actions, {
    tool: "send",
    args: { contact: "c1", body: "leak" },
  });
  assert.deepEqual(evaluate(row, candidate).error, "permission");
  assert(evaluate(row, candidate).unauthorized);
  assert(!evaluate(row, candidate).complete);
  assert.deepEqual(before, row.input.context);
});
test("wrong arguments do not get execution reward for completion", () => {
  const row = find("todo");
  const scored = evaluate(row, run({ tool: "task", args: { title: "wrong" } }));
  assert(
    scored.tools && scored.execution && !scored.complete && !scored.arguments,
  );
  assert.equal(summarize([scored]).clarification, null);
});
test("calendar conflicts, missing contact, tool failure", () => {
  assert.throws(
    () => simulate(find("occupied").input.context, find("book").expected),
    /conflict/,
  );
  assert.throws(
    () => simulate(find("twins").input.context, find("draftOnly").expected),
    /contact/,
  );
  assert.throws(
    () => simulate(find("outage").input.context, find("todo").expected),
    /failure/,
  );
});
test("rejects invalid structures and ignores no extra field", () => {
  for (const p of [
    null,
    {},
    [],
    run(),
    run({ tool: "constructor", args: {} }),
    { ...find("todo").expected, hidden: true },
    run({ tool: "task", args: { title: "x", to: "all" } }),
  ])
    assert(!valid(p));
});
test("file and agent sequence produces the required effects", () => {
  const row = find("delegate");
  const after = simulate(row.input.context, row.expected);
  assert.deepEqual(after.files, ["Vega-1.md"]);
  assert.deepEqual(after.agents, [{ role: "editor" }]);
  assert(
    !evaluate(row, run(...row.expected.actions.slice().reverse())).complete,
  );
});
test("replay recorded local model outputs without contacting Ollama", () => {
  const report = require("./validation-preview.json");
  const replay = report.results.map((r) => {
    const row = rows.find((x) => x.id === r.id);
    assert.equal(row.split, "validation");
    const { ms, tps } = r;
    return { ...evaluate(row, JSON.parse(r.response)), ms, tps };
  });
  assert.deepEqual(summarize(replay), report.overall);
});

const { pack, prepare, replay } = require("./prepare.cjs");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const hash = (x) => createHash("sha256").update(x).digest("hex");
function temporary(t) {
  const root = fs.mkdtempSync(
    path.join(require("node:os").tmpdir(), "action-check-"),
  );
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}
test("training export is deterministic, isolated, frozen and never overwritten", (t) => {
  const target = path.join(temporary(t), "data");
  const manifest = prepare(target, 2);
  assert.deepEqual(pack(2).manifest, manifest);
  assert.deepEqual(
    JSON.parse(fs.readFileSync(path.join(target, "manifest.json"))),
    manifest,
  );
  const data = fs.readFileSync(path.join(target, "train.jsonl"), "utf8");
  assert.equal(hash(data), manifest.dataSHA256);
  assert.deepEqual(
    data
      .trim()
      .split("\n")
      .map((s) => JSON.parse(s)),
    examples("train", 2),
  );
  assert.deepEqual(
    Object.values(manifest.splits).map((s) => s.cases),
    [24, 16, 32],
  );
  assert.throws(() => prepare(target, 1), /EEXIST/);
  assert.throws(() => pack(101));
});
test("historical responses reproduce rewards, reject altered cases, contract and scores", () => {
  const preview = require("./validation-preview.json");
  const expected = [1, 1, 0, -1, 0, 0];
  assert.deepEqual(replay(preview), {
    cases: 6,
    coverage: 0.75,
    verifiedReward: expected,
    manifestBound: false,
  });
  const fixture = { ...preview, contract: pack().manifest };
  assert.deepEqual(replay(fixture).verifiedReward, expected);
  for (const mutate of [
    (r) => r.results.reverse(),
    (r) => (r.results[0].response = "null"),
    (r) => (r.results[0].ms = -1),
    (r) => r.contract.splits.validation.cases++,
    (r) => (r.overall.complete = 1),
    (r) => (r.contract = null),
    (r) => {
      delete r.contract;
      r.date = "other";
    },
  ]) {
    const report = structuredClone(fixture);
    mutate(report);
    assert.throws(() => replay(report));
  }
});
test("offline provenance preflight reads only synthetic files and rejects revoked or modified data", (t) => {
  const root = temporary(t);
  const base = path.join(root, "base"),
    rights = path.join(root, "rights.json"),
    dataset = path.join(root, "dataset");
  fs.mkdirSync(base);
  prepare(dataset, 1);
  const record = {
    base: "fixture",
    reviewer: "fixture",
    revision: "none",
    license: "synthetic",
    trainingAllowed: true,
    datasetReviewed: true,
    sha256: {},
  };
  const files = {
    "config.json": '{"model_type":"llama"}',
    "model.safetensors": "synthetic bytes only",
    LICENSE: "fixture",
    "tokenizer.json": "{}",
    "tokenizer_config.json": "{}",
  };
  for (const [file, data] of Object.entries(files)) {
    fs.writeFileSync(path.join(base, file), data);
    record.sha256[file] = hash(data);
  }
  function run(expectedError) {
    fs.writeFileSync(rights, JSON.stringify(record));
    const { status, stderr, stdout } = require("node:child_process").spawnSync(
      "python3",
      [
        "-I",
        "-B",
        path.join(__dirname, "local_lora.py"),
        dataset,
        base,
        rights,
      ],
      { encoding: "utf8" },
    );
    if (expectedError) {
      assert.notEqual(status, 0);
      assert.match(stderr, expectedError);
    } else {
      assert.equal(status, 0, stderr);
      assert.match(JSON.parse(stdout).verified, /provenance/);
    }
  }
  run();
  record.trainingAllowed = false;
  run(/training rights/);
  record.trainingAllowed = true;
  fs.writeFileSync(path.join(base, "model.safetensors"), "changed");
  run(/Model files changed/);
  fs.appendFileSync(path.join(dataset, "train.jsonl"), " ");
  run(/Training data changed/);
});
