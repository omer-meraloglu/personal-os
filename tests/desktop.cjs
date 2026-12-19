const { _electron } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const profile = fs.mkdtempSync(path.resolve(".test-desktop-"));
const installed = process.argv.includes("--installed");
let app,
  p,
  errors = [];
async function start() {
  app = await _electron.launch({
    ...(installed || process.argv.includes("--bundle")
      ? {
          executablePath: path.resolve(
            installed
              ? path.join(require("node:os").homedir(), "Applications")
              : "build",
            "Personal OS.app/Contents/MacOS/Electron",
          ),
          args: [],
        }
      : { args: ["."] }),
    env: { ...process.env, PERSONAL_OS_TEST_DIR: profile },
    timeout: 12000,
  });
  p = await app.firstWindow();
  p.setDefaultTimeout(4500);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await p.locator(".rail").waitFor();
}
const wait = (ms) => p.waitForTimeout(ms);
const click = (label) => p.getByText(label, { exact: true }).first().click();
const nav = (name) => p.locator('.rail [title="' + name + '"]').click();
async function snap(name) {
  await wait(370);
  await p.screenshot({
    path: path.join(
      installed || process.argv.includes("--bundle")
        ? profile
        : "docs/testing/screens",
      name + ".png",
    ),
    scale: "css",
  });
  console.log(name);
}
async function command(text) {
  await p.keyboard.press("Meta+k");
  await p
    .getByLabel("Commands", { exact: true })
    .locator("input")
    .first()
    .fill(text);
  await p.keyboard.press("Enter");
}
(async () => {
  try {
    await start();
    const tour = p.locator("dialog.tour");
    assert.equal(await tour.count(), 0);
    await nav("Tutorial");
    await tour.getByText("1 of 8").waitFor();
    await p.keyboard.press("Enter");
    await tour.getByText("2 of 8").waitFor();
    await click("Back");
    await tour.getByText("1 of 8").waitFor();
    await p.keyboard.press("Meta+t");
    assert.equal(await p.locator(".window").count(), 2);
    await p.keyboard.press("Escape");
    await tour.waitFor({ state: "detached" });
    await nav("Tutorial");
    for (let i = 1; i <= 8; i++) {
      await tour.getByText(i + " of 8").waitFor();
      await wait(220);
      const card = await p.locator(".tour-card").boundingBox();
      const ring = await p.locator(".tour-focus").boundingBox();
      const [width, height] = await p.evaluate(() => [innerWidth, innerHeight]);
      assert.ok(
        card.x >= 0 &&
          card.y >= 0 &&
          card.x + card.width <= width &&
          card.y + card.height <= height,
      );
      assert.ok(
        card.x > ring.x + ring.width ||
          card.y + card.height < ring.y ||
          card.y > ring.y + ring.height,
      );
      if ([1, 2, 8].includes(i))
        await p.screenshot({
          path: path.join(profile, "tutorial-" + i + ".png"),
          scale: "css",
        });
      await click(i === 8 ? "Finish" : "Next");
    }
    await tour.waitFor({ state: "detached" });
    assert.equal(await p.locator(".window i.running").count(), 0);
    await nav("Settings");
    await p.locator(".brand").click();
    await nav("Tutorial");
    await tour.getByText("1 of 8").waitFor();
    await p.keyboard.press("ArrowRight");
    await tour.getByText("2 of 8").waitFor();
    await click("Skip tour");
    await tour.waitFor({ state: "detached" });
    assert.equal(
      await p.locator(".rail [title=Settings]").getAttribute("aria-pressed"),
      "true",
    );
    await p.locator(".brand").click();
    await nav("Build");
    console.log("Tutorial passed");
    await snap("workspace");
    await click("Start session");
    await p.locator(".window i.running").waitFor();
    await p.keyboard.type('printf "ready\\n"');
    await p.keyboard.press("Enter");
    await p.keyboard.press("Meta+t");
    await p.waitForFunction(
      () => document.querySelectorAll(".window i.running").length === 2,
    );
    await p.keyboard.type('printf "second\\n"');
    await p.keyboard.press("Enter");
    await wait(500);
    assert.match(await p.locator(".focused .xterm-rows").innerText(), /second/);
    await nav("Terminal");
    assert.equal(await p.locator(".canvas:visible .window:visible").count(), 1);
    await nav("Build");
    await p.locator('[title="Tile windows"]').click();
    await snap("terminals");
    await p.keyboard.press("Meta+t");
    await p.keyboard.press("Meta+t");
    await p.waitForFunction(
      () => document.querySelectorAll(".window i.running").length === 4,
    );
    await p.locator('[title="Tile windows"]').click();
    await wait(400);
    const frames = await p.evaluate(() => {
      window.times = [];
      function f(t) {
        window.times.push(t);
        if (window.times.length < 100) requestAnimationFrame(f);
      }
      requestAnimationFrame(f);
    });
    const dragBox = await p.locator(".focused header").boundingBox();
    await p.mouse.move(dragBox.x + 150, dragBox.y + 15);
    await p.mouse.down();
    await p.mouse.move(dragBox.x + 205, dragBox.y + 68, { steps: 45 });
    await p.mouse.up();
    console.log(
      "4 PTY drag frame intervals",
      await p.evaluate(() => {
        const t = window.times;
        return [
          t.length - 1,
          (t.at(-1) - t[0]) / (t.length - 1),
          Math.max(...t.slice(1).map((v, i) => v - t[i])),
        ];
      }),
    );
    await snap("four");
    await nav("Agents");
    await snap("local");
    const sample = Array.from({ length: 10000 }, (_, i) => ({
      id: i + 1,
      kind: "task.completed",
      member: "member-" + (i % 100),
      project: "sample",
      timestamp: "2026-01-01T00:00:00Z",
    }));
    const payload = Buffer.from(
      JSON.stringify({
        items: sample,
        limit: 10000,
        next_after: 10000,
        has_more: false,
      }),
    );
    const since = Date.now();
    await p.getByLabel("Import Aivora history").setInputFiles({
      name: "fixture.json",
      mimeType: "application/json",
      buffer: payload,
    });
    await p.getByText("100 of 100 nodes").waitFor();
    assert.equal(await p.locator(".agList .agRow").count(), 100);
    console.log("10k page to DOM ms", Date.now() - since);
    await click("Orbit");
    await p.getByRole("button", { name: "member-3", exact: true }).waitFor();
    await click("Close history");
    await click("Studio");
    await p.getByPlaceholder("Department name").fill("Design");
    await click("Create department");
    await p.getByPlaceholder("Role", { exact: true }).fill("Designer");
    await p.getByPlaceholder("Name", { exact: true }).fill("Pia");
    await click("Register");
    await click("Orbit");
    await p.getByRole("button", { name: "Pia", exact: true }).waitFor();
    await click("Explore demo");
    await snap("orbit");
    await p.getByRole("button", { name: "CTO", exact: true }).click();
    await snap("inspector");
    await click("Agent Map");
    await snap("map");
    await click("Activity");
    await click("Failure");
    await snap("timeline");
    await nav("Usage");
    await click("Simulation");
    await snap("usage");
    await p.locator(".ledger select").first().selectOption({ index: 1 });
    await p.getByText("Simulation", { exact: true }).waitFor();
    await nav("Apps");
    await click("Brand Deals");
    await click("New deal");
    await p.locator("[name=brand]").fill("Fixture");
    await p.locator("[name=title]").fill("Campaign");
    await p.locator("[name=value]").fill("440");
    await click("Save deal");
    await p.getByText("Campaign", { exact: true }).first().waitFor();
    await snap("deals");
    await nav("Settings");
    await snap("settings");
    await click("Light Glass");
    await nav("Build");
    await snap("light");
    await p.keyboard.press("Meta+b");
    await p.keyboard.press("Meta+b");
    await p.locator(".tree").waitFor();
    assert.equal(
      await p
        .locator("button:visible")
        .evaluateAll(
          (els) =>
            els.filter(
              (el) => !(el.innerText.trim() || el.title || el.ariaLabel),
            ).length,
        ),
      0,
    );
    await command("Create workspace");
    await p.locator("form input[name=value]").fill("Restart test");
    await p.keyboard.press("Enter");
    await click("New note");
    await p
      .locator(".canvas:visible textarea[aria-label=Note]")
      .fill("Persistence check");
    const header = p.locator(".canvas:visible .window header");
    const box = await header.boundingBox();
    await p.mouse.move(box.x + 160, box.y + 16);
    await p.mouse.down();
    await p.mouse.move(box.x + 190, box.y + 52, { steps: 12 });
    await p.mouse.up();
    const grip = await p.locator(".canvas:visible .window .grip").boundingBox();
    await p.mouse.move(grip.x + 10, grip.y + 10);
    await p.mouse.down();
    await p.mouse.move(grip.x + 50, grip.y + 36, { steps: 10 });
    await p.mouse.up();
    await wait(400);
    const before = JSON.parse(
      fs.readFileSync(path.join(profile, "workspace.json")),
    );
    assert.equal(before.spaces.length, 2);
    assert.equal(before.spaces[1].panels[0].w, 660);
    assert.equal(before.spaces[1].panels[0].x, 120);
    await app.close();
    await start();
    assert.equal(
      await p.locator(".canvas:visible textarea[aria-label=Note]").inputValue(),
      "Persistence check",
    );
    assert.equal(await p.locator(".window i.running").count(), 0);
    assert.equal(await p.locator(".Light").count(), 1);
    assert.equal(
      await p
        .locator(".canvas:visible .window")
        .evaluate((el) => el.style.left),
      "120px",
    );
    assert.equal(
      await p
        .locator(".canvas:visible .window")
        .evaluate((el) => el.style.width),
      "660px",
    );
    await click("Personal");
    await nav("Agents");
    await p.getByRole("button", { name: "Pia", exact: true }).waitFor();
    await click("Studio");
    await p.getByTitle("Edit Pia").click();
    await p.locator("input[name=agent]").fill("Lead");
    await p.getByLabel("Agent type").selectOption("manager");
    await click("Save changes");
    await click("New agent");
    await p.locator("input[name=agent]").fill("Relay");
    await p.locator("input[name=role]").fill("Editor");
    await p.locator("select[name=manager]").selectOption({ label: "Lead" });
    await click("Register");
    await p.getByTitle("Run Lead").click();
    await p
      .locator("textarea[aria-label=Task]")
      .fill("Lina must deliver by Friday. Missing proof blocks release.");
    await click("Run task");
    const checkResult = async () =>
      await p
        .locator(".jobResult")
        .filter({ hasText: "Friday" })
        .first()
        .waitFor();
    await checkResult();
    await app.close();
    await start();

    await nav("Agents");
    await click("Runs");
    await checkResult();
    await click("Studio");
    await p.evaluate(() => {
      window.confirm = () => true;
    });
    await p.getByTitle("Delete Lead").click();
    await p.getByTitle("Edit Relay").click();
    assert.equal(await p.locator("select[name=manager]").inputValue(), "");
    assert.equal(await p.getByTitle("Edit Lead").count(), 0);
    assert.deepEqual(errors, []);
    console.log("Restart and agent CRUD passed");
  } finally {
    if (app) await app.close();
  }
})();
