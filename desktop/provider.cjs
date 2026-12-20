// Main process only. No arbitrary command, URL, environment or cwd is exposed.
const {
  subscriptionArgs,
  requireSubscription,
} = require("./subscriptions.cjs");
const { spawn } = require("node:child_process");
const { mkdtemp, rm } = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");

function check(condition, message = "Invalid agent request") {
  if (!condition) throw Error(message);
}
function validText(x, n) {
  return (
    typeof x === "string" && !!x.trim() && x.length <= n && !x.includes("\0")
  );
}
const policy =
  "Produce a concise text answer only (under 10000 characters). Do not use tools, read files, run commands, or take external actions.";
const cliArgs = [
  "exec",
  "--ephemeral",
  "--skip-git-repo-check",
  "--ignore-user-config",
  "--ignore-rules",
  "--sandbox",
  "read-only",
  "--color",
  "never",
  "-c",
  'approval_policy="never"',
  "-c",
  'web_search="disabled"',
  "-c",
  "project_doc_max_bytes=0",
  ...[
    "shell_tool",
    "apps",
    "hooks",
    "plugins",
    "browser_use",
    "image_generation",
    "view_image",
    "multi_agent",
  ].flatMap((name) => ["--disable", name]),
  "-",
];

const claudeArgs = [
  "-p",
  "--output-format",
  "text",
  "--tools",
  "",
  "--no-session-persistence",
  "--strict-mcp-config",
  "--mcp-config",
  '{"mcpServers":{}}',
  "--disable-slash-commands",
  "--restricted",
  "--disallowedTools",
  "mcp__*",
  "--max-turns",
  "1",
];
async function cli(file, prompt, signal, provider) {
  const cwd = await mkdtemp(path.join(os.tmpdir(), "personal-os-agent-"));
  try {
    const env = {
      HOME: os.homedir(),
      TMPDIR: os.tmpdir(),
      LANG: "en_US.UTF-8",
      PATH: [
        path.dirname(file),
        "/opt/homebrew/bin",
        "/usr/local/bin",
        "/usr/bin",
        "/bin",
      ].join(":"),
    };
    await requireSubscription(file, provider, cwd, env, signal);
    signal.throwIfAborted();
    return await new Promise((resolve, reject) => {
      const child = spawn(
        file,
        [
          ...subscriptionArgs(provider),
          ...(provider === "claude" ? claudeArgs : cliArgs),
        ],
        {
          cwd,
          detached: true,
          stdio: ["pipe", "pipe", "ignore"],
          env,
        },
      );
      let output = "",
        oversize = false;
      const stop = () => {
        if (child.pid)
          try {
            process.kill(-child.pid, "SIGKILL");
          } catch {
            /* already gone */
          }
      };
      signal.addEventListener("abort", stop, { once: true });
      child.stdout.setEncoding("utf8");
      child.stdout.on("data", (s) => {
        if (output.length + s.length > 64000) {
          oversize = true;
          stop();
        } else output += s;
      });
      child.on("error", () =>
        reject(
          Error("Unable to launch agent. Check the executable in Settings."),
        ),
      );
      child.on("close", (code) => {
        signal.removeEventListener("abort", stop);
        if (signal.aborted || oversize || code !== 0)
          reject(Error("Agent failed. Check CLI compatibility and sign-in."));
        else resolve(output.trim());
      });
      child.stdin.on("error", () => {});
      child.stdin.end(policy + "\n\n" + prompt);
    });
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}

// Explicit loopback only. Never follow redirects, auto-pull models or use a proxy.
function ollama(endpoint, body, signal) {
  return new Promise((resolve, reject) => {
    const fail = () =>
      reject(Error("Ollama unavailable. Check your local server and model."));
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: 11434,
        path: "/api/" + endpoint,
        method: body ? "POST" : "GET",
        agent: false,
        headers: { "Content-Type": "application/json" },
        signal,
      },
      (res) => {
        res.on("error", fail);
        if (res.statusCode !== 200) {
          res.destroy();
          fail();
          return;
        }
        let data = "";
        res.setEncoding("utf8");
        res.on("data", (piece) => {
          if (data.length + piece.length > 1024 * 1024) {
            res.destroy();
            fail();
          } else data += piece;
        });
        res.on("end", () => {
          try {
            resolve(JSON.parse(data));
          } catch {
            fail();
          }
        });
      },
    );
    req.on("error", fail);
    req.end(body ? JSON.stringify(body) : undefined);
  });
}

function agents({
  getFile,
  confirm,
  request = ollama,
  runCli = cli,
  mode = () => "local",
  agentPrompt = async () => false,
  timeout = 180000,
}) {
  const runs = new Map();
  async function agentModels() {
    const result = await request("tags", null, AbortSignal.timeout(5000));
    check(Array.isArray(result?.models), "Invalid Ollama model list");
    return result.models
      .filter(
        (m) =>
          validText(m?.name, 160) &&
          /^[a-z0-9][a-z0-9_.:/-]*$/i.test(m.name) &&
          !m.remote_model &&
          !m.remote_host &&
          !/cloud/i.test(m.name) &&
          m.size > 0,
      )
      .map((m) => m.name)
      .slice(0, 100);
  }
  function agentEnd(id) {
    const run = runs.get(id);
    if (!run) return;
    runs.delete(id);
    clearTimeout(run.timer);
    run.abort.abort();
  }
  async function agentBegin(id, provider, count, goal, model) {
    check(
      typeof id === "string" &&
        /^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id),
    );
    check(!runs.has(id) && runs.size < 3, "Too many active agent runs");
    check(
      ["codex", "ollama", "claude"].includes(provider) &&
        Number.isInteger(count) &&
        count >= 1 &&
        count <= 10 &&
        validText(goal, 8000),
    );
    const run = {
      abort: new AbortController(),
      remaining: count,
      busy: 0,
      provider,
      model,
      ready: false,
    };
    runs.set(id, run);
    let approved = false;
    try {
      if (provider !== "ollama") {
        check(
          mode() === "subscriptions",
          "External agents are disabled in Local mode.",
        );
        run.file = getFile(provider);
        check(
          run.file,
          "Agent unavailable. Choose its executable in Settings.",
        );
      } else {
        check(
          validText(model, 160) && (await agentModels()).includes(model),
          "Choose a downloaded Ollama model.",
        );
      }
      if (run.abort.signal.aborted) return false;
      const ok = await confirm({
        provider,
        count,
        goal,
        model,
        file: run.file,
      });
      if (
        !ok ||
        run.abort.signal.aborted ||
        (provider !== "ollama" && !(mode() === "subscriptions"))
      )
        return false;
      run.timer = setTimeout(() => agentEnd(id), 15 * 60 * 1000);
      run.timer.unref();
      run.ready = true;
      approved = true;
      return true;
    } finally {
      if (!approved && runs.get(id) === run) agentEnd(id);
    }
  }
  async function agentGenerate(id, prompt, format) {
    const run = runs.get(id);
    check(
      run?.ready &&
        run.remaining > 0 &&
        run.busy < 3 &&
        validText(prompt, 60000),
    );
    function checkPermission() {
      check(
        mode() === "subscriptions",
        "External agents are disabled in Local mode.",
      );
      check(
        run.file === getFile(run.provider),
        "Executable selection changed. Restart the run.",
      );
    }
    if (run.provider !== "ollama") checkPermission();
    run.remaining--;
    run.busy++;
    const signal = AbortSignal.any([
      run.abort.signal,
      AbortSignal.timeout(timeout),
    ]);
    try {
      let answer;
      if (run.provider !== "ollama") {
        if (
          !(await agentPrompt({
            provider: run.provider,
            file: run.file,
            prompt: policy + "\n\n" + prompt,
          }))
        )
          throw Error("Prompt declined");
        signal.throwIfAborted();
        checkPermission();
        answer = await runCli(run.file, prompt, signal, run.provider);
      } else {
        const response = await request(
          "chat",
          {
            model: run.model,
            stream: false,
            ...(format === "specialists"
              ? {
                  format: {
                    type: "object",
                    required: ["specialists"],
                    properties: {
                      specialists: {
                        type: "array",
                        minItems: 1,
                        maxItems: 4,
                        items: {
                          type: "object",
                          required: [
                            "name",
                            "role",
                            "task",
                            "provider",
                            "after",
                          ],
                          properties: {
                            name: { type: "string" },
                            role: { type: "string" },
                            task: { type: "string" },
                            provider: {
                              type: "string",
                              enum: ["ollama", "codex", "claude"],
                            },
                            after: { type: "integer", minimum: 0, maximum: 3 },
                          },
                        },
                      },
                    },
                  },
                }
              : {}),
            options: { num_predict: 2048 },
            messages: [
              { role: "system", content: policy },
              { role: "user", content: prompt },
            ],
          },
          signal,
        );
        check(
          response?.done === true && !response?.message?.tool_calls?.length,
          "Ollama returned no final answer.",
        );
        answer = response?.message?.content;
      }
      signal.throwIfAborted();
      check(
        validText(answer, 12000),
        "Provider response empty or longer than 12,000 characters.",
      );
      return answer.trim();
    } catch (error) {
      if (run.abort.signal.aborted) throw Error("Agent run stopped");
      if (signal.aborted) throw Error("Provider timed out");
      throw error;
    } finally {
      run.busy--;
    }
  }
  function stopAll() {
    for (const id of runs.keys()) agentEnd(id);
  }
  return { agentBegin, agentEnd, agentGenerate, agentModels, stopAll };
}
module.exports = { agents };
