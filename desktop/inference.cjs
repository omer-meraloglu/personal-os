// Custom HTTPS routing requires a separate native approval before key entry.
const routing = require("./routing.cjs");
const os = require("node:os");
const fs = require("node:fs");
const path = require("node:path");
const ollama = "http://127.0.0.1:11434/api";
const endpoints = {
  Ollama: ollama,
  "LM Studio": "http://127.0.0.1:1234/v1",
  "llama.cpp": "http://127.0.0.1:8080/v1",
  MLX: "http://127.0.0.1:8080/v1",
  OpenAI: "https://api.openai.com/v1",
  Anthropic: "https://api.anthropic.com/v1",
  Gemini: "https://generativelanguage.googleapis.com/v1beta/openai",
  Mistral: "https://api.mistral.ai/v1",
  DeepSeek: "https://api.deepseek.com",
  OpenRouter: "https://openrouter.ai/api/v1",
  Custom: "",
};
const local = Object.keys(endpoints).filter((k) =>
  endpoints[k].startsWith("http://127.0.0.1:"),
);
const defaults = {
  mode: "local",
  provider: "Ollama",
  model: "",
  context: 4096,
  embedding: "",
};
const valid = (x) =>
  typeof x === "string" &&
  /^[a-z0-9_][a-z0-9_.:/@+~-]{0,199}$/i.test(x) &&
  !x.includes("..");
const choose = (x) => {
  if (
    !x ||
    !["local", "hybrid", "cloud"].includes(x.mode) ||
    typeof x.provider !== "string" ||
    !Object.hasOwn(endpoints, x.provider) ||
    (x.mode === "local" && !local.includes(x.provider)) ||
    (x.mode === "cloud" && local.includes(x.provider)) ||
    ![2048, 4096, 8192, 16384, 32768].includes(x.context) ||
    (x.model !== "" && !valid(x.model)) ||
    (x.embedding !== "" && !valid(x.embedding))
  )
    throw Error("Invalid inference settings");
  return {
    mode: x.mode,
    provider: x.provider,
    model: x.model,
    context: x.context,
    embedding: x.embedding,
    custom:
      x.provider === "Custom" || x.custom ? routing.endpoint(x.custom) : "",
  };
};
class PublicError extends Error {}
const check = (predicate, message) => {
  if (!predicate) throw new PublicError(message);
};
async function request(
  fetch,
  url,
  signal,
  payload,
  headers = {},
  callback,
  method,
) {
  const response = await fetch(url, {
    signal,
    redirect: "error",
    method: method || (payload ? "POST" : "GET"),
    headers: { "Content-Type": "application/json", ...headers },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new PublicError(
      "Provider returned HTTP " +
        response.status +
        ". Check model, credentials and server.",
    );
  }
  const decoder = new TextDecoder();
  let buffer = "",
    bytes = 0;
  const dispatch = (line) => {
    if (!line.trim()) return;
    const row = JSON.parse(line);
    check(!row.error, "The runtime could not complete the request.");
    callback(row);
  };
  for await (const chunk of response.body) {
    signal.throwIfAborted();
    bytes += chunk.length;
    check(bytes <= 4194304, "Provider response exceeded the 4 MB limit.");
    buffer += decoder.decode(chunk, { stream: true });
    if (callback) {
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) dispatch(line);
    }
  }
  buffer += decoder.decode();
  signal.throwIfAborted();
  if (callback) {
    dispatch(buffer);
    return;
  }
  return buffer.trim() ? JSON.parse(buffer) : {};
}
function createInference({
  profile,
  win,
  onModeChange = () => {},
  electron = require("electron"),
  fetch = globalThis.fetch,
}) {
  const { safeStorage, dialog } = electron;
  const file = path.join(profile, "intelligence-v1.json");
  let config = defaults,
    keys = {},
    history = [],
    damaged = false;
  try {
    const saved = JSON.parse(fs.readFileSync(file, "utf8"));
    config = choose(saved.config);
    keys = saved.keys;
    history = saved.history;
    if (
      !keys ||
      typeof keys !== "object" ||
      Array.isArray(keys) ||
      !Array.isArray(history)
    )
      throw Error();
  } catch (e) {
    if (e.code !== "ENOENT") {
      config = defaults;
      keys = {};
      history = [];
      damaged = true;
    }
  }
  function save(c = config, k = keys, h = history) {
    check(
      !damaged,
      "Unreadable inference settings. Back up and repair intelligence-v1.json first.",
    );
    const temp = file + ".tmp";
    fs.writeFileSync(temp, JSON.stringify({ config: c, keys: k, history: h }), {
      mode: 0o600,
    });
    fs.renameSync(temp, file);
    config = c;
    keys = k;
    history = h;
  }
  const jobs = new Map();
  const stop = () => {
    for (const c of jobs.values()) c.abort();
  };
  const job = async (id, ms, fn) => {
    check(
      typeof id === "string" && /^[\w-]{1,128}$/.test(id),
      "Invalid request ID",
    );
    check(!jobs.size, "Another assistant or model request is running.");
    const c = new AbortController();
    jobs.set(id, c);
    const signal = AbortSignal.any([c.signal, AbortSignal.timeout(ms)]);
    try {
      return await fn(signal);
    } catch (e) {
      if (c.signal.aborted) throw Error("Cancelled");
      if (signal.aborted) throw Error("Provider timed out");
      if (e instanceof PublicError) throw Error(e.message);
      throw Error(
        "Check that the provider is running and configured correctly.",
      );
    } finally {
      jobs.delete(id);
    }
  };
  const list = async (provider, signal) => {
    check(local.includes(provider), "Choose a local runtime.");
    const base = endpoints[provider];
    const isO = provider === "Ollama";
    const data = await request(
      fetch,
      base + (isO ? "/tags" : "/models"),
      signal,
    );
    const running = isO
      ? (await request(fetch, ollama + "/ps", signal).catch(() => ({})))
          .models || []
      : [];
    signal.throwIfAborted();
    return (isO ? data.models : data.data)
      .filter(
        (m) =>
          valid(isO ? m.name : m.id) &&
          !m.remote_host &&
          !m.remote_model &&
          !/cloud/i.test(isO ? m.name : m.id),
      )
      .slice(0, 512)
      .map((m) => {
        const name = isO ? m.name : m.id;
        const process = running.find((x) => x.name === name);
        return {
          name,
          digest: String(m.digest || ""),
          size: Number(m.size) || 0,
          quantization: String(m.details?.quantization_level || ""),
          loaded: !!process,
          vram: Number(process?.size_vram) || 0,
        };
      });
  };
  async function installed(provider, model, signal) {
    check(
      valid(model) &&
        (await list(provider, signal)).some((m) => m.name === model),
      "Select an installed local model in Models.",
    );
  }
  async function confirm(message, detail, button, signal) {
    signal?.throwIfAborted();
    const result = await dialog.showMessageBox(win, {
      type: "question",
      message,
      detail,
      buttons: ["Cancel", button],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
    });
    signal?.throwIfAborted();
    check(result.response === 1, "Cancelled");
  }
  const record = (event, provider, model, chars) =>
    save(
      config,
      keys,
      [{ at: Date.now(), event, provider, model, chars }, ...history].slice(
        0,
        50,
      ),
    );
  function vault() {
    check(
      safeStorage.isEncryptionAvailable() &&
        (process.platform !== "linux" ||
          !["basic_text", "unknown", undefined].includes(
            safeStorage.getSelectedStorageBackend?.(),
          )),
      "No secure OS credential service is available.",
    );
  }
  const delta = (id, text) => {
    if (!win.isDestroyed()) win.webContents.send("aiDelta", id, text);
  };
  const bridge = {
    aiStatus: () => ({
      ...config,
      memory: os.totalmem(),
      free: os.freemem(),
      credentials: Object.keys(keys),
      local,
      endpoints: { ...endpoints, Custom: config.custom || "" },
      registry: Object.fromEntries(
        Object.keys(endpoints).map((k) => [
          k,
          routing.capabilities(k, local.includes(k)),
        ]),
      ),
      history,
    }),
    aiConfigure: async (x) => {
      const next = choose({
        embedding: config.embedding,
        ...x,
        custom: x.provider === "Custom" ? x.custom : config.custom,
      });
      const changed = (next.custom || "") !== (config.custom || "");
      if (
        changed ||
        next.mode !== config.mode ||
        next.provider !== config.provider
      ) {
        await confirm(
          "Change assistant routing?",
          next.mode +
            " · " +
            next.provider +
            "\n" +
            (next.provider === "Custom"
              ? next.custom +
                "/chat/completions" +
                (changed && keys.Custom
                  ? "\nThe saved custom key will be removed."
                  : "")
              : endpoints[next.provider]) +
            "\n" +
            (next.mode === "local"
              ? "External coding providers will be blocked."
              : "External providers may send data off-device and incur charges. Each assistant transfer requires approval.") +
            "\nTrust only local servers you control. A server can forward requests. Active assistant requests will stop.",
          "Apply",
        );
      }
      stop();
      const prev = config.mode;
      const updated = { ...keys };
      if (changed) delete updated.Custom;
      save(next, updated);
      if (prev !== next.mode) onModeChange(next.mode);
    },
    aiCredential: (provider, key, custom) => {
      check(
        typeof provider === "string" &&
          Object.hasOwn(endpoints, provider) &&
          !local.includes(provider) &&
          typeof key === "string" &&
          (!key || /^[!-~]{4,4096}$/.test(key)),
        "Enter a valid provider key.",
      );
      const updated = { ...keys };
      if (key) {
        vault();
        const bound = provider === "Custom";
        if (bound)
          check(
            config.provider === "Custom" && custom === config.custom,
            "Apply the custom destination before storing a key.",
          );
        updated[provider] = safeStorage
          .encryptString(
            bound ? JSON.stringify({ base: config.custom, key }) : key,
          )
          .toString("base64");
      } else delete updated[provider];
      stop();
      save(config, updated);
    },
    aiRecommend: async (id, context, objective) => {
      routing.validatePreferences(context, objective);
      return job(id, 45000, async (signal) => {
        const candidates = (await list("Ollama", signal)).slice(0, 24);
        const rows = [];
        for (const model of candidates) {
          signal.throwIfAborted();
          delta(
            id,
            "Inspecting " + (rows.length + 1) + " of " + candidates.length,
          );
          const details = await request(fetch, ollama + "/show", signal, {
            model: model.name,
          }).catch(() => ({}));
          signal.throwIfAborted();
          rows.push({
            ...model,
            capabilities: routing.capabilities("Ollama", true, details),
          });
        }
        return {
          models: rows,
          choice: routing.recommend(rows, context, objective, os.totalmem()),
        };
      });
    },
    aiList: (provider) =>
      job("discovery", 8000, (signal) => list(provider, signal)),
    aiCancel: (id) => {
      jobs.get(id)?.abort();
    },
    aiEmbed: (text) =>
      job("embedding", 90000, async (signal) => {
        check(
          typeof text === "string" && text.trim() && text.length <= 16000,
          "Provide up to 16,000 characters.",
        );
        const model = config.embedding;
        check(model, "Select a local embedding model first.");
        await installed("Ollama", model, signal);
        const response = await request(fetch, ollama + "/embed", signal, {
          model,
          input: text,
          keep_alive: "2m",
        });
        const vector = response.embeddings?.[0];
        check(
          Array.isArray(vector) &&
            vector.length > 0 &&
            vector.length <= 32768 &&
            vector.every(Number.isFinite),
          "Invalid embedding response.",
        );
        return vector;
      }),
    aiGenerate: (id, prompt, localOnly = false) =>
      job(id, 240000, async (signal) => {
        check(
          typeof prompt === "string" &&
            prompt.trim() &&
            prompt.length <= 64000 &&
            !prompt.includes("\0"),
          "Provide up to 64,000 characters.",
        );
        const { provider, model, context, mode } = config;
        check(model, "Choose a model first.");
        const messages = [{ role: "user", content: prompt }],
          base = provider === "Custom" ? config.custom : endpoints[provider],
          headers = {};
        if (local.includes(provider)) {
          await installed(provider, model, signal);
          if (provider === "Ollama") {
            let answer = "",
              done = false;
            await request(
              fetch,
              ollama + "/chat",
              signal,
              {
                model,
                messages,
                stream: true,
                keep_alive: "2m",
                options: {
                  num_ctx: context,
                  num_predict: Math.min(2048, context / 2),
                },
              },
              {},
              (row) => {
                const text = row.message?.content;
                if (typeof text === "string" && text) {
                  answer += text;
                  check(answer.length < 128000, "Reply too long.");
                  delta(id, text);
                }
                if (row.done === true) done = true;
              },
            );
            check(
              done && answer.trim(),
              "Incomplete Ollama reply. Try a different model or context size.",
            );
            return answer;
          }
        } else {
          check(!localOnly && mode !== "local", "External inference blocked.");
          check(keys[provider], "Add the provider key first.");
          // Page the exact text rather than silently eliding documents in a native alert.
          const chunks = prompt.match(/[\s\S]{1,720}/gu);
          for (const [i, part] of chunks.entries()) {
            await confirm(
              "Send to " + provider + "?  " + (i + 1) + " / " + chunks.length,
              base +
                (provider === "Anthropic" ? "/messages" : "/chat/completions") +
                " · " +
                model +
                "\nSelected for this assistant request. Charges may apply. Review the complete input below, including any attached context.\n\n" +
                part,
              i === chunks.length - 1 ? "Allow once" : "Review next",
              signal,
            );
          }
          signal.throwIfAborted();
          vault();
          let key = safeStorage.decryptString(
            Buffer.from(keys[provider], "base64"),
          );
          if (provider === "Custom") {
            const bound = JSON.parse(key);
            check(
              bound.base === base,
              "Custom key is bound to another destination.",
            );
            key = bound.key;
          }
          if (provider === "Anthropic") {
            headers["x-api-key"] = key;
            headers["anthropic-version"] = "2023-06-01";
          } else headers.Authorization = "Bearer " + key;
          record(
            "Send authorized",
            provider === "Custom" ? base : provider,
            model,
            prompt.length,
          );
        }
        const anthropic = provider === "Anthropic";
        const data = await request(
          fetch,
          base + (anthropic ? "/messages" : "/chat/completions"),
          signal,
          {
            model,
            messages,
            stream: false,
            ...(provider === "OpenAI"
              ? { max_completion_tokens: 2048, store: false }
              : { max_tokens: 2048 }),
          },
          headers,
        );
        const answer = anthropic
          ? data.content
              ?.filter((x) => x.type === "text")
              .map((x) => x.text)
              .join("\n")
          : data.choices?.[0]?.message?.content;
        check(
          typeof answer === "string" &&
            answer.trim() &&
            answer.length <= 128000,
          "Provider returned no usable text.",
        );
        return answer;
      }),
    aiImport: (id, expected = "") =>
      job(id, 3600000, async (signal) => {
        check(
          typeof expected === "string" &&
            (!expected || /^[a-f0-9]{64}$/.test(expected)),
          "Enter the full SHA-256 digest, or leave the field empty.",
        );
        const { filePaths } = await dialog.showOpenDialog(win, {
          title: "Choose a trusted local model",
          properties: ["openFile"],
          filters: [{ name: "GGUF", extensions: ["gguf"] }],
        });
        check(filePaths.length === 1, "Cancelled");
        return require("./gguf.cjs").importGGUF({
          file: filePaths[0],
          signal,
          fetch,
          base: ollama,
          check,
          expected,
          progress: (text) => delta(id, text),
          confirm: async (name, digest, size) => {
            const tags = await request(fetch, ollama + "/tags", signal);
            check(
              Array.isArray(tags.models) &&
                !tags.models.some((m) => m.name === name),
              "Model already exists or the runtime is unavailable.",
            );
            await confirm(
              "Import " + name + " into Ollama?",
              (size / 2 ** 30).toFixed(2) +
                " GiB on disk. Only use licensed weights you trust. This copies the model to 127.0.0.1:11434.\n\nSHA-256\n" +
                digest,
              "Import",
              signal,
            );
          },
          create: async (model, files) => {
            const row = await request(fetch, ollama + "/create", signal, {
              model,
              files,
              stream: false,
            });
            check(
              row.status === "success",
              "Ollama could not create a model from this file.",
            );
          },
        });
      }),
    aiManage: (id, action, model) =>
      job(id, action === "pull" ? 3600000 : 180000, async (signal) => {
        check(
          valid(model) &&
            ["pull", "delete", "load", "unload", "inspect", "measure"].includes(
              action,
            ),
          "Invalid model request.",
        );
        if (action === "pull") {
          check(
            /^[\w-]+(?:\.[\w-]+)*(?::[\w.-]+)?$/.test(model) &&
              !/cloud/i.test(model),
            "Use an Ollama library model name with an optional local tag.",
          );
          await confirm(
            "Download " + model + "?",
            "This asks Ollama to contact its registry. It can use several gigabytes of disk and bandwidth. Confirm the model license and available space first.",
            "Download",
            signal,
          );
          record("Download requested", "Ollama", model, 0);
          let done = false,
            last = 0;
          await request(
            fetch,
            ollama + "/pull",
            signal,
            { model, stream: true },
            {},
            (row) => {
              if (row.status === "success") done = true;
              if (done || Date.now() - last > 180) {
                last = Date.now();
                delta(
                  id,
                  String(row.status || "Downloading").slice(0, 90) +
                    (row.total
                      ? " · " +
                        Math.floor((100 * (row.completed || 0)) / row.total) +
                        "%"
                      : ""),
                );
              }
            },
          );
          check(done, "Download interrupted. Retry to resume where supported.");
          return "Download finished.";
        }
        await installed("Ollama", model, signal);
        if (action === "delete") {
          await confirm(
            "Remove " + model + "?",
            "This deletes the model from Ollama for every application on this Mac.",
            "Remove model",
            signal,
          );
          await request(
            fetch,
            ollama + "/delete",
            signal,
            { model },
            {},
            undefined,
            "DELETE",
          );
          if (
            config.embedding === model ||
            (config.provider === "Ollama" && config.model === model)
          )
            save({
              ...config,
              embedding: config.embedding === model ? "" : config.embedding,
              model:
                config.provider === "Ollama" && config.model === model
                  ? ""
                  : config.model,
            });
          return "Model removed.";
        }
        if (action === "measure") {
          const start = performance.now();
          const result = await request(fetch, ollama + "/generate", signal, {
            model,
            prompt: "List five colors in one short sentence.",
            stream: false,
            keep_alive: "2m",
            options: {
              temperature: 0,
              num_ctx: config.context,
              num_predict: 40,
            },
          });
          const ms = Math.round(performance.now() - start);
          check(
            result.done && result.response?.trim(),
            "No completion received.",
          );
          const rate =
            Number.isSafeInteger(result.eval_count) &&
            result.eval_count > 0 &&
            Number.isSafeInteger(result.eval_duration) &&
            result.eval_duration > 0
              ? ((result.eval_count * 1e9) / result.eval_duration).toFixed(1) +
                " tokens/s"
              : "decode rate unknown";
          return (
            model +
            " · " +
            ms +
            " ms end to end · " +
            rate +
            " · " +
            config.context +
            " context · one short local request"
          );
        }
        if (action === "inspect") {
          const details = await request(fetch, ollama + "/show", signal, {
            model,
          });
          return (
            "Runtime digest · " +
            String(
              (await list("Ollama", signal)).find((m) => m.name === model)
                ?.digest || "Unknown",
            ) +
            "\nReported capabilities · " +
            (details.capabilities?.join(", ") || "Unknown") +
            "\n" +
            String(details.license || "License not reported.").slice(0, 60000)
          );
        }
        const start = performance.now();
        await request(fetch, ollama + "/generate", signal, {
          model,
          stream: false,
          keep_alive: action === "load" ? "2m" : 0,
          options: { num_ctx: config.context },
        });
        return (
          (action === "load" ? "Load" : "Unload") +
          " request completed in " +
          Math.round(performance.now() - start) +
          " ms."
        );
      }),
  };
  return { bridge, mode: () => config.mode, stop };
}
module.exports = { createInference };
