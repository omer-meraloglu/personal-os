const { contextBridge, ipcRenderer } = require("electron");
const os = {};
for (const key of [
  "agentBegin",
  "agentEnd",
  "agentGenerate",
  "agentModels",
  "exportFile",
  "isRepo",
  "load",
  "revoke",
  "save",
  "folder",
  "pickTool",
  "info",
  "start",
  "input",
  "resize",
  "stop",
  "stopAll",
  "ack",
])
  os[key] = (...args) => ipcRenderer.invoke(key, ...args);
const listeners = new Map();
ipcRenderer.on("terminal", (_e, event) => listeners.get(event.id)?.(event));
os.subscribe = (id, listener) => {
  listeners.set(id, listener);
  return () => listeners.delete(id);
};
contextBridge.exposeInMainWorld("os", os);
