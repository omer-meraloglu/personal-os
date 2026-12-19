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
