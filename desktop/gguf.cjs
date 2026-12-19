// A file descriptor, never a renderer path, is held for both passes.
const fs = require("node:fs");
const { createHash } = require("node:crypto");
async function importGGUF({
  file,
  signal,
  fetch,
  base,
  confirm,
  progress,
  check,
  create,
  expected,
}) {
  const { O_RDONLY, O_NOFOLLOW, O_NONBLOCK } = fs.constants;
  const handle = await fs.promises.open(
    file,
    O_RDONLY | O_NOFOLLOW | O_NONBLOCK,
  );
  try {
    const { size } = await handle.stat();
    check(
      /\.gguf$/i.test(file) && size > 24 && (await handle.stat()).isFile(),
      "Choose a single GGUF file.",
    );
    const magic = Buffer.alloc(4);
    await handle.read(magic, 0, 4, 0);
    check(magic.toString() === "GGUF", "Invalid GGUF header.");
    async function* chunks(label) {
      let last = -1;
      for (let i = 0; i < size;) {
        signal.throwIfAborted();
        const chunk = Buffer.alloc(Math.min(1024 * 1024, size - i));
        const { bytesRead } = await handle.read(chunk, 0, chunk.length, i);
        check(bytesRead > 0, "The file changed during import.");
        yield chunk.subarray(0, bytesRead);
        i += bytesRead;
        const percent = Math.floor((100 * i) / size);
        if (percent > last) progress(label + " · " + percent + "%");
        last = percent;
      }
    }
    const hash = createHash("sha256");
    for await (const block of chunks("Verifying")) hash.update(block);
    const digest = hash.digest("hex");
    check(
      !expected || expected === digest,
      "SHA-256 mismatch. Nothing imported.",
    );
    const name = "personal-" + digest.slice(0, 16) + ":latest";
    await confirm(name, digest, size);
    signal.throwIfAborted();
    const blob = base + "/blobs/sha256:" + digest;
    const head = await fetch(blob, {
      method: "HEAD",
      redirect: "error",
      signal,
    });
    if (head.status === 404) {
      const response = await fetch(blob, {
        method: "POST",
        redirect: "error",
        signal,
        duplex: "half",
        body: chunks("Copying to Ollama"),
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Length": String(size),
        },
      });
      await response.body?.cancel();
      check(response.ok, "Ollama rejected the model file or its digest.");
    } else check(head.ok, "The runtime could not verify this blob.");
    signal.throwIfAborted();
    progress("Creating local model…");
    await create(name, { "model.gguf": "sha256:" + digest });
    return name;
  } finally {
    await handle.close();
  }
}
module.exports = { importGGUF };
