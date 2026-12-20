const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
// npm can install the Darwin prebuilt PTY helper without its execute bit.
if (process.platform === "darwin") {
  const helper = path.join(
    path.dirname(require.resolve("node-pty/package.json")),
    "prebuilds",
    "darwin-" + process.arch,
    "spawn-helper",
  );
  if (fs.existsSync(helper) && !(fs.statSync(helper).mode & 0o100))
    fs.chmodSync(helper, 0o755);
}
const { spawn } = require("node-pty");

const { subscriptionArgs } = require("./subscriptions.cjs");
function terminalEnv(file, storage) {
  const env = {
    HOME: os.homedir(),
    USER: os.userInfo().username,
    LANG: process.env.LANG || "en_US.UTF-8",
    TERM: "xterm-256color",
    COLORTERM: "truecolor",
    SHELL: storage.tools().shell,
    PATH: [
      path.dirname(file),
      process.env.PATH,
      "/usr/bin:/bin:/opt/homebrew/bin:/usr/local/bin",
    ]
      .filter(Boolean)
      .join(":"),
  };
  for (const key of ["TMPDIR", "LOGNAME", "LC_CTYPE", "SSH_AUTH_SOCK"])
    if (process.env[key]) env[key] = process.env[key];
  return env;
}
const providers = ["claude", "codex"];
const kinds = ["shell", "zsh", "bash", ...providers];
function assert(ok) {
  if (!ok) throw new Error("Invalid request");
}
function validId(id) {
  assert(typeof id === "string" && /^[a-z0-9_.:-]{1,128}$/i.test(id));
}
function executable(file) {
  try {
    fs.accessSync(file, fs.constants.X_OK);
    return path.isAbsolute(file) && fs.statSync(file).isFile();
  } catch {
    return false;
  }
}
function nodeBins() {
  const root = path.join(os.homedir(), ".nvm/versions/node");
  try {
    return fs
      .readdirSync(root)
      .filter((v) => /^v[0-9]+\.[0-9]+\.[0-9]+$/.test(v))
      .sort((a, b) => b.localeCompare(a, "en", { numeric: true }))
      .map((v) => path.join(root, v, "bin"));
  } catch {
    return [];
  }
}
function tools(overrides) {
  const dirs = [
    ...new Set(
      [
        ...(process.env.PATH || "").split(":"),
        path.join(os.homedir(), ".local/bin"),
        "/opt/homebrew/bin",
        "/usr/local/bin",
        "/usr/bin",
        "/bin",
        ...nodeBins(),
      ].filter((p) => p.startsWith("/")),
    ),
  ];
  const shell = os.userInfo().shell;
  return {
    shell: ["/bin/zsh", "/bin/bash", "/bin/sh"].includes(shell)
      ? shell
      : "/bin/zsh",
    zsh: "/bin/zsh",
    bash: "/bin/bash",
    ...Object.fromEntries(
      providers.map((kind) => [
        kind,
        overrides[kind]
          ? executable(overrides[kind])
            ? overrides[kind]
            : null
          : dirs.map((dir) => path.join(dir, kind)).find(executable) || null,
      ]),
    ),
  };
}
function store(dir) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  function read(name) {
    try {
      return fs.readFileSync(path.join(dir, name), "utf8");
    } catch (err) {
      if (err.code === "ENOENT") return null;
      throw err;
    }
  }
  function write(name, data) {
    assert(typeof data === "string" && data.length <= 64 * 1024 * 1024);
    JSON.parse(data);
    const tmp = path.join(dir, randomUUID());
    fs.writeFileSync(tmp, data, { mode: 0o600, flag: "wx", flush: true });
    fs.renameSync(tmp, path.join(dir, name));
  }
  let grants = { dirs: [], overrides: {} };
  try {
    const saved = JSON.parse(read("access.json"));
    if (
      Array.isArray(saved?.dirs) &&
      saved.dirs.every((d) => typeof d === "string") &&
      saved.overrides
    )
      grants = saved;
  } catch {}
  return {
    load: () => read("workspace.json"),
    save: (data) => write("workspace.json", data),
    folders: () => [...grants.dirs],
    tools: () => tools(grants.overrides),
    revoke() {
      const empty = { dirs: [], overrides: {} };
      write("access.json", JSON.stringify(empty));
      grants = empty;
    },
    directory(dir) {
      if (!dir || dir === os.homedir()) return os.homedir();
      assert(
        grants.dirs.includes(dir) &&
          fs.realpathSync(dir) === dir &&
          fs.statSync(dir).isDirectory(),
      );
      return dir;
    },
    grant(file, kind) {
      if (kind) {
        assert(providers.includes(kind) && executable(file));
        grants.overrides[kind] = file;
      } else {
        file = fs.realpathSync(file);
        assert(fs.statSync(file).isDirectory());
        grants.dirs = Array.from(new Set([...grants.dirs, file]));
      }
      write("access.json", JSON.stringify(grants));
      return file;
    },
  };
}
function size(cols, rows) {
  assert(
    Number.isInteger(cols) &&
      Number.isInteger(rows) &&
      cols >= 2 &&
      rows >= 1 &&
      cols <= 1000 &&
      rows <= 500,
  );
}
function sessions(storage, emit, cleanShell = false) {
  const live = new Map();
  function stop(id) {
    validId(id);
    const proc = live.get(id);
    if (!proc || proc.stopping) return;
    proc.stopping = true;
    proc.resume();
    proc.kill("SIGHUP");
    setTimeout(() => {
      if (live.get(id) === proc) proc.kill("SIGKILL");
    }, 1200).unref();
  }
  return {
    stop,
    get count() {
      return live.size;
    },
    stopProviders() {
      for (const [id, proc] of live) if (proc.externalProvider) stop(id);
    },
    stopAll() {
      for (const id of live.keys()) stop(id);
    },
    start(id, kind, dir, cols, rows) {
      validId(id);
      size(cols, rows);
      assert(!live.has(id) && live.size < 48 && kinds.includes(kind));
      const file = storage.tools()[kind];
      assert(file && executable(file));
      const cwd = storage.directory(dir);
      const env = terminalEnv(file, storage);
      const args = providers.includes(kind)
        ? subscriptionArgs(kind)
        : cleanShell
          ? file === "/bin/bash"
            ? ["--noprofile", "--norc"]
            : ["-f"]
          : ["-l"];
      if (cleanShell) env.HISTFILE = "/dev/null";
      const proc = spawn(file, args, {
        cwd,
        cols,
        rows,
        env,
        name: env.TERM,
      });
      proc.externalProvider = providers.includes(kind);
      live.set(id, proc);
      proc.pending = 0;
      proc.onData((data) => {
        if (proc.stopping) return;
        proc.pending += data.length;
        if (proc.pending > 256 * 1024) proc.pause();
        emit({ id, data });
      });
      proc.onExit(({ exitCode, signal }) => {
        live.delete(id);
        emit({ id, exitCode: signal ? 128 + signal : exitCode });
      });
    },
    ack(id, count) {
      const proc = live.get(id);
      if (!proc || !Number.isSafeInteger(count) || count <= 0) return;
      proc.pending = Math.max(0, proc.pending - count);
      if (proc.pending < 65536) proc.resume();
    },
    resize(id, cols, rows) {
      size(cols, rows);
      live.get(id)?.resize(cols, rows);
    },
    input(id, data) {
      assert(typeof data === "string" && data.length <= 2 ** 20);
      live.get(id)?.write(data);
    },
  };
}
module.exports = { sessions, store, providers, terminalEnv };
