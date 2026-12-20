const { test } = require("node:test");
const assert = require("node:assert/strict");
const { mkdtempSync, readFileSync, rmSync } = require("node:fs");
const path = require("node:path");
const { tmpdir } = require("node:os");
const { createInference } = require("../desktop/inference.cjs");
const config = {
  mode: "local",
  provider: "Ollama",
  model: "tiny:q4",
  context: 4096,
};
const remote = {
  ...config,
  mode: "hybrid",
  provider: "OpenAI",
  model: "example",
};
function setup(
  t,
  reply = () => {
    throw Error("unexpected network");
  },
) {
  const profile = mkdtempSync(path.join(tmpdir(), "intelligence-test-"));
  t.after(() => rmSync(profile, { recursive: true, force: true }));
  const prompts = [],
    requests = [],
    events = [],
    modes = [];
  const setup = {
    profile,
    win: {
      isDestroyed: () => false,
      webContents: { send: (...v) => events.push(v) },
    },
    onModeChange: (m) => modes.push(m),
    electron: {
      dialog: {
        showMessageBox: async (_, q) => {
          prompts.push(q);
          return { response: prompts.length === 1 ? 1 : 0 };
        },
      },
      safeStorage: {
        isEncryptionAvailable: () => true,
        getSelectedStorageBackend: () => "secret_service",
        encryptString: (k) => Buffer.from(k),
        decryptString: (b) => b.toString(),
      },
    },
    fetch: async (url, args) => {
      requests.push({ url, ...args });
      assert.equal(args.redirect, "error");
      if (url.endsWith("/tags"))
        return Response.json({
          models: [
            { name: "tiny:q4", size: 1024 },
            { name: "remote", remote_host: "foo" },
            { name: "model-cloud" },
          ],
        });
      if (url.endsWith("/ps")) return Response.json({ models: [] });
      return reply(url, args);
    },
  };
  return {
    api: createInference(setup).bridge,
    setup,
    requests,
    prompts,
    modes,
    events,
  };
}
test("local discovery filters cloud tags, streams only content and persists settings", async (t) => {
  const { api, setup, events, requests } = setupForStream(t);
  assert.equal(api.aiStatus().mode, "local");
  assert.deepEqual(
    (await api.aiList("Ollama")).map((m) => m.name),
    ["tiny:q4"],
  );
  await api.aiConfigure(config);
  assert.equal(createInference(setup).bridge.aiStatus().model, "tiny:q4");
  assert.equal(await api.aiGenerate("test", "Hi"), "Merhaba");
  assert.deepEqual(events, [
    ["aiDelta", "test", "Mer"],
    ["aiDelta", "test", "haba"],
  ]);
  assert(
    requests.every((x) => x.url.startsWith("http://127.0.0.1:11434/api/")),
  );
  assert.equal(JSON.parse(requests.at(-1).body).options.num_ctx, 4096);
  await assert.rejects(api.aiGenerate("bad.id", "input"), /Invalid/);
  await assert.rejects(
    api.aiConfigure({ ...remote, mode: "local" }),
    /Invalid/,
  );
  await assert.rejects(
    api.aiConfigure({ ...remote, provider: "https://arbitrary" }),
    /Invalid/,
  );
});
function setupForStream(t) {
  return setup(
    t,
    () =>
      new Response(
        '{"message":{"thinking":"secret","content":"Mer"}}\n{"message":{"content":"haba"},"done":true}',
      ),
  );
}
test("external inference requires credentials and explicit approval per send", async (t) => {
  const { api, requests, prompts, modes } = setup(t);
  await api.aiConfigure(remote);
  await assert.rejects(api.aiGenerate("a", "input"), /key/);
  api.aiCredential("OpenAI", "test-key");
  await assert.rejects(
    api.aiGenerate("strict", "private text", true),
    /blocked/,
  );
  await assert.rejects(api.aiGenerate("b", "private prompt"), /Cancelled/);
  assert(prompts[1].detail.includes("private prompt"));
  assert.equal(requests.length, 0);
  assert.deepEqual(modes, ["hybrid"]);
  assert.equal(api.aiStatus().history.length, 0);
});
test("provider routing only sends approved requests to fixed hosts without persisting prompt or exposed key", async (t) => {
  for (const provider of [
    "OpenAI",
    "Anthropic",
    "Gemini",
    "DeepSeek",
    "Mistral",
    "OpenRouter",
  ]) {
    const f = setup(t, () =>
      Response.json(
        provider === "Anthropic"
          ? { content: [{ type: "text", text: "ok" }] }
          : { choices: [{ message: { content: "ok" } }] },
      ),
    );
    f.setup.electron.dialog.showMessageBox = async () => ({ response: 1 });
    await f.api.aiConfigure({ ...remote, provider });
    f.api.aiCredential(provider, "test-key");
    assert.equal(await f.api.aiGenerate("run", "private string"), "ok");
    assert.equal(f.requests.length, 1);
    const sent = f.requests[0];
    assert(sent.url.startsWith(f.api.aiStatus().endpoints[provider] + "/"));
    assert.equal(
      provider === "Anthropic"
        ? sent.headers["x-api-key"]
        : sent.headers.Authorization,
      provider === "Anthropic" ? "test-key" : "Bearer test-key",
    );
    assert.equal(f.api.aiStatus().history.length, 1);
    const disk = readFileSync(
      path.join(f.setup.profile, "intelligence-v1.json"),
      "utf8",
    );
    assert(
      !/private string|test-key/.test(disk + JSON.stringify(f.api.aiStatus())),
    );
  }
});
test("cancel aborts the underlying request and frees a single concurrency slot", async (t) => {
  let resolve;
  const ready = new Promise((r) => (resolve = r));
  const { api } = setup(
    t,
    (_, opts) =>
      new Promise((_, reject) => {
        opts.signal.addEventListener("abort", () => reject(Error()));
        resolve();
      }),
  );
  await api.aiConfigure(config);
  const task = api.aiGenerate("one", "question");
  await ready;
  await assert.rejects(api.aiGenerate("two", "x"), /running/);
  api.aiCancel("one");
  await assert.rejects(task, /Cancelled/);
  await api.aiList("Ollama");
});
test("embedding stays opt-in and loopback only", async (t) => {
  const { api, requests } = setup(t, () =>
    Response.json({ embeddings: [[0.2, 0.8]] }),
  );
  await assert.rejects(api.aiEmbed("text"), /embedding/);
  await api.aiConfigure({ ...remote, embedding: config.model });
  assert.deepEqual(await api.aiEmbed("text"), [0.2, 0.8]);
  assert.equal(requests.at(-1).url, "http://127.0.0.1:11434/api/embed");
});
test("pull requires authorization, rejects unsafe model names and fails closed on interruption", async (t) => {
  const { api, requests } = setup(
    t,
    () => new Response('{"status":"downloading","completed":2,"total":4}\n'),
  );
  await assert.rejects(
    api.aiManage("one", "pull", "foreign.example/foo"),
    /library/,
  );
  await assert.rejects(api.aiManage("two", "pull", "tiny:q4"), /interrupted/);
  await assert.rejects(api.aiManage("three", "pull", "tiny:q4"), /Cancelled/);
  assert.equal(requests.length, 1);
});

test("local compatible endpoints require a discovered model ID and never receive cloud credentials", async (t) => {
  for (const provider of ["LM Studio", "llama.cpp", "MLX"]) {
    const f = setup(t, (url) =>
      url.endsWith("/models")
        ? Response.json({ data: [{ id: "small" }] })
        : Response.json({ choices: [{ message: { content: "answer" } }] }),
    );
    await f.api.aiConfigure({ ...config, provider, model: "unknown" });
    await assert.rejects(f.api.aiGenerate("one", "example"), /installed/);
    await f.api.aiConfigure({ ...config, provider, model: "small" });
    assert.equal(await f.api.aiGenerate("two", "example"), "answer");
    assert(
      f.requests.every(
        (q) =>
          q.url.startsWith("http://127.0.0.1:") && !q.headers.Authorization,
      ),
    );
  }
});

test("removal requires approval and clears both stale model selections", async (t) => {
  const f = setup(t, () => new Response(""));
  await f.api.aiConfigure({ ...config, embedding: config.model });
  await f.api.aiManage("one", "delete", config.model);
  assert.equal(f.requests.at(-1).method, "DELETE");
  assert.equal(f.api.aiStatus().embedding, "");
  assert.equal(f.api.aiStatus().model, "");
  await assert.rejects(
    f.api.aiManage("two", "delete", config.model),
    /Cancelled/,
  );
  assert.equal(f.requests.filter((q) => q.method === "DELETE").length, 1);
});
test("GGUF verifies before transfer and creates only a local content-addressed model", async (t) => {
  const data = Buffer.from("GGUF" + "synthetic example".repeat(3));
  const digest = require("node:crypto")
    .createHash("sha256")
    .update(data)
    .digest("hex");
  const f = setup(t, async (url, options) => {
    if (url.endsWith("/create")) {
      assert.equal(
        JSON.parse(options.body).files["model.gguf"],
        "sha256:" + digest,
      );
      return Response.json({ status: "success" });
    }
    assert.equal(url, "http://127.0.0.1:11434/api/blobs/sha256:" + digest);
    if (options.method === "HEAD") return new Response(null, { status: 404 });
    const chunks = [];
    for await (const block of options.body) chunks.push(block);
    assert.deepEqual(Buffer.concat(chunks), data);
    return new Response(null, { status: 201 });
  });
  const file = path.join(f.setup.profile, "synthetic.gguf");
  require("node:fs").writeFileSync(file, data);
  f.setup.electron.dialog.showOpenDialog = async () => ({ filePaths: [file] });
  await assert.rejects(f.api.aiImport("bad", "0".repeat(64)), /mismatch/);
  assert.equal(f.requests.length, 0);
  assert.equal(
    await f.api.aiImport("ok", digest),
    "personal-" + digest.slice(0, 16) + ":latest",
  );
  assert.equal(f.prompts.length, 1);
});

test("custom requests require a trusted URL, exact key binding and approval of every page", async (t) => {
  const f = setup(t, () =>
    Response.json({ choices: [{ message: { content: "yes" } }] }),
  );
  const base = "https://gateway.example.com/v1";
  const cfg = { ...remote, provider: "Custom", custom: base };
  for (const custom of [
    "http://gateway.example.com",
    "https://127.0.0.1",
    "https://a.internal",
    "https://name@gateway.example.com",
    base + "?key=x",
    "https://example.com:8080",
    "https://bad-.com",
  ])
    await assert.rejects(f.api.aiConfigure({ ...cfg, custom }), /HTTPS/);
  await assert.rejects(f.api.aiConfigure({ ...cfg, mode: "local" }));
  await f.api.aiConfigure({ ...cfg, custom: base + "/" });
  assert.throws(
    () => f.api.aiCredential("Custom", "test-key", base + "2"),
    /destination/,
  );
  f.api.aiCredential("Custom", "test-key", base);
  await assert.rejects(f.api.aiGenerate("denied", "private"));
  assert.equal(f.requests.length, 0);
  f.setup.electron.dialog.showMessageBox = async (_, q) => {
    f.prompts.push(q);
    return { response: 1 };
  };
  const api = createInference(f.setup).bridge;
  assert.equal(await api.aiGenerate("approved", "x".repeat(721)), "yes");
  assert.equal(f.prompts.length, 4);
  for (const p of f.prompts.slice(-2))
    assert.ok(p.detail.includes(base + "/chat/completions"));
  assert.equal(f.requests[0].url, base + "/chat/completions");
  assert.equal(f.requests[0].headers.Authorization, "Bearer test-key");
  assert.equal(api.aiStatus().history[0].provider, base);
  await api.aiConfigure({ ...cfg, custom: base + "2" });
  assert.deepEqual(api.aiStatus().credentials, []);
  await assert.rejects(api.aiGenerate("blocked", "private"), /key/);
  assert.equal(f.requests.length, 1);
});
test("recommendation inspects installed models without loading or applying them", async (t) => {
  const f = setup(t, (url) => {
    assert.ok(url.endsWith("/show"));
    return Response.json({
      capabilities: ["completion", "tools"],
      model_info: {
        "general.architecture": "llama",
        "llama.context_length": 8192,
      },
    });
  });
  await assert.rejects(
    f.api.aiRecommend("invalid", 4096, "fast"),
    /preferences/,
  );
  assert.equal(f.requests.length, 0);
  const { choice } = await f.api.aiRecommend("pick", 4096, "balanced");
  assert.equal(choice.name, "tiny:q4");
  assert.equal(choice.capabilities.tools, "reported");
  assert.equal(choice.capabilities.vision, "unknown");
  assert.equal(f.api.aiStatus().model, "");
  assert.equal(
    (await f.api.aiRecommend("long", 16384, "complex")).choice,
    null,
  );
});
test("routing rejects unsupported, unreported and oversized models", () => {
  const { recommend } = require("../desktop/routing.cjs");
  const unit = 1024 ** 3;
  const small = {
    name: "small",
    size: unit,
    loaded: true,
    capabilities: { local: true, text: "reported", context: 4096 },
  };
  const large = { ...small, name: "large", size: 4 * unit, loaded: false };
  const invalid = [
    { ...large, size: 8 * unit },
    ...[{ local: false }, { context: null }, { text: "unknown" }].map(
      (attrs) => ({
        ...small,
        capabilities: { ...small.capabilities, ...attrs },
      }),
    ),
  ];
  assert.equal(recommend(invalid, 4096, "complex", 16 * unit), null);
  assert.equal(
    recommend([large, small], 4096, "responsive", 16 * unit).name,
    "small",
  );
  assert.equal(
    recommend([large, small], 4096, "complex", 16 * unit).name,
    "large",
  );
});
test("measurement reports only valid local decode timing", async (t) => {
  let duration = 2e9;
  const f = setup(t, (url, args) => {
    assert.ok(url.endsWith("/generate"));
    assert.equal(JSON.parse(args.body).options.num_predict, 40);
    return Response.json({
      response: "colors",
      done: true,
      eval_count: 30,
      eval_duration: duration,
    });
  });
  const measure = () => f.api.aiManage("probe", "measure", "tiny:q4");
  assert.match(await measure(), /15\.0 tokens\/s/);
  duration = "2";
  assert.match(await measure(), /decode rate unknown/);
});
