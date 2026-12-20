const { test } = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { createProject, validate } = require("../desktop/project.cjs");
const before = "one\ntwo\nthree\n",
  patch =
    "--- a/index.js\n+++ b/index.js\n@@ -1,2 +1,3 @@\n one\n-two\n+2\n+extra\n@@ -3 +4 @@\n-three\n+3\n";
function fixture(t) {
  const dir = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), "pos-project-")),
  );
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const root = path.join(dir, "project"),
    file = path.join(root, "index.js"),
    out = path.join(dir, "result.patch");
  fs.mkdirSync(root);
  fs.writeFileSync(file, before);
  const dialog = {
    showOpenDialog: async (_, o) => ({
      filePaths: [o.properties.includes("openDirectory") ? root : file],
    }),
    showSaveDialog: async () => ({ filePath: out }),
  };
  const { bridge, clear } = createProject({ win: {}, dialog });
  return { root, file, out, dialog, clear, ...bridge };
}
test("preview checks both hunk positions, exports once to an exclusive patch and preserves source", async (t) => {
  const f = fixture(t);
  const pick = await f.projectPick();
  assert.deepEqual(Object.keys(pick).sort(), ["id", "relative", "text"]);
  const review = await f.projectReview(pick.id, patch);
  assert.equal(review.after, "one\n2\nextra\n3\n");
  assert.equal(review.added, 3);
  assert.equal(review.removed, 2);
  assert(await f.projectExport(review.ticket));
  assert.equal(fs.readFileSync(f.out, "utf8"), patch);
  await assert.rejects(f.projectExport(review.ticket), /EEXIST/);
  assert.equal(fs.readFileSync(f.file, "utf8"), before);
});
test("rejects invalid paths, hidden controls, credentials, context, hunk counts and second files", () => {
  for (const bad of [
    patch.replace("a/index", "a/../index"),
    patch.replace("b/index", "b/second"),
    patch.replace(" one", " four"),
    patch.replace("-1,2", "-1,1"),
    patch.replace("+4", "+6"),
    patch + patch,
    patch.replace("extra", "x\u202e"),
    patch.replace("extra", "password=synthetic"),
    patch.replace("extra", "\0"),
  ])
    assert.throws(() => validate("index.js", before, bad));
});
test("selection is scoped and fails closed for links, secrets, hidden and oversized files", async (t) => {
  const f = fixture(t);
  for (const source of [
    "token = 'synthetic'\n",
    "x".repeat(6000) + "\n",
    "missing newline",
  ]) {
    fs.writeFileSync(f.file, source);
    await assert.rejects(f.projectPick());
  }
  for (const name of [
    ".fixture.js",
    "secrets.js",
    "../outside.js",
    "outside.json",
    "link.js",
    "alias.js",
  ]) {
    const file = path.join(f.root, name);
    if (name === "link.js") fs.symlinkSync(f.file, file);
    else if (name === "alias.js") {
      fs.writeFileSync(f.file, before);
      fs.linkSync(f.file, file);
    } else fs.writeFileSync(file, before);
    f.dialog.showOpenDialog = async (_, o) => ({
      filePaths: [o.properties.includes("openDirectory") ? f.root : file],
    });
    await assert.rejects(f.projectPick());
  }
});
test("stale approvals are invalidated by another review or revocation", async (t) => {
  const f = fixture(t),
    { id } = await f.projectPick();
  const { ticket } = await f.projectReview(id, patch);
  await assert.rejects(f.projectReview(id, "not a diff"));
  await assert.rejects(f.projectExport(ticket));
  const updated = await f.projectReview(id, patch);
  f.clear();
  await assert.rejects(f.projectExport(updated.ticket));
  await assert.rejects(f.projectReview(id, patch));
});
test("changing source during export dialog blocks delivery", async (t) => {
  const f = fixture(t),
    { id } = await f.projectPick();
  const { ticket } = await f.projectReview(id, patch);
  f.dialog.showSaveDialog = async () => {
    fs.writeFileSync(f.file, "changed\n");
    return { filePath: f.out };
  };
  await assert.rejects(f.projectExport(ticket), /changed/);
  assert(!fs.existsSync(f.out));
  assert.equal(fs.readFileSync(f.file, "utf8"), "changed\n");
});
test("pending selection cannot regain authority after revocation", async (t) => {
  const f = fixture(t);
  let resume;
  f.dialog.showOpenDialog = () => new Promise((r) => (resume = r));
  const selection = f.projectPick();
  f.clear();
  resume({ filePaths: [f.root] });
  assert.equal(await selection, null);
});
test("rejects in-project destinations and handles cancellation", async (t) => {
  const f = fixture(t),
    { id } = await f.projectPick();
  const { ticket } = await f.projectReview(id, patch);
  f.dialog.showSaveDialog = async () => ({
    filePath: path.join(f.root, "result.patch"),
  });
  await assert.rejects(f.projectExport(ticket), /outside/);
  f.dialog.showSaveDialog = async () => ({});
  assert.equal(await f.projectExport(ticket), false);
});
