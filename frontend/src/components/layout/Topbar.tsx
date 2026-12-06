
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";

import { useNavigate } from "react-router-dom";

import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Command,
  Database,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  Server,
  Settings,
  ShieldCheck,
  UserCircle,
  X,
} from "lucide-react";

import { useDataset } from "../../context/DatasetContext";
import { useAuth } from "../../context/AuthContext";
import API_ORIGIN from "../../services/apiConfig";

import {
  getDriftAlerts,
  acknowledgeDriftAlert,
  resolveDriftAlert,
  type DriftAlert,
} from "../../services/modelObservatoryService";

interface TopbarProps {
  activePage: string;
  onMenuClick: () => void;
  onNavigate: (page: string) => void;
}

type WorkspacePanel = "profile" | "workspace" | "dataset" | "system" | null;
type BackendStatus = "checking" | "online" | "offline";

const searchablePages = [
  { name: "Overview", description: "View your customer intelligence dashboard.", keywords: "dashboard metrics summary home" },
  { name: "Data Intelligence", description: "Upload, validate and explore customer datasets.", keywords: "data upload csv dataset import profile" },
  { name: "Customers", description: "Search and manage your customer directory.", keywords: "customer directory list search" },
  { name: "Customer 360", description: "Explore individual customer profiles.", keywords: "customer profile details history" },
  { name: "Churn Predictions", description: "View customer churn risk predictions.", keywords: "churn prediction risk machine learning" },
  { name: "Explainability Studio", description: "Understand why the model predicts churn.", keywords: "explainability shap features reasons ai" },
  { name: "Retention Studio", description: "Manage retention recommendations and actions.", keywords: "retention recommendations campaigns actions" },
  { name: "Model Observatory", description: "Monitor model performance and data drift.", keywords: "model monitoring drift alerts performance" },
  { name: "Analytics", description: "Explore customer and business analytics.", keywords: "analytics reports charts revenue insights" },
];

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-white/[0.05] pb-3 last:border-0 last:pb-0">
      <span className="text-xs text-slate-500">{label}</span>
      <span className="text-right text-xs font-medium text-slate-200">{value}</span>
    </div>
  );
}

function MenuButton({
  icon,
  label,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-slate-300 hover:bg-white/[0.05] hover:text-white"
    >
      <span className="text-slate-500">{icon}</span>
      {label}
    </button>
  );
}

function Topbar({ activePage, onMenuClick, onNavigate }: TopbarProps) {
  const navigate = useNavigate();

  const { activeDatasetId } = useDataset();
  const { user, logout } = useAuth();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [workspacePanel, setWorkspacePanel] = useState<WorkspacePanel>(null);

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [alerts, setAlerts] = useState<DriftAlert[]>([]);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [alertsError, setAlertsError] = useState("");
  const [updatingAlertId, setUpdatingAlertId] = useState<number | null>(null);

  const [backendStatus, setBackendStatus] = useState<BackendStatus>("checking");
  const [backendMessage, setBackendMessage] = useState("Not checked yet");
  const [healthChecking, setHealthChecking] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const displayName = user?.full_name?.trim() || user?.username || "User";
  const roleLabel = user?.role === "admin" ? "Administrator" : "Analyst";
  const avatarLetter = displayName.charAt(0).toUpperCase();

  const openSearch = useCallback(() => {
    setSearchOpen(true);
    setProfileOpen(false);
    setNotificationsOpen(false);
    setWorkspacePanel(null);
  }, []);

  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    setSearchQuery("");
  }, []);

  const loadAlerts = useCallback(async () => {
    setAlertsLoading(true);
    setAlertsError("");

    try {
      const response = await getDriftAlerts(activeDatasetId, 1, 20);
      setAlerts(response.alerts);
    } catch (error) {
      console.error("Notification loading error:", error);
      setAlertsError("Unable to load notifications. Check your backend connection.");
    } finally {
      setAlertsLoading(false);
    }
  }, [activeDatasetId]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const checkBackendHealth = useCallback(async () => {
    setHealthChecking(true);
    setBackendStatus("checking");
    setBackendMessage("Checking backend connection...");

    try {
      const response = await fetch(`${API_ORIGIN}/api/health`);

      if (!response.ok) {
        throw new Error("Backend health check failed.");
      }

      setBackendStatus("online");
      setBackendMessage("Backend is responding successfully.");
    } catch (error) {
      console.error("Backend health check error:", error);
      setBackendStatus("offline");
      setBackendMessage("Unable to connect to the backend. Check that FastAPI is running.");
    } finally {
      setHealthChecking(false);
    }
  }, []);

  useEffect(() => {
    if (workspacePanel === "system") {
      checkBackendHealth();
    }
  }, [workspacePanel, checkBackendHealth]);

  useEffect(() => {
    function handleKeyboardShortcut(event: globalThis.KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openSearch();
      }

      if (event.key === "Escape") {
        closeSearch();
        setProfileOpen(false);
        setNotificationsOpen(false);
        setWorkspacePanel(null);
      }
    }

    window.addEventListener("keydown", handleKeyboardShortcut);
    return () => window.removeEventListener("keydown", handleKeyboardShortcut);
  }, [openSearch, closeSearch]);

  useEffect(() => {
    if (!searchOpen) return;

    const timeout = window.setTimeout(() => searchInputRef.current?.focus(), 50);
    return () => window.clearTimeout(timeout);
  }, [searchOpen]);

  const filteredPages = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) return searchablePages;

    return searchablePages.filter((page) =>
      `${page.name} ${page.description} ${page.keywords}`
        .toLowerCase()
        .includes(query)
    );
  }, [searchQuery]);

  const activeAlerts = alerts.filter((alert) => alert.status === "Active");
  const acknowledgedAlerts = alerts.filter((alert) => alert.status === "Acknowledged");
  const resolvedAlerts = alerts.filter((alert) => alert.status === "Resolved");
  const unresolvedCount = activeAlerts.length + acknowledgedAlerts.length;

  function selectPage(page: string) {
    onNavigate(page);
    closeSearch();
  }

  function handleSearchKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && filteredPages.length > 0) {
      selectPage(filteredPages[0].name);
    }
  }

  async function handleAcknowledge(alertId: number) {
    setUpdatingAlertId(alertId);
    setAlertsError("");

    try {
      await acknowledgeDriftAlert(alertId);
      await loadAlerts();
    } catch (error) {
      console.error("Acknowledge alert error:", error);
      setAlertsError("Unable to acknowledge this alert.");
    } finally {
      setUpdatingAlertId(null);
    }
  }

  async function handleResolve(alertId: number) {
    setUpdatingAlertId(alertId);
    setAlertsError("");

    try {
      await resolveDriftAlert(alertId);
      await loadAlerts();
    } catch (error) {
      console.error("Resolve alert error:", error);
      setAlertsError("Unable to resolve this alert.");
    } finally {
      setUpdatingAlertId(null);
    }
  }

  function openWorkspacePanel(panel: Exclude<WorkspacePanel, null>) {
    setWorkspacePanel(panel);
    setProfileOpen(false);
    setNotificationsOpen(false);
    setSearchOpen(false);
  }

  function handleLogout() {
    logout();
    setProfileOpen(false);
    navigate("/login", { replace: true });
  }

  function severityStyle(severity: string) {
    if (severity === "High") return "border-red-500/20 bg-red-500/10 text-red-400";
    if (severity === "Moderate") return "border-amber-500/20 bg-amber-500/10 text-amber-400";
    return "border-emerald-500/20 bg-emerald-500/10 text-emerald-400";
  }

  const panelDetails = {
    profile: { title: "My Profile", subtitle: "Your ChurnIQ account", icon: UserCircle },
    workspace: { title: "Workspace Settings", subtitle: "Workspace configuration", icon: Settings },
    dataset: { title: "Dataset Settings", subtitle: "Active dataset information", icon: Database },
    system: { title: "System Information", subtitle: "Application and backend status", icon: Server },
  };

  return (
    <>
      <header className="relative z-30 flex h-[76px] items-center justify-between border-b border-white/[0.07] px-5 md:px-9">
        <div className="flex items-center gap-3">
          <button onClick={onMenuClick} className="text-slate-400 md:hidden" aria-label="Open menu">
            <Menu size={21} />
          </button>

          <div>
            <p className="text-xs text-slate-500">Workspace / {activePage}</p>
            <p className="mt-1 text-sm font-semibold text-white">Telecom Intelligence</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={openSearch}
            className="hidden items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.025] px-3 py-2 text-xs text-slate-400 transition hover:border-indigo-500/30 hover:bg-white/[0.05] sm:flex"
            aria-label="Open global search"
          >
            <Search size={14} />
            Search
            <span className="flex items-center gap-1 rounded border border-white/10 px-1.5 py-0.5 text-[10px]">
              <Command size={10} /> K
            </span>
          </button>

          <button onClick={openSearch} className="rounded-lg p-2 text-slate-400 hover:bg-white/[0.05] sm:hidden" aria-label="Search">
            <Search size={18} />
          </button>

          {/* Notifications */}
          <div className="relative">
            <button
              onClick={() => {
                setNotificationsOpen((current) => !current);
                setSearchOpen(false);
                setProfileOpen(false);
                setWorkspacePanel(null);
              }}
              className="relative rounded-lg p-2 text-slate-400 transition hover:bg-white/[0.05]"
              aria-label="Notifications"
              aria-expanded={notificationsOpen}
            >
              <Bell size={18} />
              {unresolvedCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-semibold text-white">
                  {unresolvedCount > 99 ? "99+" : unresolvedCount}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 top-12 z-50 w-[min(370px,calc(100vw-32px))] overflow-hidden rounded-xl border border-white/10 bg-[#0D121D] shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-4">
                  <div>
                    <h3 className="text-sm font-semibold text-white">Notifications</h3>
                    <p className="mt-1 text-[11px] text-slate-500">Dataset #{activeDatasetId} · Drift monitoring</p>
                  </div>
                  <button onClick={loadAlerts} disabled={alertsLoading} className="rounded-lg p-2 text-slate-400 hover:bg-white/[0.06] disabled:opacity-50" title="Refresh notifications">
                    <RefreshCw size={15} className={alertsLoading ? "animate-spin" : ""} />
                  </button>
                </div>

                <div className="flex gap-4 border-b border-white/[0.07] px-4 py-3">
                  <div><p className="text-lg font-semibold text-red-400">{activeAlerts.length}</p><p className="text-[10px] text-slate-500">Active</p></div>
                  <div><p className="text-lg font-semibold text-amber-400">{acknowledgedAlerts.length}</p><p className="text-[10px] text-slate-500">Acknowledged</p></div>
                  <div><p className="text-lg font-semibold text-emerald-400">{resolvedAlerts.length}</p><p className="text-[10px] text-slate-500">Resolved</p></div>
                </div>

                {alertsError && <div className="px-4 py-3 text-xs text-red-400">{alertsError}</div>}

                <div className="max-h-[390px] overflow-y-auto">
                  {alertsLoading && alerts.length === 0 ? (
                    <div className="flex items-center justify-center gap-2 px-4 py-10 text-sm text-slate-400">
                      <RefreshCw size={15} className="animate-spin" /> Loading alerts...
                    </div>
                  ) : alerts.length === 0 ? (
                    <div className="px-4 py-10 text-center">
                      <CheckCircle2 size={25} className="mx-auto mb-3 text-emerald-400" />
                      <p className="text-sm text-slate-300">No drift alerts found</p>
                      <p className="mt-1 text-xs text-slate-500">This dataset has no recorded drift alerts.</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-white/[0.05]">
                      {alerts.map((alert) => (
                        <div key={alert.id} className="px-4 py-4">
                          <button onClick={() => { setNotificationsOpen(false); onNavigate("Model Observatory"); }} className="w-full text-left">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex min-w-0 items-start gap-2">
                                <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-400" />
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-slate-200">{alert.feature_name}</p>
                                  <p className="mt-1 text-[11px] leading-5 text-slate-400">{alert.message}</p>
                                </div>
                              </div>
                              <span className={`shrink-0 rounded-full border px-2 py-1 text-[9px] font-medium ${severityStyle(alert.severity)}`}>{alert.severity}</span>
                            </div>
                            <div className="ml-6 mt-2 flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                              <span>PSI: {alert.psi_score.toFixed(4)}</span><span>·</span><span>{alert.status}</span>
                            </div>
                          </button>

                          {alert.status !== "Resolved" && (
                            <div className="ml-6 mt-3 flex gap-2">
                              {alert.status === "Active" && (
                                <button onClick={() => handleAcknowledge(alert.id)} disabled={updatingAlertId === alert.id} className="rounded-md border border-indigo-500/20 bg-indigo-500/10 px-2.5 py-1.5 text-[10px] font-medium text-indigo-300 hover:bg-indigo-500/20 disabled:opacity-50">
                                  {updatingAlertId === alert.id ? "Updating..." : "Acknowledge"}
                                </button>
                              )}
                              <button onClick={() => handleResolve(alert.id)} disabled={updatingAlertId === alert.id} className="rounded-md border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1.5 text-[10px] font-medium text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50">
                                {updatingAlertId === alert.id ? "Updating..." : "Resolve"}
                              </button>
                            </div>
                          )}

                          {alert.status === "Resolved" && (
                            <div className="ml-6 mt-2 flex items-center gap-1 text-[10px] text-emerald-400"><Check size={12} /> Resolved</div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button onClick={() => { setNotificationsOpen(false); onNavigate("Model Observatory"); }} className="flex w-full items-center justify-center gap-2 border-t border-white/[0.07] px-4 py-3 text-xs font-medium text-indigo-300 hover:bg-white/[0.04]">
                  Open Model Observatory <ArrowRight size={13} />
                </button>
              </div>
            )}
          </div>

          {/* Authenticated user menu */}
          <div className="relative flex items-center border-l border-white/[0.08] pl-3">
            <button
              onClick={() => {
                setProfileOpen((current) => !current);
                setSearchOpen(false);
                setNotificationsOpen(false);
                setWorkspacePanel(null);
              }}
              className="flex items-center gap-2 rounded-lg p-1.5 transition hover:bg-white/[0.05]"
              aria-expanded={profileOpen}
              aria-label="Open user menu"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-500/20 text-xs font-semibold text-indigo-300">
                {avatarLetter}
              </div>

              <div className="hidden text-left sm:block">
                <p className="max-w-[150px] truncate text-xs font-medium text-slate-200">{displayName}</p>
                <p className="text-[10px] text-slate-500">{roleLabel}</p>
              </div>

              <ChevronDown size={14} className={`hidden text-slate-500 transition sm:block ${profileOpen ? "rotate-180" : ""}`} />
            </button>

            {profileOpen && (
              <div className="absolute right-0 top-12 z-50 w-64 overflow-hidden rounded-xl border border-white/10 bg-[#0D121D] p-2 shadow-2xl">
                <div className="border-b border-white/[0.07] px-3 py-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-500/20 text-sm font-semibold text-indigo-300">
                      {avatarLetter}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">{displayName}</p>
                      <p className="mt-1 text-xs text-slate-500">{roleLabel}</p>
                      <p className="mt-1 truncate text-[10px] text-slate-600">{user?.email}</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-1 pt-2">
                  <MenuButton icon={<UserCircle size={16} />} label="My Profile" onClick={() => openWorkspacePanel("profile")} />
                  {user?.role === "admin" && (
                    <MenuButton icon={<Building2 size={16} />} label="Workspace Settings" onClick={() => openWorkspacePanel("workspace")} />
                  )}
                  <MenuButton icon={<Database size={16} />} label="Dataset Settings" onClick={() => openWorkspacePanel("dataset")} />
                  <MenuButton icon={<Server size={16} />} label="System Information" onClick={() => openWorkspacePanel("system")} />
                </div>

                <div className="mt-2 border-t border-white/[0.07] pt-2">
                  <button
                    onClick={handleLogout}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-red-400 transition hover:bg-red-500/10"
                  >
                    <LogOut size={16} />
                    Sign out
                  </button>
                </div>

                <div className="border-t border-white/[0.07] px-3 py-2">
                  <p className="text-[10px] text-slate-600">ChurnIQ · Customer Intelligence</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Global Search */}
      {searchOpen && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center bg-black/65 px-4 pt-[15vh] backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) closeSearch(); }}>
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-[#0D121D] shadow-2xl">
            <div className="flex items-center gap-3 border-b border-white/[0.08] px-5 py-4">
              <Search size={20} className="shrink-0 text-indigo-400" />
              <input ref={searchInputRef} value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} onKeyDown={handleSearchKeyDown} placeholder="Search ChurnIQ modules..." className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-500" />
              <button onClick={closeSearch} className="rounded-md p-1.5 text-slate-500 hover:bg-white/[0.07] hover:text-white" aria-label="Close search"><X size={17} /></button>
            </div>

            <div className="max-h-[55vh] overflow-y-auto p-3">
              <p className="px-3 py-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">{searchQuery.trim() ? "Search Results" : "Quick Navigation"}</p>
              {filteredPages.length > 0 ? (
                <div className="space-y-1">
                  {filteredPages.map((page) => (
                    <button key={page.name} onClick={() => selectPage(page.name)} className="group flex w-full items-center justify-between rounded-xl px-3 py-3 text-left transition hover:bg-indigo-500/10">
                      <div>
                        <p className="text-sm font-medium text-slate-200 group-hover:text-indigo-300">{page.name}</p>
                        <p className="mt-1 text-xs text-slate-500">{page.description}</p>
                      </div>
                      <ArrowRight size={16} className="text-slate-600 transition group-hover:translate-x-1 group-hover:text-indigo-400" />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="px-4 py-10 text-center">
                  <Search size={25} className="mx-auto mb-3 text-slate-600" />
                  <p className="text-sm font-medium text-slate-300">No results found</p>
                  <p className="mt-1 text-xs text-slate-500">Try searching for a ChurnIQ module.</p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-white/[0.08] px-5 py-3 text-[10px] text-slate-500">
              <span>Navigate ChurnIQ</span>
              <div className="flex items-center gap-3">
                <span><kbd className="rounded border border-white/10 px-1.5 py-1">Enter</kbd> Open</span>
                <span><kbd className="rounded border border-white/10 px-1.5 py-1">Esc</kbd> Close</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Workspace panels */}
      {workspacePanel && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/65 px-4 py-8 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setWorkspacePanel(null); }}>
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-[#0D121D] shadow-2xl">
            {(() => {
              const details = panelDetails[workspacePanel];
              const PanelIcon = details.icon;

              return (
                <>
                  <div className="flex items-center justify-between border-b border-white/[0.07] px-6 py-5">
                    <div className="flex items-center gap-3">
                      <div className="rounded-lg bg-indigo-500/10 p-2.5 text-indigo-400"><PanelIcon size={20} /></div>
                      <div>
                        <h2 className="text-base font-semibold text-white">{details.title}</h2>
                        <p className="mt-1 text-xs text-slate-500">{details.subtitle}</p>
                      </div>
                    </div>
                    <button onClick={() => setWorkspacePanel(null)} className="rounded-lg p-2 text-slate-400 hover:bg-white/[0.06] hover:text-white" aria-label="Close panel"><X size={18} /></button>
                  </div>

                  <div className="space-y-4 p-6">
                    {workspacePanel === "profile" && (
                      <>
                        <div className="flex items-center gap-4 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
                          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-500/20 text-xl font-semibold text-indigo-300">{avatarLetter}</div>
                          <div className="min-w-0">
                            <h3 className="truncate font-semibold text-white">{displayName}</h3>
                            <p className="mt-1 text-xs text-slate-500">{roleLabel}</p>
                          </div>
                        </div>
                        <div className="space-y-3">
                          <InfoRow label="Full name" value={user?.full_name || "Not provided"} />
                          <InfoRow label="Username" value={user?.username || "—"} />
                          <InfoRow label="Email" value={user?.email || "—"} />
                          <InfoRow label="Account role" value={roleLabel} />
                          <InfoRow label="Account status" value={user?.is_active ? "Active" : "Inactive"} />
                          <InfoRow label="Authentication" value="JWT authenticated" />
                          <InfoRow label="Member since" value={user?.created_at ? new Date(user.created_at).toLocaleDateString() : "—"} />
                        </div>
                      </>
                    )}

                    {workspacePanel === "workspace" && (
                      <>
                        <div className="space-y-3">
                          <InfoRow label="Workspace name" value="Telecom Intelligence" />
                          <InfoRow label="Platform" value="ChurnIQ" />
                          <InfoRow label="Industry" value="Telecommunications" />
                          <InfoRow label="Workspace role" value={roleLabel} />
                          <InfoRow label="Application mode" value="Development" />
                        </div>
                        <div className="rounded-lg border border-indigo-500/15 bg-indigo-500/[0.05] p-3">
                          <div className="flex items-center gap-2 text-sm font-medium text-indigo-300"><Settings size={15} /> Workspace configuration</div>
                          <p className="mt-2 text-xs leading-5 text-slate-400">This workspace is currently configured for the telecom customer churn dataset. Editable workspace preferences and user management are not connected yet.</p>
                        </div>
                      </>
                    )}

                    {workspacePanel === "dataset" && (
                      <>
                        <div className="rounded-xl border border-indigo-500/15 bg-indigo-500/[0.05] p-4">
                          <div className="flex items-center gap-2 text-indigo-300"><Database size={17} /><span className="text-sm font-medium">Active dataset</span></div>
                          <p className="mt-3 text-2xl font-semibold text-white">Dataset #{activeDatasetId}</p>
                          <p className="mt-1 text-xs text-slate-400">Shared across ChurnIQ modules</p>
                        </div>
                        <div className="space-y-3">
                          <InfoRow label="Dataset ID" value={String(activeDatasetId)} />
                          <InfoRow label="Industry" value="Telecommunications" />
                          <InfoRow label="Selection storage" value="Browser local storage" />
                          <InfoRow label="Dataset switching" value="Data Intelligence" />
                        </div>
                        <button onClick={() => { setWorkspacePanel(null); onNavigate("Data Intelligence"); }} className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-500/15 px-4 py-3 text-sm font-medium text-indigo-300 transition hover:bg-indigo-500/25">
                          Manage datasets <ArrowRight size={15} />
                        </button>
                      </>
                    )}

                    {workspacePanel === "system" && (
                      <>
                        <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2"><Server size={18} className="text-indigo-400" /><span className="text-sm font-medium text-white">Backend API</span></div>
                            <span className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${backendStatus === "online" ? "bg-emerald-500/10 text-emerald-400" : backendStatus === "offline" ? "bg-red-500/10 text-red-400" : "bg-amber-500/10 text-amber-400"}`}>
                              {backendStatus === "online" ? "Online" : backendStatus === "offline" ? "Offline" : "Checking"}
                            </span>
                          </div>
                          <p className="mt-3 text-xs leading-5 text-slate-400">{backendMessage}</p>
                        </div>
                        <div className="space-y-3">
                          <InfoRow label="Application" value="ChurnIQ" />
                          <InfoRow label="Frontend" value="React + Vite" />
                          <InfoRow label="Backend" value="FastAPI" />
                          <InfoRow label="API address" value={API_ORIGIN.replace(/^https?:\/\//, "")} />
                          <InfoRow label="Active dataset" value={`Dataset #${activeDatasetId}`} />
                        </div>
                        <button onClick={checkBackendHealth} disabled={healthChecking} className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-slate-300 transition hover:bg-white/[0.07] disabled:opacity-50">
                          <RefreshCw size={15} className={healthChecking ? "animate-spin" : ""} /> Check connection again
                        </button>
                      </>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-white/[0.07] px-6 py-4">
                    <p className="flex items-center gap-1.5 text-[10px] text-slate-600"><ShieldCheck size={12} /> ChurnIQ Workspace</p>
                    <button onClick={() => setWorkspacePanel(null)} className="rounded-lg bg-white/[0.06] px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/[0.1]">Close</button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </>
  );
}

export default Topbar;
