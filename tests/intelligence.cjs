const { _electron } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const profile = fs.mkdtempSync(path.resolve(".test-intelligence-"));
const out = process.argv.includes("--capture")
  ? path.resolve("docs/testing/intelligence")
  : profile;
const model = process.argv.find((a) => a.startsWith("--local="))?.slice(8);
const bundle = process.argv.includes("--bundle");
let app, p;
const errors = [];
const start = async () => {
  const now = Date.now();
  app = await _electron.launch({
    ...(bundle
      ? {
          executablePath: path.resolve(
            "build/Personal OS.app/Contents/MacOS/Electron",
          ),
          args: [],
        }
      : { args: ["."] }),
    env: { ...process.env, PERSONAL_OS_TEST_DIR: profile },
    timeout: 12000,
  });
  app.process().stderr.on("data", (data) => {
    if (/Error|Exception/.test(String(data)))
      console.log(String(data).slice(0, 350));
  });
  p = await app.firstWindow();
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(6000);
  await p.locator(".personalBar").waitFor();
  console.log("Window ready ms", Date.now() - now);
};
const nav = (s) => p.locator('.rail [title="' + s + '"]').click();
const click = (s) => p.getByText(s, { exact: true }).first().click();
const snap = async (name) => {
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(out, name + ".png"), scale: "css" });
};
const input = async (t, b) => {
  await p.getByLabel("Title", { exact: true }).fill(t);
  await p.getByLabel("Details").fill(b);
  await click("Save");
};
const rows = () =>
  p.evaluate(async () =>
    window.os.libraryRead(JSON.parse(await window.os.load()).current),
  );
(async () => {
  try {
    console.log(profile);
    await start();
    await p.locator(".composer").waitFor();
    await p.waitForTimeout(250);
    assert.match(
      await p.evaluate(() =>
        window.os.start("fake", "codex", undefined, 80, 24),
      ),
      /blocked/,
    );
    for (const [width, height] of [
      [1280, 800],
      [1512, 982],
      [1728, 1117],
      [1920, 1080],
      [1440, 900],
    ]) {
      await p.setViewportSize({ width, height });
      await p.evaluate(() => document.fonts.ready);
      await snap(width === 1440 ? "home" : "home-" + width);
      assert(
        await p.evaluate(() => {
          const c = document.querySelector(".composer").getBoundingClientRect();
          return c.left >= 0 && c.right <= innerWidth && c.bottom < innerHeight;
        }),
      );
    }
    console.log(
      "Memory KiB",
      await app.evaluate(({ app }) =>
        app.getAppMetrics().reduce((n, p) => n + p.memory.workingSetSize, 0),
      ),
    );
    await p
      .getByLabel("Message", { exact: true })
      .fill("Etkinlik: Baskı 2027-01-20 14:30");
    await p.getByTitle("Send message").click();
    assert.equal(
      await p.getByLabel("Title", { exact: true }).inputValue(),
      "Baskı",
    );
    assert.equal((await rows()).length, 0);
    await click("Save");
    await p.locator(".reader h2").waitFor();
    await snap("calendar");
    await nav("Home");
    await click("Add task");
    await input("Send proofs", "Check the final print run.");
    await click("Mark done");
    await click("Reopen");
    await click("Memory");
    await click("New memory");
    await input("Project Atlas", "Print proofs go to the studio on Friday.");
    await click("Edit");
    await input("Project Atlas", "Print proofs go to the studio on Tuesday.");
    await snap("memory");
    await click("Knowledge");
    const sample = path.join(profile, "Field notes.md");
    fs.writeFileSync(
      sample,
      "The garden team will plant rosemary and thyme on Saturday. The delivery arrives at noon.",
    );
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({ filePaths: [file] });
    }, sample);
    await click("Import files");
    await p.locator(".reader h2").getByText("Field notes.md").waitFor();
    await p.locator(".personalAlert").click();
    await p.getByLabel("Search records").fill("rosemary");
    await snap("knowledge");
    await click("Ask about this");
    await p.locator(".attached").waitFor();
    if (model) {
      const models = await p.evaluate(() => window.os.aiList("Ollama"));
      assert(models.some((m) => m.name === model));
      await p.evaluate(
        (m) =>
          window.os.aiConfigure({
            mode: "local",
            provider: "Ollama",
            model: m,
            context: 4096,
          }),
        model,
      );
      await nav("Library");
      await click("Knowledge");
      await p.locator(".libraryList button").first().click();
      await click("Ask about this");
      await p
        .getByLabel("Message", { exact: true })
        .fill(
          "Which two herbs will the garden team plant? Name both and cite the record.",
        );
      await p.getByTitle("Send message").click();
      await p
        .locator(".conversation article p")
        .filter({ hasText: /rosemary/i })
        .waitFor({ timeout: 75000 });
      await p
        .getByText("Save as note", { exact: true })
        .waitFor({ timeout: 45000 });
      assert.match(
        await p.locator(".conversation article p").textContent(),
        /thyme/i,
      );
      await snap("assistant");
      await click("New chat");
      await click("Private");
      await p
        .getByLabel("Message", { exact: true })
        .fill("Reply with only the word River.");
      await p.getByTitle("Send message").click();
      await p
        .locator(".conversation article p")
        .filter({ hasText: /river/i })
        .waitFor({ timeout: 45000 });
      await p.getByTitle("Send message").waitFor();
      assert.equal((await rows()).filter((a) => a.kind === "Chats").length, 1);
      console.log("Local document answer and private chat passed");
    }
    await nav("Library");
    await click("Workflows");
    await click("New workflow");
    await p.getByLabel("Title", { exact: true }).fill("Morning brief");
    await click("Save");
    await click("Preview");
    await snap("workflow");
    await click("Apply changes");
    await p.getByText(/Saved locally/).click();
    await click("Receipt");
    await p.locator(".libraryList button").first().click();
    await click("Undo workflow");
    await p.getByText(/changes undone/).click();
    assert(!(await rows()).some((a) => a.kind === "Notes"));
    for (const name of ["Models", "Privacy", "Agents"]) {
      await nav(name);
      if (name === "Agents") {
        await click("Studio");
        await click("Create starter team");
        await click("Runs");
      }
      if (name === "Agents" && model) {
        await p.getByLabel("Engine").selectOption("ollama");
        await p.getByLabel("Ollama model").selectOption(model);
        await p
          .getByText("Manager creates specialists", { exact: true })
          .click();
        await p.getByLabel("Specialist limit").selectOption("1");
        await p
          .locator('textarea[aria-label="Task"]')
          .fill(
            "Summarize this fictional note in one sentence, keeping the exact owner, action and deadline. Lina must submit printer proof on Tuesday.",
          );
        await app.evaluate(({ dialog }, m) => {
          dialog.showMessageBox = async (_, options) => ({
            response:
              /^Allow up to [12] agent calls/.test(options.message) &&
              options.detail.startsWith("Ollama: " + m + " on 127.0.0.1:11434")
                ? 1
                : 0,
          });
        }, model);
        await click("Run task");
        await p.locator(".jobResult").first().waitFor({ timeout: 90000 });
        console.log(
          "Live team",
          (await p.locator(".jobResult").first().innerText()).slice(0, 300),
        );
        await p.locator("summary").first().click();
      }
      await snap(name.toLowerCase());
    }
    await nav("Settings");
    await click("Light Glass");
    await nav("Home");
    await snap("light");
    await nav("Library");
    await click("Memory");
    await p.waitForTimeout(350);
    await app.close();
    await start();
    await click("Memory");
    await p.locator(".libraryList button").first().click();
    assert.match(await p.locator(".reader").innerText(), /Tuesday/);
    await p.evaluate(() => {
      window.confirm = () => true;
    });
    await click("Delete");
    await click("Undo delete");
    await p.locator(".reader h2").waitFor();
    await nav("Privacy");
    const file = path.join(profile, "export.json");
    await app.evaluate(({ dialog }, file) => {
      dialog.showSaveDialog = async () => ({ filePath: file, canceled: false });
    }, file);
    await click("Export library");
    await p.waitForTimeout(300);
    assert(
      JSON.parse(fs.readFileSync(file)).records.some((r) =>
        r.body.includes("Tuesday"),
      ),
    );
    await click("Clear library");
    await p.getByText(/Removed .* records/).waitFor();
    assert.equal((await rows()).length, 0);
    assert.deepEqual(errors, []);
    console.log("Intelligence regression passed");
  } finally {
    if (app) await app.close();
  }
})();
