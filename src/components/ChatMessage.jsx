import { Bot, UserRound } from "lucide-react";

export default function ChatMessage({ type, text }) {
  const isUser = type === "user";

  return (
    <article className={`flex gap-4 ${isUser ? "justify-end" : "justify-start"}`}>
      {!isUser ? <Avatar icon={Bot} tone="bot" /> : null}
      <div
        className={`max-w-[78%] rounded-lg px-5 py-4 shadow-sm ${
          isUser
            ? "bg-support-600 text-white"
            : "border border-slate-200 bg-white text-slate-900"
        }`}
      >
        <p className="whitespace-pre-wrap text-sm leading-6">{text}</p>
      </div>
      {isUser ? <Avatar icon={UserRound} tone="user" /> : null}
    </article>
  );
}

function Avatar({ icon: Icon, tone }) {
  return (
    <div
      className={`mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-md ${
        tone === "bot" ? "bg-slate-900 text-white" : "bg-support-100 text-support-700"
      }`}
    >
      <Icon size={18} />
    </div>
  );
}
