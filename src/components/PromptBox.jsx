import { SendHorizontal } from "lucide-react";
import { useState } from "react";

export default function PromptBox({ disabled, placeholder, onSubmit }) {
  const [value, setValue] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    const question = value.trim();
    if (!question) return;
    setValue("");
    await onSubmit(question);
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form.requestSubmit();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="border-t border-slate-200 bg-white p-4">
      <div className="mx-auto flex max-w-4xl items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2 shadow-sm focus-within:border-support-500 focus-within:bg-white">
        <textarea
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          rows={2}
          placeholder={placeholder || "Digite uma duvida tecnica sobre os documentos importados..."}
          className="max-h-36 min-h-12 flex-1 resize-none bg-transparent px-2 py-2 text-sm leading-6 outline-none placeholder:text-slate-400 disabled:cursor-not-allowed"
        />
        <button
          type="submit"
          disabled={disabled || !value.trim()}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-support-600 text-white transition hover:bg-support-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          aria-label="Enviar pergunta"
          title="Enviar pergunta"
        >
          <SendHorizontal size={18} />
        </button>
      </div>
    </form>
  );
}
