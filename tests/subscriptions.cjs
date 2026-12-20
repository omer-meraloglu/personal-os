const { _electron } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const profile = fs.mkdtempSync(path.resolve(".test-subscriptions-"));
const overrides = {};
for (const kind of ["claude", "codex"]) {
  const file = path.join(profile, kind);
  overrides[kind] = file;
  fs.writeFileSync(
    file,
    `#!/bin/sh
if [ -n "$ANTHROPIC_API_KEY$OPENAI_API_KEY$CODEX_API_KEY" ]; then exit 5; fi
case "$1" in
 login) echo 'Logged in using ChatGPT' >&2; exit 0;;
 auth) echo '{"loggedIn":true,"authMethod":"claude.ai","apiProvider":"firstParty"}'; exit 0;;
esac
echo "Synthetic CLI fixture"
while read -r cmd; do
 case "$cmd" in
  /usage) printf 'Current session\\n████ 17%% used\\nCurrent week (all models)\\n 45%% used\\n';;
  /status) printf '5h limit: [██] 61%% left\\nWeekly limit: [██] 79%% left\\n';;
 esac
done
`,
    { mode: 0o700 },
  );
}
fs.writeFileSync(
  path.join(profile, "access.json"),
  JSON.stringify({ dirs: [], overrides }),
);
(async () => {
  console.log(profile);
  const installed = process.argv.includes("--installed");
  const app = await _electron.launch({
    executablePath: path.resolve(
      installed
        ? path.join(require("node:os").homedir(), "Applications")
        : "build",
      "Personal OS.app/Contents/MacOS/Electron",
    ),
    args: [],
    env: {
      ...process.env,
      PERSONAL_OS_TEST_DIR: profile,
      ANTHROPIC_API_KEY: "synthetic",
      OPENAI_API_KEY: "synthetic",
      CODEX_API_KEY: "synthetic",
    },
  });
  try {
    const p = await app.firstWindow();
    p.setDefaultTimeout(8000);
    await p.locator(".plans").waitFor();
    assert.deepEqual(
      await p.evaluate(async () => {
        const { claude, codex } = (await window.os.info()).tools;
        return { claude, codex };
      }),
      overrides,
    );
    await app.evaluate(({ dialog }) => {
      dialog.showMessageBox = async () => ({ response: 1 });
    });
    await p.setViewportSize({ width: 950, height: 620 });
    await p.waitForTimeout(450);
    assert(
      await p
        .locator(".rail")
        .evaluate((el) => el.scrollHeight <= el.clientHeight),
    );
    await p.setViewportSize({ width: 1440, height: 900 });
    for (const [name, cmd, session, week] of [
      ["Claude", "/usage", "83%", "55%"],
      ["Codex", "/status", "61%", "79%"],
    ]) {
      const row = p.getByLabel(name + " subscription", { exact: true });
      await row.click();
      const panel = p.getByRole("dialog", { name: "Subscription usage" });
      await panel.getByText(cmd).waitFor();
      await panel.getByText("Open " + name + " terminal").click();
      const input = p.getByLabel(name.toLowerCase() + " terminal input");
      await input.waitFor();
      await p.waitForTimeout(600);
      await input.focus();
      await p.keyboard.type(cmd);
      await p.keyboard.press("Enter");
      await row.getByText(session).waitFor();
      await row.click();
      await panel.getByText(new RegExp(week)).waitFor();
      await p.screenshot({
        path: path.join(profile, name + ".png"),
        scale: "css",
      });
      await panel.getByText("Show " + name + " terminal").click();
      assert.equal(await input.count(), 1);
    }
    await p.locator('.rail [title="Models"]').click();
    await p.getByText("Local + subscriptions", { exact: true }).waitFor();
    assert.equal(await p.locator('input[type="password"]').count(), 0);
    await p.getByText("Local", { exact: true }).first().click();
    await p.getByText("Apply settings", { exact: true }).click();
    await p.getByText("Assistant settings saved.").waitFor();
    assert.equal(
      await p.evaluate(async () => (await window.os.aiStatus()).mode),
      "local",
    );
    console.log(
      "Both subscription PTYs, plan meters, session reuse, compact height and local mode passed",
    );
  } finally {
    await app.close();
  }
})();
