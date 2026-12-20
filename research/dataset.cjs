const assert = require("node:assert/strict");
const { generate } = require("./scenarios.cjs");
const { system, simulate, evaluate } = require("./evaluate.cjs");
// A translated pair or a substituted slot never becomes a new holdout.
const normalize = (s) =>
  s
    .normalize("NFKC")
    .toLocaleLowerCase("tr")
    .replace(/vega-\d+/g, "<slot>")
    .replace(/\s+/g, " ")
    .trim();
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((k) => [k, canonical(value[k])]),
    );
  return value;
}
function verify(rows) {
  const ids = new Set(),
    groups = new Map(),
    exact = new Set(),
    pairs = new Map();
  for (const row of rows) {
    const { id, split, language, input, family, expected } = row;
    assert(["test", "train", "validation"].includes(split));
    assert(["en", "tr"].includes(language));
    assert(!ids.has(id), "duplicate id");
    ids.add(id);
    assert.equal(typeof family, "string");
    assert(family.length && input.instruction.trim().length);
    assert(Array.isArray(input.context.allow));
    const raw = JSON.stringify(canonical(input));
    assert(!exact.has(raw), "duplicate input");
    exact.add(raw);
    for (const key of [
      "family:" + family,
      "effects:" +
        normalize(
          JSON.stringify(
            canonical({
              context: {
                ...input.context,
                allow: [...input.context.allow].sort(),
              },
              expected,
            }),
          ),
        ),
      "text:" + normalize(input.instruction),
    ]) {
      assert(!groups.has(key) || groups.get(key) === split, "split leakage");
      groups.set(key, split);
    }
    const pairId = id.slice(0, -3);
    assert(id.endsWith("-" + language));
    const paired = pairs.get(pairId) || [];
    if (paired.length) {
      assert.equal(family, paired[0].family);
      assert.notEqual(language, paired[0].language);
      assert.deepEqual(expected, paired[0].expected);
      assert.deepEqual(input.context, paired[0].input.context);
      assert.equal(split, paired[0].split);
    }
    paired.push(row);
    pairs.set(pairId, paired);
    assert(evaluate(row, expected).complete);
  }
  for (const pair of pairs.values())
    assert.equal(pair.length, 2, "missing translation");
  return rows;
}
function examples(split = "train", variants = 1, format = "messages") {
  assert(["test", "train", "validation"].includes(split));
  assert(["messages", "cases"].includes(format));
  if (format === "messages")
    assert.equal(split, "train", "holdout export blocked for training");
  return verify(generate(variants))
    .filter((x) => x.split === split)
    .map((row) =>
      format === "messages"
        ? {
            messages: [
              { role: "system", content: system },
              { role: "user", content: JSON.stringify(row.input) },
              { role: "assistant", content: JSON.stringify(row.expected) },
            ],
          }
        : {
            ...row,
            system,
            expectedState: simulate(row.input.context, row.expected),
          },
    );
}
if (require.main === module) {
  const [split, variants = "1", format] = process.argv.slice(2);
  for (const row of examples(split, Number(variants), format))
    console.log(JSON.stringify(row));
}
module.exports = { examples, verify };
