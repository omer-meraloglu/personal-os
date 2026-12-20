// Login diagnostics remain confined to the main process.
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const exec = promisify(execFile);
function subscriptionArgs(kind) {
  if (kind === "codex")
    return [
      "-c",
      'forced_login_method="chatgpt"',
      "-c",
      'model_provider="openai"',
    ];
  if (kind === "claude")
    return ["--settings", JSON.stringify({ forceLoginMethod: "claudeai" })];
  throw Error("Unsupported subscription");
}
function signedIn(kind, stdout, stderr) {
  if (kind === "codex")
    return /^Logged in using ChatGPT\s*$/i.test(
      (stdout + "\n" + stderr).trim(),
    );
  if (kind !== "claude") return false;
  try {
    const s = JSON.parse(stdout);
    return (
      s.loggedIn === true &&
      s.authMethod === "claude.ai" &&
      (!s.apiProvider || s.apiProvider === "firstParty") &&
      (!s.apiKeySource || s.apiKeySource === "none")
    );
  } catch {
    return false;
  }
}
async function requireSubscription(file, kind, cwd, env, signal) {
  const codex = kind === "codex";
  const args = codex ? ["login", "status"] : ["auth", "status", "--json"];
  try {
    const { stdout, stderr } = await exec(file, args, {
      cwd,
      env,
      signal,
      timeout: 10000,
      killSignal: "SIGKILL",
      maxBuffer: 32768,
    });
    if (signedIn(kind, stdout, stderr)) return;
  } catch {
    signal?.throwIfAborted();
  }
  throw Error(
    codex
      ? "ChatGPT login required. Run codex login in Shell, choose ChatGPT, then retry."
      : "Claude subscription login required. Run claude auth login in Shell, choose Claude.ai, then retry.",
  );
}
module.exports = { requireSubscription, subscriptionArgs, signedIn };
