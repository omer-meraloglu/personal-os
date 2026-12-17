const { test } = require("node:test");
const assert = require("node:assert/strict");
const { sessions, store } = require("../desktop/runtime.cjs");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const dir = fs.realpathSync(
  fs.mkdtempSync(path.join(os.tmpdir(), "personal-os-test-")),
);
const storage = store(dir);
test("grants and atomic workspace state survive restart", () => {
  assert.throws(() => storage.directory(dir));
  const canonical = storage.grant(dir);
  storage.save('{"v":1}');
  assert.throws(() => storage.save("{"));
  const next = store(dir);
  assert.equal(next.directory(canonical), canonical);
  next.revoke();
  assert.throws(() => store(dir).directory(canonical));
  assert.equal(next.load(), '{"v":1}');
  assert.equal(
    fs.statSync(path.join(dir, "workspace.json")).mode & 0o777,
    0o600,
  );
});
test(
  "real concurrent shells, resize, input, exit and stop",
  { timeout: 5000 },
  async () => {
    let data = "",
      resolve;
    const done = new Promise((r) => (resolve = r));
    const exits = {};
    const p = sessions(
      storage,
      (event) => {
        if (event.data) {
          data += event.data;
          p.ack(event.id, event.data.length);
        } else {
          exits[event.id] = event.exitCode;
          if (Object.keys(exits).length === 2) resolve();
        }
      },
      true,
    );
    storage.grant(dir);
    assert.throws(() => p.start("bad", "python", "", 10, 10));
    assert.throws(() => p.start("bad", "zsh", "/etc", 10, 10));
    try {
      p.start("a", "zsh", dir, 90, 20);
      p.start("b", "bash", dir, 80, 40);
      assert.throws(() => p.start("a", "bash", dir, 80, 40));
      assert.throws(() => p.resize("a", 99999, 1));
      p.resize("a", 96, 30);
      p.input("a", "stty size; exit 17\r");
      setTimeout(() => p.stop("b"), 350);
      await done;
      assert.match(data, /30 96/);
      assert.equal(exits.a, 17);
      assert.equal(p.count, 0);
    } finally {
      p.stopAll();
    }
  },
);
