const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("supportBot", {
  listDocuments: () => ipcRenderer.invoke("documents:list"),
  importDocuments: (category) => ipcRenderer.invoke("documents:import", category),
  importFolder: (category) => ipcRenderer.invoke("documents:import-folder", category),
  deleteDocument: (id) => ipcRenderer.invoke("documents:delete", id),
  searchProcedures: (category, searchTerm) =>
    ipcRenderer.invoke("knowledge:search", category, searchTerm),
  getProcedure: (id, category) => ipcRenderer.invoke("knowledge:get", id, category),
  askQuestion: (question, category) => ipcRenderer.invoke("chat:ask", question, category),
  listHistory: () => ipcRenderer.invoke("history:list"),
  clearHistory: () => ipcRenderer.invoke("history:clear")
});
