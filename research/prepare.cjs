const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { examples, verify } = require("./dataset.cjs");
const { generate } = require("./scenarios.cjs");
const { system, evaluate, summarize, reward } = require("./evaluate.cjs");
const digest = (value) => createHash("sha256").update(value).digest("hex");
function pack(variants = 1) {
  const all = verify(generate(variants));
  const data =
    examples("train", variants)
      .map((x) => JSON.stringify(x))
      .join("\n") + "\n";
  const splits = {};
  for (const name of ["train", "validation", "test"]) {
    const rows = all.filter((r) => r.split === name);
    splits[name] = {
      cases: rows.length,
      families: new Set(rows.map((r) => r.family)).size,
      sha256: digest(JSON.stringify(rows)),
    };
  }
  return {
    data,
    manifest: {
      version: 1,
      variants,
      generated: "synthetic",
      promptSHA256: digest(system),
      dataSHA256: digest(data),
      splits,
    },
  };
}
function prepare(dir, variants) {
  const { data, manifest } = pack(variants);
  fs.mkdirSync(dir, { mode: 0o700 });
  for (const [name, bytes] of [
    ["train.jsonl", data],
    ["manifest.json", JSON.stringify(manifest, null, 2) + "\n"],
  ])
    fs.writeFileSync(path.join(dir, name), bytes, { flag: "wx", mode: 0o600 });
  return manifest;
}
function replay(report) {
  assert(["validation", "test"].includes(report.split));
  const available = verify(generate()).filter((r) => r.split === report.split);
  assert(report.results.length && report.results.length <= available.length);
  if (Object.hasOwn(report, "contract"))
    assert.deepEqual(report.contract, pack().manifest);
  else
    assert.deepEqual(
      report,
      require("./validation-preview.json"),
      "Only the original preview predates manifests",
    );
  const rows = report.results.map((r, i) => {
    const row = available[i];
    assert.equal(r.id, row.id);
    assert.equal(r.language, row.language);
    assert(Number.isFinite(r.ms) && r.ms >= 0);
    assert(r.tps === null || (Number.isFinite(r.tps) && r.tps >= 0));
    assert.equal(typeof r.response, "string");
    let prediction;
    try {
      prediction = JSON.parse(r.response);
    } catch {
      prediction = null;
    }
    const score = evaluate(row, prediction);
    for (const k of Object.keys(score))
      assert.deepEqual(score[k], r[k], "score mismatch for " + r.id + " " + k);
    return { ...r, reward: reward(row, prediction) };
  });
  for (const key of ["overall", "en", "tr"])
    assert.deepEqual(
      summarize(rows.filter((r) => key === "overall" || r.language === key)),
      report[key],
    );
  return {
    cases: rows.length,
    coverage: rows.length / available.length,
    verifiedReward: rows.map((r) => r.reward),
    manifestBound: !!report.contract,
  };
}
if (require.main === module) {
  const [op, target, variants = "1"] = process.argv.slice(2);
  if (op === "prepare") console.log(prepare(target, Number(variants)));
  else if (op === "replay")
    console.log(replay(JSON.parse(fs.readFileSync(target, "utf8"))));
  else if (op === "manifest")
    process.stdout.write(JSON.stringify(pack(Number(target)).manifest));
  else throw Error("Choose prepare DIRECTORY [VARIANTS] or replay REPORT");
}
module.exports = { prepare, pack, replay };
