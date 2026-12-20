const {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  session,
  Menu,
} = require("electron");
const os = require("node:os");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { requireSubscription } = require("./subscriptions.cjs");
const { sessions, store, providers, terminalEnv } = require("./runtime.cjs");
const brand = require("./brand.json");
app.setName(brand.product);
const profile =
  process.env.PERSONAL_OS_TEST_DIR ||
  path.join(app.getPath("appData"), brand.product);
app.setPath("userData", profile);
const entry = path.join(__dirname, "../dist/index.html");
let win;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => win?.show());
  app.whenReady().then(() => {
    const storage = store(profile);
    const pty = sessions(
      storage,
      (event) => {
        if (win && !win.isDestroyed()) win.webContents.send("terminal", event);
      },
      Boolean(process.env.PERSONAL_OS_TEST_DIR),
    );
    session.defaultSession.setPermissionRequestHandler((_wc, _perm, callback) =>
      callback(false),
    );
    session.defaultSession.setPermissionCheckHandler(() => false);
    session.defaultSession.on("will-download", (e) => e.preventDefault());
    session.defaultSession.webRequest.onBeforeRequest((details, respond) =>
      respond({
        cancel: !["file:", "blob:", "data:", "devtools:"].includes(
          new URL(details.url).protocol,
        ),
      }),
    );
    session.defaultSession.webRequest.onHeadersReceived((details, respond) =>
      respond({
        responseHeaders: {
          ...details.responseHeaders,
          "Content-Security-Policy": [
            "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' blob: data:; base-uri 'none'; frame-src 'none'; form-action 'none'",
          ],
        },
      }),
    );
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        { role: "appMenu" },
        { role: "editMenu" },
        { role: "windowMenu" },
      ]),
    );
    win = new BrowserWindow({
      width: 1440,
      height: 900,
      minWidth: 950,
      minHeight: 620,
      titleBarStyle: "hiddenInset",
      trafficLightPosition: { x: 14, y: 14 },
      vibrancy: "under-window",
      webPreferences: {
        preload: path.join(__dirname, "preload.cjs"),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webviewTag: false,
      },
    });
    const project = require("./project.cjs").createProject({ win, dialog });
    win.webContents.on("did-start-loading", () => project.clear());
    win.webContents.on("render-process-gone", () => project.clear());
    const inference = require("./inference.cjs").createInference({
      profile,
      win,
      onModeChange: (next) => {
        stopAgents();
        if (next === "local") pty.stopProviders();
      },
    });
    const unavailable = () => {
      throw Error("Library could not open. Your data is unchanged.");
    };
    let library = { libraryRead: unavailable, libraryWrite: unavailable };
    try {
      const { close, ...methods } = require("./library.cjs").library(
        profile,
        require("electron").safeStorage,
      );
      library = methods;
      app.once("will-quit", close);
    } catch {
      console.error(
        "Personal library unavailable. Other modules remain accessible.",
      );
    }
    const { stopAll: stopAgents, ...agentBridge } =
      require("./provider.cjs").agents({
        getFile: (provider = "codex") => storage.tools()[provider],
        mode: inference.mode,
        async agentPrompt({ provider, file, prompt }) {
          if (inference.mode() === "local") return false;
          const pages = prompt.match(/[\s\S]{1,720}/gu) || [];
          for (const [i, page] of pages.entries()) {
            const { response } = await dialog.showMessageBox(win, {
              type: "question",
              message:
                "Share with " +
                provider +
                "? " +
                (i + 1) +
                " / " +
                pages.length,
              detail:
                file +
                "\nThis request uses your subscription and any enabled extra usage. Review the text before sending.\n\n" +
                page,
              buttons: [
                "Cancel",
                i === pages.length - 1 ? "Allow once" : "Review next",
              ],
              defaultId: 0,
              cancelId: 0,
            });
            if (
              response !== 1 ||
              inference.mode() === "local" ||
              storage.tools()[provider] !== file
            )
              return false;
          }
          return pages.length > 0;
        },
        async confirm({ provider, count, goal, model, file }) {
          const source =
            provider !== "ollama"
              ? (provider === "claude" ? "Claude Code" : "Codex") +
                " CLI: " +
                file +
                "\nUses your subscription and any enabled extra usage. Only proceed if you trust this executable."
              : "Ollama: " +
                model +
                " on 127.0.0.1:11434\nOnly proceed if you trust this local service and model.";
          const { response } = await dialog.showMessageBox(win, {
            type: "question",
            message: "Allow up to " + count + " agent calls for this run?",
            detail:
              source +
              "\n\nThe goal, agent instructions and intermediate answers will be shared with the provider. Avoid secrets.\n\nGoal preview: " +
              goal,
            buttons: ["Cancel", "Run agents"],
            defaultId: 0,
            cancelId: 0,
          });
          return response === 1;
        },
      });
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.webContents.on("will-navigate", (e) => e.preventDefault());
    win.webContents.on("render-process-gone", () => pty.stopAll());
    win.webContents.on("did-start-loading", stopAgents);
    win.webContents.on("render-process-gone", stopAgents);
    win.on("closed", stopAgents);
    app.on("before-quit", stopAgents);
    for (const event of ["did-start-loading", "render-process-gone"])
      win.webContents.on(event, () => inference.stop());
    app.on("before-quit", () => inference.stop());
    const handlers = {
      ...project.bridge,
      ...inference.bridge,
      ...library,
      pickDocuments: (folder) =>
        require("./documents.cjs").pickDocuments(win, folder === true),
      ...agentBridge,
      isRepo: (dir) => fs.existsSync(path.join(storage.directory(dir), ".git")),
      load: storage.load,
      revoke: () => {
        stopAgents();
        inference.stop();
        pty.stopProviders();
        project.clear();
        storage.revoke();
      },
      save: storage.save,
      info: () => ({
        name: "This Mac",
        arch: os.arch(),
        platform: os.platform(),
        memory: os.totalmem(),
        cpus: os.cpus().length,
        folders: storage.folders(),
        tools: storage.tools(),
        home: os.homedir(),
      }),
      async exportFile(data) {
        if (typeof data !== "string" || data.length > 16 * 1024 * 1024)
          throw new Error("Invalid export");
        const isJson = ["[", "{"].includes(data.trimStart()[0]);
        const ext = isJson ? "json" : "csv";
        if (isJson) JSON.parse(data);
        const { filePath, canceled } = await dialog.showSaveDialog(win, {
          title: "Export a plaintext copy",
          defaultPath: brand.product + "." + ext,
          filters: [{ name: "Export", extensions: [ext] }],
        });
        if (canceled || !filePath) return;
        if (path.extname(filePath).toLowerCase() !== "." + ext)
          throw new Error("Unexpected extension");
        await fs.promises.writeFile(filePath, data, {
          mode: 0o600,
          flag:
            fs.constants.O_CREAT |
            fs.constants.O_WRONLY |
            fs.constants.O_TRUNC |
            fs.constants.O_NOFOLLOW,
        });
      },
      async folder() {
        const { filePaths } = await dialog.showOpenDialog(win, {
          properties: ["openDirectory"],
        });
        return filePaths.length ? storage.grant(filePaths[0]) : null;
      },
      async pickTool(kind) {
        if (!providers.includes(kind)) return null;
        const { filePaths } = await dialog.showOpenDialog(win, {
          title: "Choose trusted " + kind + " executable",
          properties: ["openFile"],
        });
        return filePaths.length ? storage.grant(filePaths[0], kind) : null;
      },
      async start(id, kind, cwd, cols, rows) {
        try {
          if (providers.includes(kind)) {
            if (inference.mode() === "local")
              return "External CLI blocked in Local mode. Enable Local + subscriptions in Models first.";
            const file = storage.tools()[kind];
            if (!file)
              return "CLI unavailable. Choose its executable in Settings.";
            const { response } = await dialog.showMessageBox(win, {
              type: "question",
              message: "Launch " + kind + "?",
              detail:
                file +
                "\nDirectory: " +
                storage.directory(cwd) +
                "\nUse your existing subscription. The CLI can access project files and send data to your provider. Extra usage settings on your plan still apply.",
              buttons: ["Cancel", "Launch"],
              defaultId: 0,
              cancelId: 0,
            });
            if (
              inference.mode() === "local" ||
              response !== 1 ||
              file !== storage.tools()[kind]
            )
              return "Launch canceled";
            try {
              await requireSubscription(
                file,
                kind,
                storage.directory(cwd),
                terminalEnv(file, storage),
              );
            } catch (e) {
              return e.message;
            }
            if (
              inference.mode() !== "subscriptions" ||
              file !== storage.tools()[kind]
            )
              return "Launch canceled";
          }
          pty.start(id, kind, cwd, cols, rows);
          return null;
        } catch {
          return "Unable to start. Check the workspace directory, executable and session limit.";
        }
      },
      input: pty.input,
      resize: pty.resize,
      stop: pty.stop,
      stopAll: () => {
        stopAgents();
        inference.stop();
        pty.stopAll();
      },
      ack: pty.ack,
    };
    for (const [key, fn] of Object.entries(handlers))
      ipcMain.handle(key, (e, ...args) => {
        if (
          e.sender !== win.webContents ||
          e.senderFrame !== win.webContents.mainFrame ||
          e.senderFrame.url !== pathToFileURL(entry).href
        )
          throw new Error("Denied");
        return fn(...args);
      });
    win.on("closed", () => {
      pty.stopAll();
      app.quit();
    });
    let shuttingDown = false;
    app.on("before-quit", (event) => {
      if (!pty.count) return;
      event.preventDefault();
      if (shuttingDown) return;
      shuttingDown = true;
      pty.stopAll();
      // Allow SIGHUP to finish, including the bounded SIGKILL fallback.
      const deadline = Date.now() + 1700;
      const timer = setInterval(() => {
        if (!pty.count || Date.now() > deadline) {
          clearInterval(timer);
          app.exit(0);
        }
      }, 50);
    });
    win.loadFile(entry);
  });
}
