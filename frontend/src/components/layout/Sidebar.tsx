
import {
  Activity,
  BarChart3,
  BrainCircuit,
  Database,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  Lightbulb,
} from "lucide-react";

interface SidebarProps {
  activePage: string;
  onNavigate: (page: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

const navigation = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Data Intelligence", icon: Database },
  { name: "Customer 360", icon: Users },
  { name: "Churn Predictions", icon: BrainCircuit },
  { name: "Explainability Studio", icon: Lightbulb },
  { name: "Retention Studio", icon: Sparkles },
  { name: "Model Observatory", icon: Activity },
  { name: "Analytics", icon: BarChart3 },
];

function Sidebar({
  activePage,
  onNavigate,
  isOpen,
  onClose,
}: SidebarProps) {
  const navigateTo = (page: string) => {
    onNavigate(page);
    onClose();
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 md:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-white/[0.07] bg-[#0C1019] transition-transform duration-300 md:static md:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* BRAND */}
        <div className="flex h-[76px] items-center justify-between border-b border-white/[0.07] px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
              <Activity size={21} />
            </div>

            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">
                Churn<span className="text-indigo-400">IQ</span>
              </h1>

              <p className="text-[10px] tracking-[0.18em] text-slate-500">
                CUSTOMER INTELLIGENCE
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 md:hidden"
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        {/* NAVIGATION */}
        <div className="px-4 pt-7">
          <p className="mb-3 px-3 text-[10px] font-semibold tracking-[0.18em] text-slate-500">
            WORKSPACE
          </p>

          <nav className="space-y-1">
            {navigation.map((item) => {
              const Icon = item.icon;
              const active = activePage === item.name;

              return (
                <button
                  key={item.name}
                  onClick={() => navigateTo(item.name)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-[13px] transition ${
                    active
                      ? "border border-indigo-400/15 bg-indigo-500/10 font-medium text-indigo-300"
                      : "text-slate-400 hover:bg-white/[0.04] hover:text-white"
                  }`}
                >
                  <Icon size={17} />

                  {item.name}

                  {active && (
                    <span className="ml-auto h-1.5 w-1.5 rounded-full bg-indigo-400" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* FOOTER */}
        <div className="mt-auto p-4">
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
            <div className="mb-3 flex items-center gap-2 text-indigo-300">
              <ShieldCheck size={17} />
              <span className="text-xs font-semibold">
                Data protection
              </span>
            </div>

            <p className="text-[11px] leading-5 text-slate-500">
              Your customer intelligence workspace is ready to be configured.
            </p>
          </div>

          <button
            onClick={() => navigateTo("Settings")}
            className={`mt-4 flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm transition ${
              activePage === "Settings"
                ? "bg-indigo-500/10 text-indigo-300"
                : "text-slate-400 hover:bg-white/[0.04] hover:text-white"
            }`}
          >
            <Settings size={17} />
            Settings

            {activePage === "Settings" && (
              <span className="ml-auto h-1.5 w-1.5 rounded-full bg-indigo-400" />
            )}
          </button>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
