const test = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { randomUUID } = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const { library } = require("../desktop/library.cjs");
const { extract } = require("../desktop/documents.cjs");
const { execFileSync } = require("node:child_process");
const protect = {
  isEncryptionAvailable: () => true,
  encryptString: (s) => Buffer.from(s),
  decryptString: (b) => b.toString(),
};
function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pos-test-"));
  t.after(() => fs.rmSync(dir, { force: true, recursive: true }));
  return dir;
}
const record = () => ({
  id: randomUUID(),
  kind: "Memory",
  title: "Sample",
  body: "A private synthetic test phrase",
  at: 1234,
});
test("library survives rollback on its first write and remains isolated", (t) => {
  const dir = temp(t),
    space = randomUUID(),
    item = record();
  const lib = library(dir, protect);
  assert.throws(() => lib.libraryWrite(space, [item], ["bad-id"]));
  lib.libraryWrite(space, [item]);
  assert.deepEqual(lib.libraryRead(randomUUID()), []);
  lib.close();
  assert(
    !fs.readFileSync(path.join(dir, "library.sqlite")).includes(item.body),
  );
  const next = library(dir, protect);
  assert.deepEqual(next.libraryRead(space), [item]);
  next.libraryWrite(space, [], [item.id]);
  assert.deepEqual(next.libraryRead(space), []);
  next.close();
});
test("locked keychain and aggregate quota fail closed", (t) => {
  const lib = library(temp(t), { isEncryptionAvailable: () => false }),
    space = randomUUID();
  assert.throws(() => lib.libraryWrite(space, [record()]), /keychain/);
  assert.throws(
    () =>
      lib.libraryWrite(
        space,
        Array.from({ length: 10 }, () => ({
          ...record(),
          body: "x".repeat(1400000),
        })),
      ),
    /library full/,
  );
  lib.close();
});
test("future schema is preserved", (t) => {
  const dir = temp(t),
    db = new DatabaseSync(path.join(dir, "library.sqlite"));
  db.exec("PRAGMA user_version=2");
  db.close();
  assert.throws(() => library(dir, protect), /Newer/);
});
test("500 encrypted records round trip", (t) => {
  const lib = library(temp(t), protect),
    space = randomUUID();
  const batch = Array.from({ length: 500 }, () => ({
    ...record(),
    body: "x".repeat(1024),
  }));
  const start = performance.now();
  lib.libraryWrite(space, batch);
  const write = performance.now();
  const rows = lib.libraryRead(space);
  const end = performance.now();
  assert.deepEqual(
    rows.sort((a, b) => a.id.localeCompare(b.id)),
    batch.sort((a, b) => a.id.localeCompare(b.id)),
  );
  t.diagnostic(
    "500×1 KiB body write " +
      (write - start).toFixed(2) +
      " ms / read " +
      (end - write).toFixed(2) +
      " ms (test wrapping key)",
  );
  lib.close();
});
test("bounded document extraction rejects symlinks and binary", async (t) => {
  const dir = temp(t),
    p = path.join(dir, "sample.txt"),
    link = path.join(dir, "link.txt");
  fs.writeFileSync(p, "İstanbul");
  assert.equal(await extract(p), "İstanbul");
  fs.symlinkSync(p, link);
  await assert.rejects(extract(link));
  fs.writeFileSync(p, "secret\0data");
  await assert.rejects(extract(p));
});
test(
  "DOCX imports only the main XML and rejects doctypes",
  { skip: process.platform !== "darwin" },
  async (t) => {
    const dir = temp(t);
    if (!process.env.CLANG_MODULE_CACHE_PATH) {
      process.env.CLANG_MODULE_CACHE_PATH = path.join(dir, "cache");
      t.after(() => {
        delete process.env.CLANG_MODULE_CACHE_PATH;
      });
    }
    fs.mkdirSync(path.join(dir, "word"));
    const p = path.join(dir, "sample.docx");
    function zip(content) {
      fs.writeFileSync(path.join(dir, "word/document.xml"), content);
      execFileSync("/usr/bin/zip", ["-q", p, "word/document.xml"], {
        cwd: dir,
      });
    }
    const xml =
      '<w:document xmlns:w="urn:word"><w:p><w:t>Hello</w:t></w:p></w:document>';
    zip(xml);
    assert.equal((await extract(p)).trim(), "Hello");
    zip("<!DOCTYPE doc>" + xml);
    await assert.rejects(extract(p));
  },
);
