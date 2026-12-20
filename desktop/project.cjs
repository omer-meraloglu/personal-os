// Review a single small text file. No git invocation, project writes, shell
// commands, directory enumeration, model access or renderer-supplied paths.
const fs = require("node:fs/promises"),
  path = require("node:path");
const { O_RDONLY, O_NOFOLLOW, O_NONBLOCK } = require("node:fs").constants;
const { randomUUID } = require("node:crypto");
const types = [
  "js",
  "jsx",
  "ts",
  "tsx",
  "mjs",
  "cjs",
  "py",
  "css",
  "html",
  "swift",
  "rs",
  "go",
  "java",
  "md",
  "c",
  "cpp",
  "h",
];
const requireThat = (ok, message) => {
  if (!ok) throw Error(message);
};
const conflict =
  "The source changed or access expired. Choose it again before reviewing.";
const bad =
  "Expected one unified diff with matching paths, line numbers, counts and source context.";
function clean(text) {
  requireThat(
    !/[\x00-\x08\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069\ufeff]/u.test(text),
    "Use UTF-8 text with LF line endings and no hidden controls.",
  );
  requireThat(
    !/(?:-----BEGIN [^\n]*PRIVATE KEY|\b(?:sk-[a-zA-Z0-9_-]{16,}|gh[pousr]_[\w]{20,}|AKIA[A-Z0-9]{16})|(?:password|passwd|private[_-]?key|token|api[_-]?key|secret|authorization)\s*[:=]\s*["'`]?[^\s]{5,})/i.test(
      text,
    ),
    "Possible credential. Choose a file without sensitive material.",
  );
}
async function read(root, file) {
  requireThat(
    (await fs.realpath(file)) === file && (await fs.realpath(root)) === root,
    conflict,
  );
  const relative = path.relative(root, file);
  requireThat(
    relative.length <= 180 &&
      relative
        .split(path.sep)
        .every(
          (part) =>
            /^[A-Za-z0-9_][\w.-]*$/.test(part) &&
            !/(?:secret|credential|password|private|token|node_modules|keychain|config|auth|passwd)/i.test(
              part,
            ),
        ) &&
      types.includes(path.extname(file).slice(1)),
    "Select a supported, non-sensitive source file inside the chosen project. Use simple paths without spaces or hidden folders.",
  );
  const fh = await fs.open(file, O_RDONLY | O_NOFOLLOW | O_NONBLOCK);
  try {
    const stat = await fh.stat();
    requireThat(
      stat.isFile() && stat.nlink === 1 && stat.size > 0 && stat.size <= 6000,
      "Use one regular source file up to 6,000 bytes.",
    );
    const bytes = Buffer.alloc(stat.size);
    const { bytesRead } = await fh.read(bytes, 0, stat.size, 0);
    const latest = await fs.lstat(file);
    requireThat(
      bytesRead === stat.size &&
        stat.ino === latest.ino &&
        stat.dev === latest.dev &&
        stat.size === latest.size &&
        stat.mtimeMs === latest.mtimeMs &&
        (await fs.realpath(file)) === file,
      conflict,
    );
    const text = new TextDecoder("utf-8", {
      fatal: true,
      ignoreBOM: true,
    }).decode(bytes);
    clean(text);
    requireThat(
      text.endsWith("\n"),
      "Choose a source file ending with a newline.",
    );
    return { relative, text, ino: stat.ino, dev: stat.dev };
  } finally {
    await fh.close();
  }
}
// Parse only a restricted dialect of unified diffs. Compute the full preview
// ourselves and never pipe the proposed text into a command interpreter.
function validate(relative, text, proposal) {
  requireThat(typeof proposal === "string" && proposal.length <= 32000, bad);
  const patch = proposal
    .replace(/\r\n/g, "\n")
    .replace(/\n$/, "")
    .replace(/^```(?:diff|patch)?\n([\s\S]*)\n```$/, "$1");
  clean(patch);
  const lines = patch.split("\n");
  const original = text.slice(0, -1).split("\n");
  let i = 0,
    at = 0,
    added = 0,
    removed = 0;
  const result = [];
  if (lines[0] === "diff --git a/" + relative + " b/" + relative) i++;
  requireThat(
    lines[i++] === "--- a/" + relative && lines[i++] === "+++ b/" + relative,
    bad,
  );
  while (i < lines.length) {
    const m =
      /^@@ -(\d{1,5})(?:,(\d{1,5}))? \+(\d{1,5})(?:,(\d{1,5}))? @@(?: .*)?$/.exec(
        lines[i++],
      );
    requireThat(m, bad);
    const count = Number(m[2] ?? 1),
      next = Number(m[4] ?? 1);
    const start = Number(m[1]) - Number(count > 0),
      target = Number(m[3]) - Number(next > 0);
    requireThat(
      start >= at &&
        start <= original.length &&
        target === result.length + start - at,
      bad,
    );
    result.push(...original.slice(at, start));
    at = start;
    let changed = false;
    while (i < lines.length && !lines[i].startsWith("@@ ")) {
      const line = lines[i++],
        value = line.slice(1),
        op = line[0];
      requireThat(op === " " || op === "+" || op === "-", bad);
      if (op !== "+") requireThat(original[at++] === value, bad);
      if (op !== "-") result.push(value);
      if (op !== " ") {
        changed = true;
        if (op === "+") added++;
        else removed++;
      }
    }
    requireThat(
      changed && at === start + count && result.length === target + next,
      bad,
    );
  }
  result.push(...original.slice(at));
  const after = result.join("\n") + "\n";
  requireThat((added || removed) && after !== text && after.trim(), bad);
  return { patch: patch + "\n", after, added, removed };
}
function createProject({ win, dialog }) {
  let current,
    selection = 0;
  const clear = () => {
    selection++;
    current = undefined;
  };
  async function verify(session) {
    requireThat(
      current === session && session && Date.now() < session.until,
      conflict,
    );
    const now = await read(session.root, session.file);
    requireThat(
      current === session &&
        Date.now() < session.until &&
        now.text === session.text &&
        now.ino === session.ino &&
        now.dev === session.dev,
      conflict,
    );
  }
  const bridge = {
    async projectPick() {
      clear();
      const generation = selection;
      const {
        filePaths: [dir],
      } = await dialog.showOpenDialog(win, {
        title: "Choose a trusted project for source review",
        properties: ["openDirectory"],
      });
      if (!dir || generation !== selection) return null;
      const root = await fs.realpath(dir);
      const {
        filePaths: [file],
      } = await dialog.showOpenDialog(win, {
        title: "Choose one non-sensitive source file",
        defaultPath: root,
        filters: [{ name: "Source", extensions: types }],
        properties: ["openFile"],
      });
      if (!file || generation !== selection) return null;
      const row = await read(root, file),
        id = randomUUID();
      requireThat(selection === generation, conflict);
      current = { ...row, id, file, root, until: Date.now() + 30 * 60 * 1000 };
      return { id, relative: row.relative, text: row.text };
    },
    async projectReview(id, proposal) {
      const session = current;
      requireThat(session && session.id === id, conflict);
      session.review = undefined;
      const version = (session.version || 0) + 1;
      session.version = version;
      await verify(session);
      requireThat(session.version === version, conflict);
      const review = validate(session.relative, session.text, proposal);
      const ticket = randomUUID();
      session.review = { ticket, ...review };
      return { ...review, ticket };
    },
    async projectExport(ticket) {
      const session = current;
      requireThat(
        session?.review && ticket === session.review.ticket,
        "Review the patch first.",
      );
      const { patch } = session.review;
      await verify(session);
      const { filePath } = await dialog.showSaveDialog(win, {
        title: "Save a new patch outside the source project",
        defaultPath: path.basename(session.file) + ".patch",
        filters: [{ name: "Unified diff", extensions: ["patch"] }],
      });
      if (!filePath) return false;
      const dir = await fs.realpath(path.dirname(filePath));
      const rel = path.relative(session.root, dir);
      requireThat(
        (rel === ".." || rel.startsWith(".." + path.sep)) &&
          filePath.endsWith(".patch"),
        "Save a new .patch outside the project.",
      );
      await verify(session);
      requireThat(session.review?.ticket === ticket, conflict);
      await fs.writeFile(path.join(dir, path.basename(filePath)), patch, {
        flag: "wx",
        mode: 0o600,
      });
      return true;
    },
  };
  return { bridge, clear };
}
module.exports = { createProject, validate };
