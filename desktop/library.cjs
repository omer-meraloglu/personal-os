const { DatabaseSync } = require("node:sqlite");
const {
  randomBytes,
  createCipheriv,
  createDecipheriv,
} = require("node:crypto");
const path = require("node:path");
const assert = require("node:assert/strict");
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const limit = 12 * 1024 * 1024;
function library(profile, protect) {
  const db = new DatabaseSync(path.join(profile, "library.sqlite"));
  const version = db.prepare("PRAGMA user_version").get().user_version;
  if (version > 1) {
    db.close();
    throw Error("Newer library version");
  }
  db.exec("PRAGMA secure_delete=ON; PRAGMA trusted_schema=OFF;");
  if (!version)
    db.exec(
      "BEGIN; CREATE TABLE records(space TEXT,id TEXT,payload BLOB NOT NULL,PRIMARY KEY(space,id)); CREATE TABLE secrets(id INTEGER PRIMARY KEY,wrapped BLOB NOT NULL); PRAGMA user_version=1; COMMIT",
    );
  let secret;
  function key() {
    if (secret) return secret;
    assert(protect.isEncryptionAvailable(), "Unlock your Mac keychain");
    if (process.platform === "linux")
      assert.notEqual(
        protect.getSelectedStorageBackend?.(),
        "basic_text",
        "OS keyring required",
      );
    const existing = db.prepare("SELECT wrapped FROM secrets WHERE id=1").get();
    if (existing) {
      const decoded = Buffer.from(
        protect.decryptString(Buffer.from(existing.wrapped)),
        "base64",
      );
      assert.equal(decoded.length, 32);
      secret = decoded;
    } else {
      assert(!db.prepare("SELECT 1 FROM records LIMIT 1").get());
      const next = randomBytes(32);
      db.prepare("INSERT INTO secrets VALUES (1,?)").run(
        protect.encryptString(next.toString("base64")),
      );
      secret = next;
    }
    assert.equal(secret.length, 32);
    return secret;
  }
  function read(space) {
    assert(uuid.test(space));
    return db
      .prepare("SELECT id,payload FROM records WHERE space=?")
      .all(space)
      .map(({ id, payload }) => {
        const d = createDecipheriv("aes-256-gcm", key(), payload.slice(0, 12));
        d.setAuthTag(payload.slice(12, 28));
        d.setAAD(Buffer.from(space + id));
        return JSON.parse(
          Buffer.concat([d.update(payload.slice(28)), d.final()]).toString(),
        );
      });
  }
  function write(space, rows, remove = []) {
    assert(
      uuid.test(space) &&
        Array.isArray(rows) &&
        Array.isArray(remove) &&
        rows.length <= 5000 &&
        remove.length <= 5000,
    );
    let bytes = 0;
    const entries = rows.map((row) => {
      assert(
        uuid.test(row.id) &&
          [
            "Memory",
            "Notes",
            "Tasks",
            "Calendar",
            "Knowledge",
            "Chats",
            "Workflows",
            "Receipt",
          ].includes(row.kind),
      );
      assert(
        typeof row.title === "string" &&
          row.title.length <= 250 &&
          typeof row.body === "string" &&
          Number.isSafeInteger(row.at),
      );
      assert(row.body.length <= 1500000);
      const raw = JSON.stringify(row);
      const size = Buffer.byteLength(raw);
      bytes += size + 28;
      assert(size <= 1500000 && bytes <= limit, "Workspace library full");
      return [row.id, raw];
    });
    // Persist the wrapping record outside the mutation transaction. A first-write
    // rollback must never leave only an in-memory copy of the content key.
    if (entries.length) key();
    db.exec("BEGIN IMMEDIATE");
    try {
      const del = db.prepare("DELETE FROM records WHERE space=? AND id=?");
      for (const id of remove) {
        assert(uuid.test(id));
        del.run(space, id);
      }
      const put = db.prepare("INSERT OR REPLACE INTO records VALUES (?,?,?)");
      for (const [id, raw] of entries) {
        const iv = randomBytes(12),
          cipher = createCipheriv("aes-256-gcm", key(), iv);
        cipher.setAAD(Buffer.from(space + id));
        const body = Buffer.concat([cipher.update(raw), cipher.final()]);
        put.run(space, id, Buffer.concat([iv, cipher.getAuthTag(), body]));
      }
      const { total, n } = db
        .prepare(
          "SELECT sum(length(payload)) total,count(*) n FROM records WHERE space=?",
        )
        .get(space);
      assert(total <= limit && n <= 5000, "Workspace library full");
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  return {
    libraryRead: read,
    libraryWrite: write,
    close: () => {
      secret?.fill(0);
      db.close();
    },
  };
}
module.exports = { library };
