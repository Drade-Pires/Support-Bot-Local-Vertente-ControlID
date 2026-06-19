import { ShieldCheck } from "lucide-react";

export default function Sidebar({ appName, activePage, navigation, onNavigate, stats }) {
  return (
    <aside className="flex w-72 flex-col border-r border-slate-200 bg-white px-5 py-5">
      <div className="mb-8 flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-md bg-support-600 text-white">
          <ShieldCheck size={23} />
        </div>
        <div>
          <h2 className="text-lg font-semibold tracking-normal">{appName}</h2>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500">
            Offline
          </p>
        </div>
      </div>

      <nav className="space-y-1">
        {navigation.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm font-medium transition ${
                isActive
                  ? "bg-support-50 text-support-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon size={18} />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="mt-auto space-y-3 rounded-md border border-slate-200 bg-slate-50 p-4">
        {stats.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <Icon size={16} />
                {item.label}
              </div>
              <span className="rounded-md bg-white px-2 py-1 text-sm font-semibold text-slate-900">
                {item.value}
              </span>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
