import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clipboard,
  FilePlus2,
  Layers3,
  Loader2,
  Search
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

export default function ChatPage({
  documents,
  isLoading,
  knowledgeBases,
  selectedBase,
  onSelectBase,
  onOpenDocuments,
  onSearchProcedures,
  onOpenProcedure
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [procedures, setProcedures] = useState([]);
  const [selectedProcedure, setSelectedProcedure] = useState(null);
  const [selectedModule, setSelectedModule] = useState("Todos");
  const [isSearching, setIsSearching] = useState(false);
  const [isOpening, setIsOpening] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const documentCounts = useMemo(() => {
    return documents.reduce((accumulator, document) => {
      const key = normalizeCategory(document.category || "Geral");
      accumulator[key] = (accumulator[key] || 0) + 1;
      return accumulator;
    }, {});
  }, [documents]);

  const modules = useMemo(() => {
    const found = procedures.map((procedure) => procedure.module || "Geral");
    return ["Todos", ...Array.from(new Set(found)).sort((a, b) => a.localeCompare(b, "pt-BR"))];
  }, [procedures]);

  const visibleProcedures = useMemo(() => {
    if (selectedModule === "Todos") return procedures;
    return procedures.filter((procedure) => (procedure.module || "Geral") === selectedModule);
  }, [procedures, selectedModule]);

  const loadProcedures = useCallback(
    async (term = searchTerm) => {
      if (!selectedBase) {
        setProcedures([]);
        setSelectedProcedure(null);
        return;
      }

      setIsSearching(true);
      setError("");
      try {
        const result = await onSearchProcedures(selectedBase, term);
        setProcedures(result);
        setSelectedModule("Todos");
      } catch (requestError) {
        setError(requestError.message || "Nao foi possivel carregar os procedimentos.");
      } finally {
        setIsSearching(false);
      }
    },
    [onSearchProcedures, searchTerm, selectedBase]
  );

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      loadProcedures(searchTerm);
    }, 220);

    return () => window.clearTimeout(timeout);
  }, [loadProcedures, searchTerm]);

  async function handleOpen(procedure) {
    setIsOpening(true);
    setError("");
    setFeedback("");
    try {
      const result = await onOpenProcedure(procedure.id, selectedBase);
      setSelectedProcedure(result);
    } catch (requestError) {
      setError(requestError.message || "Nao foi possivel abrir o procedimento.");
    } finally {
      setIsOpening(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    loadProcedures(searchTerm);
  }

  function handleCopy() {
    if (!selectedProcedure?.answer) return;
    navigator.clipboard?.writeText(selectedProcedure.answer);
    setFeedback("Procedimento copiado.");
  }

  return (
    <section className="min-h-0 flex-1 overflow-y-auto px-8 py-6">
      <div className="mx-auto grid max-w-6xl gap-5">
        <KnowledgeBaseSelector
          bases={knowledgeBases}
          selectedBase={selectedBase}
          documentCounts={documentCounts}
          onSelectBase={(base) => {
            setSearchTerm("");
            setSelectedProcedure(null);
            onSelectBase(base);
          }}
        />

        {!selectedBase ? (
          <EmptyState documentsCount={documents.length} onOpenDocuments={onOpenDocuments} />
        ) : (
          <div className="grid min-h-[520px] grid-cols-1 gap-5 lg:grid-cols-[380px_1fr]">
            <aside className="min-h-0 rounded-lg border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 p-4">
                <form onSubmit={handleSubmit} className="relative">
                  <Search
                    size={18}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder={`Buscar rotina em ${selectedBase}...`}
                    className="h-11 w-full rounded-md border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm outline-none transition focus:border-support-500 focus:bg-white"
                  />
                </form>
                <div className="mt-3 flex flex-wrap gap-2">
                  {modules.map((module) => (
                    <button
                      key={module}
                      type="button"
                      onClick={() => setSelectedModule(module)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                        selectedModule === module
                          ? "bg-support-600 text-white"
                          : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {module}
                    </button>
                  ))}
                </div>
              </div>

              <div className="max-h-[590px] overflow-y-auto p-3">
                {isLoading || isSearching ? (
                  <InlineState icon={Loader2} text="Carregando procedimentos..." spin />
                ) : visibleProcedures.length === 0 ? (
                  <InlineState icon={AlertCircle} text="Nenhum procedimento encontrado nesta busca." />
                ) : (
                  <div className="space-y-2">
                    {visibleProcedures.map((procedure) => (
                      <ProcedureCard
                        key={procedure.id}
                        procedure={procedure}
                        isSelected={selectedProcedure?.procedure?.id === procedure.id}
                        onClick={() => handleOpen(procedure)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </aside>

            <main className="min-h-0 rounded-lg border border-slate-200 bg-white shadow-sm">
              {error ? (
                <div className="border-b border-red-200 bg-red-50 px-5 py-3 text-sm font-medium text-red-700">
                  {error}
                </div>
              ) : null}

              {selectedProcedure ? (
                <ProcedureViewer
                  result={selectedProcedure}
                  isOpening={isOpening}
                  feedback={feedback}
                  onCopy={handleCopy}
                />
              ) : (
                <ProcedurePlaceholder
                  selectedBase={selectedBase}
                  documentsCount={documentCounts[selectedBase] || 0}
                  onOpenDocuments={onOpenDocuments}
                />
              )}
            </main>
          </div>
        )}
      </div>
    </section>
  );
}

function KnowledgeBaseSelector({ bases, selectedBase, documentCounts, onSelectBase }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <p className="mb-3 text-sm font-semibold text-slate-800">Escolha a base de conhecimento</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {bases.map((base) => {
          const isSelected = selectedBase === base;
          return (
            <button
              key={base}
              type="button"
              onClick={() => onSelectBase(base)}
              className={`rounded-md border px-3 py-3 text-left transition ${
                isSelected
                  ? "border-support-600 bg-support-50 text-support-700"
                  : "border-slate-200 bg-white text-slate-700 hover:border-support-200 hover:bg-slate-50"
              }`}
            >
              <span className="block text-sm font-bold">{base}</span>
              <span className="mt-1 block text-xs text-slate-500">
                {documentCounts[base] || 0} documento(s)
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ProcedureCard({ procedure, isSelected, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-md border p-3 text-left transition ${
        isSelected
          ? "border-support-500 bg-support-50"
          : "border-slate-200 bg-white hover:border-support-200 hover:bg-slate-50"
      }`}
    >
      <div className="mb-2 flex items-center gap-2">
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
          {procedure.module || "Geral"}
        </span>
      </div>
      <h3 className="text-sm font-semibold leading-5 text-slate-950">{procedure.title}</h3>
      <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-600">{procedure.summary}</p>
    </button>
  );
}

function ProcedureViewer({ result, isOpening, feedback, onCopy }) {
  return (
    <div className="flex min-h-[520px] flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-5">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-support-700">
            <BookOpen size={15} />
            {result.procedure?.module || "Procedimento"}
          </div>
          <h2 className="text-xl font-semibold tracking-normal text-slate-950">
            {result.procedure?.title || "Procedimento"}
          </h2>
        </div>
        <button
          type="button"
          onClick={onCopy}
          className="inline-flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <Clipboard size={16} />
          Copiar
        </button>
      </div>

      {feedback ? (
        <div className="mx-6 mt-4 flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">
          <CheckCircle2 size={16} />
          {feedback}
        </div>
      ) : null}

      <div className="flex-1 px-6 py-5">
        {isOpening ? (
          <InlineState icon={Loader2} text="Abrindo procedimento..." spin />
        ) : (
          <pre className="whitespace-pre-wrap rounded-md bg-slate-50 p-5 text-sm leading-7 text-slate-900">
            {result.answer}
          </pre>
        )}
      </div>
    </div>
  );
}

function ProcedurePlaceholder({ selectedBase, documentsCount, onOpenDocuments }) {
  return (
    <div className="grid min-h-[520px] place-items-center p-8 text-center">
      <div className="max-w-md">
        <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-md bg-support-50 text-support-700">
          <Layers3 size={24} />
        </div>
        <h2 className="text-xl font-semibold tracking-normal">Selecione um procedimento</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          A consulta esta limitada a {selectedBase}. Use a busca ou escolha uma rotina da lista.
        </p>
        {documentsCount === 0 ? (
          <button
            type="button"
            onClick={onOpenDocuments}
            className="mt-5 inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700"
          >
            <FilePlus2 size={17} />
            Importar documentos
          </button>
        ) : null}
      </div>
    </div>
  );
}

function EmptyState({ documentsCount, onOpenDocuments }) {
  return (
    <div className="grid min-h-[500px] place-items-center rounded-lg border border-slate-200 bg-white p-8 text-center shadow-sm">
      <div className="max-w-lg">
        <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-md bg-support-600 text-white">
          <Search size={26} />
        </div>
        <h2 className="text-2xl font-semibold tracking-normal">Central de procedimentos</h2>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Escolha IDFACE, IDFLEX, IDCLASS ou RHID para consultar rotinas tecnicas.
          {documentsCount === 0 ? " Comece importando os arquivos da base." : ""}
        </p>
        {documentsCount === 0 ? (
          <button
            type="button"
            onClick={onOpenDocuments}
            className="mt-6 inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700"
          >
            <FilePlus2 size={17} />
            Importar documentos
          </button>
        ) : null}
      </div>
    </div>
  );
}

function InlineState({ icon: Icon, text, spin = false }) {
  return (
    <div className="flex items-center gap-3 rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
      <Icon size={18} className={spin ? "animate-spin text-support-600" : "text-slate-500"} />
      {text}
    </div>
  );
}

function normalizeCategory(category) {
  return String(category || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "")
    .toUpperCase();
}
