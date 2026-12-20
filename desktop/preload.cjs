const { contextBridge, ipcRenderer } = require("electron");
const os = {};
for (const key of [
  "aiRecommend",
  "projectPick",
  "projectReview",
  "projectExport",
  "libraryRead",
  "libraryWrite",
  "pickDocuments",
  "aiStatus",
  "aiGenerate",
  "aiCancel",
  "aiList",
  "aiConfigure",
  "aiImport",
  "aiManage",
  "aiClearLegacyKeys",
  "aiEmbed",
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
const streams = new Map();
ipcRenderer.on("aiDelta", (_e, id, delta) => streams.get(id)?.(delta));
os.onAI = (id, cb) => {
  streams.set(id, cb);
  return () => {
    streams.delete(id);
  };
};
const listeners = new Map();
ipcRenderer.on("terminal", (_e, event) => listeners.get(event.id)?.(event));
os.subscribe = (id, listener) => {
  listeners.set(id, listener);
  return () => listeners.delete(id);
};
contextBridge.exposeInMainWorld("os", os);
