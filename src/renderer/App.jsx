import { useCallback, useEffect, useMemo, useState } from "react";
import { Bot, Database, FileText, MessageSquare, Trash2 } from "lucide-react";
import ChatPage from "../pages/ChatPage.jsx";
import DocumentsPage from "../pages/DocumentsPage.jsx";
import Sidebar from "../components/Sidebar.jsx";

const api = window.supportBot;
const KNOWLEDGE_BASES = ["IDFACE", "IDFLEX", "IDCLASS", "RHID"];

export default function App() {
  const [activePage, setActivePage] = useState("chat");
  const [selectedBase, setSelectedBase] = useState("");
  const [documents, setDocuments] = useState([]);
  const [history, setHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [appError, setAppError] = useState("");

  const loadData = useCallback(async () => {
    if (!api) {
      setAppError(
        "A ponte local do Electron nao foi carregada. Abra o app com npm.cmd run dev, nao pelo navegador."
      );
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const [documentsData, historyData] = await Promise.all([
        api.listDocuments(),
        api.listHistory()
      ]);
      setDocuments(documentsData);
      setHistory(historyData);
      setAppError("");
    } catch (error) {
      setAppError(error.message || "Nao foi possivel carregar os dados locais.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const navigation = useMemo(
    () => [
      { id: "chat", label: "Consulta", icon: MessageSquare },
      { id: "documents", label: "Documentos", icon: FileText }
    ],
    []
  );

  async function handleAsk(question, category, searchQuestion = question) {
    const result = await api.askQuestion(searchQuestion, category);
    const entry = {
      id: crypto.randomUUID(),
      category,
      question,
      answer: result.answer,
      sources: result.sources,
      snippets: result.snippets,
      suggestions: result.suggestions || [],
      created_at: new Date().toISOString()
    };
    setHistory((current) => [...current, entry]);
    return result;
  }

  async function handleSearchProcedures(category, searchTerm) {
    if (!api) {
      throw new Error("Abra o aplicativo pela janela Electron para consultar procedimentos.");
    }

    return api.searchProcedures(category, searchTerm);
  }

  async function handleOpenProcedure(id, category) {
    if (!api) {
      throw new Error("Abra o aplicativo pela janela Electron para abrir procedimentos.");
    }

    return api.getProcedure(id, category);
  }

  async function handleImportDocuments(category) {
    if (!api) {
      throw new Error("Abra o aplicativo pela janela Electron para importar arquivos.");
    }

    setStatus("");
    const result = await api.importDocuments(category);
    await loadData();

    const importedCount = result.imported.length;
    const errorCount = result.errors.length;
    if (importedCount || errorCount) {
      setStatus(`${importedCount} importado(s), ${errorCount} com erro.`);
    }
    return result;
  }

  async function handleImportFolder(category) {
    if (!api) {
      throw new Error("Abra o aplicativo pela janela Electron para importar pastas.");
    }

    setStatus("");
    const result = await api.importFolder(category);
    await loadData();

    const importedCount = result.imported.length;
    const errorCount = result.errors.length;
    if (importedCount || errorCount) {
      setStatus(`${importedCount} importado(s) da pasta, ${errorCount} com erro.`);
    }
    return result;
  }

  async function handleDeleteDocument(id) {
    if (!api) {
      throw new Error("Abra o aplicativo pela janela Electron para remover documentos.");
    }

    await api.deleteDocument(id);
    await loadData();
    setStatus("Documento removido da base local.");
  }

  async function handleClearHistory() {
    await api.clearHistory();
    setHistory([]);
  }

  return (
    <div className="min-h-screen bg-slate-100 text-ink">
      <div className="flex min-h-screen">
        <Sidebar
          appName="SupportBot Local"
          activePage={activePage}
          navigation={navigation}
          onNavigate={setActivePage}
          stats={[
            { label: "Documentos", value: documents.length, icon: Database },
            { label: "Consultas", value: history.length, icon: Bot }
          ]}
        />

        <main className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between border-b border-slate-200 bg-white px-8 py-4">
            <div>
              <p className="text-sm font-medium text-support-700">Suporte tecnico offline</p>
              <h1 className="text-2xl font-semibold tracking-normal">
                {activePage === "chat" ? "Central de procedimentos" : "Base de conhecimento"}
              </h1>
            </div>
            {activePage === "chat" && history.length > 0 ? (
              <button
                type="button"
                onClick={handleClearHistory}
                className="inline-flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 size={16} />
                Limpar historico
              </button>
            ) : null}
          </header>

          {appError ? (
            <div className="border-b border-red-200 bg-red-50 px-8 py-3 text-sm font-medium text-red-700">
              {appError}
            </div>
          ) : null}

          {activePage === "chat" ? (
            <ChatPage
              documents={documents}
              history={history}
              isLoading={isLoading}
              knowledgeBases={KNOWLEDGE_BASES}
              selectedBase={selectedBase}
              onSelectBase={setSelectedBase}
              onAsk={handleAsk}
              onSearchProcedures={handleSearchProcedures}
              onOpenProcedure={handleOpenProcedure}
              onOpenDocuments={() => setActivePage("documents")}
            />
          ) : (
            <DocumentsPage
              documents={documents}
              isLoading={isLoading}
              status={status}
              onImport={handleImportDocuments}
              onImportFolder={handleImportFolder}
              onDeleteDocument={handleDeleteDocument}
            />
          )}
        </main>
      </div>
    </div>
  );
}
