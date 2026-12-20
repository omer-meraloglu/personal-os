const fs = require("node:fs/promises"),
  path = require("node:path"),
  run = require("node:util").promisify(require("node:child_process").execFile);
const formats = [
  "pdf",
  "docx",
  "jpg",
  "jpeg",
  "png",
  "heic",
  "txt",
  "md",
  "markdown",
  "csv",
  "json",
  "js",
  "ts",
  "tsx",
  "jsx",
  "py",
  "rs",
  "swift",
  "go",
  "css",
  "java",
  "c",
  "cpp",
  "sql",
];
async function extract(file) {
  const ext = path.extname(file).slice(1).toLowerCase();
  if (!formats.includes(ext)) throw Error();
  const { O_RDONLY, O_NOFOLLOW, O_NONBLOCK } = require("node:fs").constants;
  const fd = await fs.open(file, O_RDONLY | O_NOFOLLOW | O_NONBLOCK);
  let data;
  try {
    const stat = await fd.stat();
    if (!stat.isFile() || !stat.size || stat.size > 12 * 1024 * 1024)
      throw Error();
    data = Buffer.alloc(stat.size);
    let at = 0;
    while (at < data.length) {
      const { bytesRead } = await fd.read(data, at, data.length - at, at);
      if (!bytesRead) throw Error();
      at += bytesRead;
    }
  } finally {
    await fd.close();
  }
  let text;
  if (formats.indexOf(ext) < 6) {
    const binary = path.resolve(__dirname, "../dist/extract");
    // The ad hoc bundle keeps the Electron executable name, so isPackaged
    // can be false even when running from Contents/Resources/app.
    const dev =
      !process.resourcesPath ||
      path.resolve(__dirname, "..") !== path.join(process.resourcesPath, "app");
    const temp = await fs.mkdtemp(
      path.join(require("node:os").tmpdir(), "pos-extract-"),
    );
    try {
      let copy = path.join(temp, "copy." + ext);
      await fs.writeFile(copy, data, { mode: 0o600, flag: "wx" });
      if (ext === "docx") {
        const { stdout } = await run(
          "/usr/bin/unzip",
          ["-p", copy, "word/document.xml"],
          {
            timeout: 10000,
            maxBuffer: 4194304,
            encoding: "buffer",
            env: { LANG: "C" },
          },
        );
        copy = path.join(temp, "document.xml");
        await fs.writeFile(copy, stdout, { mode: 0o600, flag: "wx" });
      }
      const { stdout } = await run(
        dev ? "/usr/bin/swift" : binary,
        dev
          ? [path.resolve(__dirname, "../scripts/extract.swift"), copy]
          : [copy],
        { timeout: 45000, maxBuffer: 1100000 },
      );
      text = stdout;
    } finally {
      await fs.rm(temp, { recursive: true, force: true });
    }
  } else text = new TextDecoder("utf-8", { fatal: true }).decode(data);
  if (!text.trim() || text.includes("\0") || text.length > 250000)
    throw Error();
  return text;
}
async function pickDocuments(win, folder) {
  const { filePaths } = await require("electron").dialog.showOpenDialog(win, {
    title: folder
      ? "Import up to 40 supported files from this folder only"
      : "Import copies into this workspace",
    properties: folder ? ["openDirectory"] : ["openFile", "multiSelections"],
    filters: folder
      ? []
      : [{ name: "Documents and source files", extensions: formats }],
  });
  if (!filePaths.length) return [];
  const list = folder
    ? (await fs.readdir(filePaths[0], { withFileTypes: true }))
        .filter(
          (e) =>
            e.isFile() &&
            !e.name.startsWith(".") &&
            formats.includes(path.extname(e.name).slice(1).toLowerCase()),
        )
        .map((e) => path.join(filePaths[0], e.name))
    : filePaths;
  const results = [];
  for (const file of list.slice(0, 40)) {
    const name = path.basename(file);
    try {
      results.push({ name, text: await extract(file) });
    } catch {
      results.push({ name, text: "", error: "Cannot extract file" });
    }
  }
  if (list.length > 40)
    results.push({
      name: list.length - 40 + " more files",
      text: "",
      error: "40-file import limit reached",
    });
  return results;
}
module.exports = { pickDocuments, extract };
