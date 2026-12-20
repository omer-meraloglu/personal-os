const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { agents } = require("../desktop/provider.cjs");
const options = {
  mode: () => "subscriptions",
  agentPrompt: async () => true,
  getFile: () => "/trusted/codex",
  confirm: async () => true,
};
test("No work without explicit approval. Run IDs, size and quotas enforced.", async () => {
  const id = randomUUID();
  const denied = agents({ ...options, confirm: async () => false });
  assert.equal(await denied.agentBegin(id, "codex", 1, "goal"), false);
  await assert.rejects(denied.agentGenerate(id, "task"));
  const api = agents({ ...options, runCli: async () => "ok" });
  await assert.rejects(api.agentBegin("x", "codex", 1, "goal"));
  await assert.rejects(api.agentBegin(id, "codex", 11, "goal"));
  assert.equal(await api.agentBegin(id, "codex", 1, "goal"), true);
  await assert.rejects(api.agentBegin(id, "codex", 1, "goal"));
  await assert.rejects(api.agentGenerate(id, "a".repeat(60001)));
  assert.equal(await api.agentGenerate(id, "task"), "ok");
  await assert.rejects(api.agentGenerate(id, "task"));
  api.agentEnd(id);
});
test("CLI receives text over stdin in disposable cwd, ignores stderr and never evaluates generated answers", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "personal-os-cli-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "fake-cli");
  fs.writeFileSync(
    file,
    `#!/bin/sh
if [ "$1" = login ]; then echo "Logged in using ChatGPT" >&2; exit; fi
echo "discard this diagnostic" >&2
pwd
echo "$@"
cat
`,
    { mode: 0o700 },
  );
  const api = agents({ ...options, getFile: () => file });
  const id = randomUUID();
  await api.agentBegin(id, "codex", 1, "hello");
  const payload = '--version; $(echo injected) "hello"';
  const result = await api.agentGenerate(id, payload);
  assert.ok(result.endsWith(payload));
  assert.match(result, /--sandbox read-only/);
  assert.match(result, /--ignore-user-config/);
  assert.match(result, /--disable shell_tool/);
  assert.doesNotMatch(result, /diagnostic/);
  const cwd = result.split("\n")[0];
  assert.match(cwd, /personal-os-agent-/);
  assert.ok(!fs.existsSync(cwd));
  api.agentEnd(id);
});
test("Parallel workers are bounded; emergency stop cancels all outstanding calls", async () => {
  const id = randomUUID();
  const api = agents({
    ...options,
    runCli: (_file, _prompt, signal) =>
      new Promise((_, reject) =>
        signal.addEventListener("abort", () => reject(signal.reason)),
      ),
  });
  await api.agentBegin(id, "codex", 5, "goal");
  const jobs = [1, 2, 3].map(() =>
    assert.rejects(api.agentGenerate(id, "a"), /run stopped/),
  );
  await assert.rejects(api.agentGenerate(id, "b"));
  api.stopAll();
  await Promise.all(jobs);
  await assert.rejects(api.agentGenerate(id, "c"));
});
test("Ollama offers local models only. Summary consumes answers, never reasoning or tools.", async () => {
  const id = randomUUID();
  const api = agents({
    ...options,
    request: async (endpoint, input) => {
      if (endpoint === "tags")
        return {
          models: [
            { name: "test:latest", size: 56 },
            { name: "remote:cloud", size: 42 },
            { name: "remote", remote_host: "example.com", size: 11 },
          ],
        };
      assert.equal(endpoint, "chat");
      assert.equal(input.stream, false);
      assert.equal(input.tools, undefined);
      return {
        done: true,
        message: {
          content: "result " + input.messages[1].content,
          thinking: "hidden",
        },
      };
    },
  });
  assert.deepEqual(await api.agentModels(), ["test:latest"]);
  await assert.rejects(api.agentBegin(id, "ollama", 2, "goal", "remote"));
  assert.equal(
    await api.agentBegin(id, "ollama", 3, "goal", "test:latest"),
    true,
  );
  const workers = await Promise.all(
    ["one", "two"].map((p) => api.agentGenerate(id, p)),
  );
  assert.equal(
    await api.agentGenerate(id, workers.join(" | ")),
    "result result one | result two",
  );
  api.agentEnd(id);
});
test("Unapproved executable changes and oversized output are rejected", async () => {
  let file = "original";
  const api = agents({
    ...options,
    getFile: () => file,
    runCli: async () => "z".repeat(12001),
  });
  const id = randomUUID();
  await api.agentBegin(id, "codex", 1, "hello");
  file = "changed";
  await assert.rejects(api.agentGenerate(id, "job"), /selection changed/);
  file = "original";
  await assert.rejects(api.agentGenerate(id, "job"), /12,000/);
  api.agentEnd(id);
});
test("Claude and Codex require consent and continued external authority", async () => {
  for (const provider of ["claude", "codex"]) {
    let mode = "local",
      consent = false;
    const id = randomUUID(),
      api = agents({
        ...options,
        mode: () => mode,
        agentPrompt: async ({ prompt }) => {
          assert.match(prompt, /assignment/);
          mode = "local";
          return consent;
        },
        runCli: () => assert.fail("Unexpected CLI call"),
      });
    await assert.rejects(api.agentBegin(id, provider, 2, "task"), /Local/);
    mode = "subscriptions";
    await api.agentBegin(id, provider, 2, "task");
    await assert.rejects(api.agentGenerate(id, "assignment"), /declined/);
    mode = "subscriptions";
    consent = true;
    await assert.rejects(api.agentGenerate(id, "assignment"), /Local/);
    api.stopAll();
  }
});
test("Claude fixture runs without project tools and shares exact prompt only after consent", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "personal-os-agent-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "fixture");
  fs.writeFileSync(
    file,
    `#!/bin/sh
if [ "$1" = auth ]; then echo '{"loggedIn":true,"authMethod":"claude.ai","apiProvider":"firstParty"}'; exit; fi
echo "$@"
cat
`,
    { mode: 0o700 },
  );
  let preview;
  const api = agents({
    ...options,
    getFile: (p) => (p === "claude" ? file : null),
    agentPrompt: async ({ prompt }) => {
      preview = prompt;
      return true;
    },
  });
  const id = randomUUID();
  await api.agentBegin(id, "claude", 1, "task");
  const output = await api.agentGenerate(id, "work");
  assert.match(output, /--restricted/);
  assert.match(output, /--tools  --no-session-persistence/);
  assert.match(output, /--strict-mcp-config/);
  assert.ok(output.endsWith(preview));
  api.agentEnd(id);
});
test("sign-in checks reject API keys, alternate backends and ambiguous login output", () => {
  const {
    signedIn,
    subscriptionArgs,
  } = require("../desktop/subscriptions.cjs");
  assert(signedIn("codex", "", "Logged in using ChatGPT\n"));
  assert(!signedIn("codex", "", "Logged in using an API key"));
  assert(!signedIn("codex", "Logged in using ChatGPT", "other account"));
  for (const data of [
    { loggedIn: false },
    { authMethod: "apiKey" },
    { apiProvider: "bedrock" },
    { apiKeySource: "ANTHROPIC_API_KEY" },
  ]) {
    assert(
      !signedIn(
        "claude",
        JSON.stringify({ authMethod: "claude.ai", loggedIn: true, ...data }),
        "",
      ),
    );
  }
  assert(!signedIn("claude", "invalid", ""));
  assert(subscriptionArgs("codex").includes('forced_login_method="chatgpt"'));
  assert(
    subscriptionArgs("claude").includes('{"forceLoginMethod":"claudeai"}'),
  );
});
