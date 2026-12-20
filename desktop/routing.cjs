// A recommendation never changes the active provider or starts inference.
const GiB = 1024 ** 3;
function endpoint(raw) {
  if (
    typeof raw !== "string" ||
    raw.length > 255 ||
    !/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}(?:\/[a-zA-Z0-9_-]+)*\/?$/.test(
      raw,
    ) ||
    /\.(?:localhost|local|internal|test|invalid|home|lan|arpa|onion)(?:\/|$)|xn--/.test(
      raw,
    )
  )
    throw Error(
      "Use a trusted HTTPS domain and optional API path, without credentials, query, IP or custom port.",
    );
  return raw.replace(/\/$/, "");
}
function capabilities(provider, isLocal, details = {}) {
  const reported = Array.isArray(details.capabilities)
    ? details.capabilities
    : [];
  const info = details.model_info || {};
  const limit = info[info["general.architecture"] + ".context_length"];
  return {
    local: isLocal,
    text: reported.includes("completion") ? "reported" : "unknown",
    vision: reported.includes("vision") ? "reported" : "unknown",
    tools: reported.includes("tools") ? "reported" : "unknown",
    reasoning: reported.includes("thinking") ? "reported" : "unknown",
    embeddings: reported.includes("embedding") ? "reported" : "unknown",
    structured: "unknown",
    streaming: provider === "Ollama" ? "adapter" : "unavailable",
    context: Number.isSafeInteger(limit) && limit > 0 ? limit : null,
    cost: null,
  };
}
function validatePreferences(context, objective) {
  if (
    ![2048, 4096, 8192, 16384, 32768].includes(context) ||
    !["responsive", "balanced", "complex"].includes(objective)
  )
    throw Error("Invalid routing preferences");
}
function recommend(models, context, objective, memory) {
  validatePreferences(context, objective);
  const candidates = [];
  for (const model of models) {
    const c = model.capabilities;
    if (
      !c.local ||
      c.text !== "reported" ||
      !c.context ||
      context > c.context ||
      !Number.isSafeInteger(model.size) ||
      model.size <= 0
    )
      continue;
    // Planning allowance, not measured use. Reserve OS space and scaling headroom.
    const budget = Math.ceil(
      Math.max(model.vram || 0, model.size * 1.25 + context * 256 * 1024),
    );
    if (budget > memory * 0.65) continue;
    const size = model.size / GiB;
    const score =
      objective === "responsive"
        ? (model.loaded ? 10 : 0) - size
        : objective === "complex"
          ? size + (c.reasoning === "reported" ? 4 : 0)
          : (model.loaded ? 3 : 0) - Math.abs(size - 3);
    candidates.push({ ...model, budget, score });
  }
  return candidates.sort((a, b) => b.score - a.score)[0] || null;
}
module.exports = { endpoint, capabilities, recommend, validatePreferences };
