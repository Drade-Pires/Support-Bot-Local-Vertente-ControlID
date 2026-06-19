import electron from "electron";
import path from "node:path";
import { fileURLToPath } from "node:url";
import isDev from "electron-is-dev";
import { createDatabase } from "../database/database.js";
import { createDocumentService } from "../services/documentService.js";
import { createSearchService } from "../services/searchService.js";

const { app, BrowserWindow, dialog, ipcMain } = electron;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;
let database;
let documentService;
let searchService;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 940,
    minHeight: 640,
    title: "SupportBot Local",
    backgroundColor: "#f6f8fb",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, "../../dist/renderer/index.html"));
  }
}

function registerIpcHandlers() {
  ipcMain.handle("documents:list", () => documentService.listDocuments());

  ipcMain.handle("documents:delete", async (_event, id) => {
    const documentId = Number(id);
    if (!Number.isInteger(documentId) || documentId <= 0) {
      throw new Error("Documento invalido.");
    }

    const result = documentService.deleteDocument(documentId);
    searchService.invalidate();
    return result;
  });

  ipcMain.handle("documents:import", async (_event, category) => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: "Importar documentos técnicos",
      properties: ["openFile", "multiSelections"],
      filters: [
        { name: "Documentos", extensions: ["pdf", "txt"] },
        { name: "PDF", extensions: ["pdf"] },
        { name: "Texto", extensions: ["txt"] }
      ]
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { imported: [], errors: [] };
    }

    const importResult = await documentService.importDocuments(result.filePaths, category);
    searchService.invalidate();
    return importResult;
  });

  ipcMain.handle("documents:import-folder", async (_event, category) => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: "Importar pasta de documentos",
      properties: ["openDirectory"]
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { imported: [], errors: [] };
    }

    const importResult = await documentService.importFolder(result.filePaths[0], category);
    searchService.invalidate();
    return importResult;
  });

  ipcMain.handle("knowledge:search", async (_event, category, searchTerm) => {
    const cleanCategory = String(category || "").trim();
    const cleanSearchTerm = String(searchTerm || "").trim();
    if (!cleanCategory) {
      return [];
    }

    return searchService.listProcedures(cleanCategory, cleanSearchTerm);
  });

  ipcMain.handle("knowledge:get", async (_event, id, category) => {
    const cleanCategory = String(category || "").trim();
    if (!cleanCategory) {
      throw new Error("Selecione IDFACE, IDFLEX, IDCLASS ou RHID antes de abrir.");
    }

    return searchService.getProcedure(id, cleanCategory);
  });

  ipcMain.handle("chat:ask", async (_event, question, category) => {
    const cleanQuestion = String(question || "").trim();
    const cleanCategory = String(category || "").trim();
    if (!cleanQuestion) {
      throw new Error("Digite uma pergunta antes de buscar.");
    }
    if (!cleanCategory) {
      throw new Error("Selecione IDFACE, IDFLEX, IDCLASS ou RHID antes de perguntar.");
    }

    const result = searchService.answerQuestion(cleanQuestion, cleanCategory);
    database.saveQuestion({
      question: cleanQuestion,
      answer: result.answer,
      sources: JSON.stringify(result.sources),
      category: cleanCategory
    });

    return result;
  });

  ipcMain.handle("history:list", () => database.listQuestions());
  ipcMain.handle("history:clear", () => database.clearQuestions());
}

app.whenReady().then(async () => {
  const dbPath = path.join(app.getPath("userData"), "supportbot-local.sqlite");
  database = await createDatabase(dbPath, process.resourcesPath);
  documentService = createDocumentService(database);
  searchService = createSearchService(database);

  registerIpcHandlers();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
