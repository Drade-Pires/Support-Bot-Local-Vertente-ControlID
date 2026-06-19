import { FilePlus2, FileText, FolderPlus, HardDrive, Loader2, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";

const CATEGORY_PRESETS = ["IDFACE", "IDFLEX", "IDCLASS", "RHID"];

export default function DocumentsPage({
  documents,
  isLoading,
  status,
  onImport,
  onImportFolder,
  onDeleteDocument
}) {
  const [isImporting, setIsImporting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [errors, setErrors] = useState([]);
  const [category, setCategory] = useState("IDFACE");
  const [filterCategory, setFilterCategory] = useState("Todas");

  const categories = useMemo(() => {
    const existing = documents.map((document) => document.category || "Geral");
    return ["Todas", ...Array.from(new Set([...CATEGORY_PRESETS, ...existing]))];
  }, [documents]);

  const visibleDocuments = useMemo(() => {
    if (filterCategory === "Todas") return documents;
    return documents.filter((document) => (document.category || "Geral") === filterCategory);
  }, [documents, filterCategory]);

  async function handleImport() {
    setIsImporting(true);
    setErrors([]);
    try {
      const result = await onImport(category);
      setErrors(result.errors || []);
    } catch (error) {
      setErrors([
        {
          path: "Importação",
          message: error.message || "Não foi possível abrir a janela de seleção de arquivos."
        }
      ]);
    } finally {
      setIsImporting(false);
    }
  }

  async function handleImportFolder() {
    setIsImporting(true);
    setErrors([]);
    try {
      const result = await onImportFolder(category);
      setErrors(result.errors || []);
    } catch (error) {
      setErrors([
        {
          path: "Importacao de pasta",
          message: error.message || "Nao foi possivel abrir a janela de selecao de pasta."
        }
      ]);
    } finally {
      setIsImporting(false);
    }
  }

  async function handleDelete(document) {
    const confirmed = window.confirm(
      `Remover "${document.name}" da base local?\n\nO arquivo original nao sera apagado do computador.`
    );
    if (!confirmed) return;

    setDeletingId(document.id);
    setErrors([]);
    try {
      await onDeleteDocument(document.id);
    } catch (error) {
      setErrors([
        {
          path: document.name,
          message: error.message || "Nao foi possivel remover o documento."
        }
      ]);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="min-h-0 flex-1 overflow-y-auto px-8 py-7">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-normal">Documentos cadastrados</h2>
            <p className="mt-1 text-sm text-slate-600">
              PDFs e arquivos TXT ficam indexados localmente no SQLite.
            </p>
          </div>
          <div className="flex flex-wrap items-end justify-end gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                Base/Produto
              </span>
              <input
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                list="category-presets"
                placeholder="Ex: IdFace"
                className="h-10 w-44 rounded-md border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-support-500"
              />
              <datalist id="category-presets">
                {CATEGORY_PRESETS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </label>
            <button
              type="button"
              onClick={handleImport}
              disabled={isImporting}
              className="inline-flex items-center gap-2 rounded-md bg-support-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-support-700 disabled:cursor-wait disabled:bg-slate-400"
            >
              {isImporting ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <FilePlus2 size={17} />
              )}
              Importar arquivos
            </button>
            <button
              type="button"
              onClick={handleImportFolder}
              disabled={isImporting}
              className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-support-200 hover:bg-support-50 hover:text-support-700 disabled:cursor-wait disabled:bg-slate-100"
            >
              {isImporting ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <FolderPlus size={17} />
              )}
              Importar pasta
            </button>
          </div>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilterCategory(item)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                filterCategory === item
                  ? "bg-support-600 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        {status ? (
          <div className="mb-4 rounded-md border border-support-100 bg-support-50 px-4 py-3 text-sm font-medium text-support-700">
            {status}
          </div>
        ) : null}

        {errors.length > 0 ? (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errors.map((error) => (
              <p key={error.path}>
                {error.path}: {error.message}
              </p>
            ))}
          </div>
        ) : null}

        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-soft">
          {isLoading ? (
            <div className="flex items-center gap-3 p-6 text-sm text-slate-600">
              <Loader2 size={18} className="animate-spin" />
              Carregando documentos...
            </div>
          ) : documents.length === 0 ? (
            <EmptyDocuments />
          ) : visibleDocuments.length === 0 ? (
            <div className="p-6 text-sm text-slate-600">
              Nenhum documento encontrado nesta base.
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {visibleDocuments.map((document) => (
                <li key={document.id} className="flex items-start gap-4 px-5 py-4">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-slate-100 text-support-700">
                    <FileText size={19} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">{document.name}</p>
                      <span className="rounded-md bg-support-50 px-2 py-0.5 text-xs font-semibold text-support-700">
                        {document.category || "Geral"}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-500">{document.path}</p>
                  </div>
                  <time className="shrink-0 text-xs text-slate-500">
                    {formatDate(document.created_at)}
                  </time>
                  <button
                    type="button"
                    onClick={() => handleDelete(document)}
                    disabled={deletingId === document.id}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-slate-200 text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:cursor-wait disabled:opacity-60"
                    aria-label={`Remover ${document.name}`}
                    title="Remover da base local"
                  >
                    {deletingId === document.id ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Trash2 size={16} />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

function EmptyDocuments() {
  return (
    <div className="grid min-h-[320px] place-items-center p-8 text-center">
      <div>
        <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-md bg-slate-100 text-slate-700">
          <HardDrive size={23} />
        </div>
        <h3 className="text-lg font-semibold tracking-normal">Nenhum documento importado</h3>
        <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">
          Importe manuais, procedimentos e documentos técnicos em PDF ou TXT para ativar a busca
          local.
        </p>
      </div>
    </div>
  );
}

function formatDate(value) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
}
