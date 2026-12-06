
import { useEffect, useState } from "react";
import {
  UserRound,
  Database,
  ShieldCheck,
  Server,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  CalendarDays,
  Mail,
  AtSign,
  Building2,
  Pencil,
  Save,
  X,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import { useDataset } from "../context/DatasetContext";
import API_ORIGIN from "../services/apiConfig";

type BackendStatus = "checking" | "online" | "offline" | "unchecked";

type Profile = {
  id: number;
  username: string;
  email: string;
  full_name: string | null;
  role: "admin" | "analyst";
  is_active: boolean;
  created_at: string;
};

function Settings() {
  const { user, accessToken } = useAuth();
  const { activeDatasetId } = useDataset();

  const [profile, setProfile] = useState<Profile | null>(user);
  const [editingProfile, setEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const [formData, setFormData] = useState({
    full_name: user?.full_name || "",
    username: user?.username || "",
    email: user?.email || "",
  });

  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");

  const [backendStatus, setBackendStatus] =
    useState<BackendStatus>("unchecked");

  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (user) {
      setProfile(user);
      setFormData({
        full_name: user.full_name || "",
        username: user.username,
        email: user.email,
      });
    }
  }, [user]);

  const displayName =
    profile?.full_name || profile?.username || "User";

  const role =
    profile?.role === "admin" ? "Administrator" : "Analyst";

  const startEditing = () => {
    setFormData({
      full_name: profile?.full_name || "",
      username: profile?.username || "",
      email: profile?.email || "",
    });

    setProfileMessage("");
    setProfileError("");
    setEditingProfile(true);
  };

  const cancelEditing = () => {
    setFormData({
      full_name: profile?.full_name || "",
      username: profile?.username || "",
      email: profile?.email || "",
    });

    setProfileMessage("");
    setProfileError("");
    setEditingProfile(false);
  };

  const saveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!accessToken) {
      setProfileError("Your session has expired. Please log in again.");
      return;
    }

    if (!formData.username.trim() || !formData.email.trim()) {
      setProfileError("Username and email are required.");
      return;
    }

    setSavingProfile(true);
    setProfileError("");
    setProfileMessage("");

    try {
      const response = await fetch(
        `${API_ORIGIN}/api/auth/me`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            full_name: formData.full_name.trim() || null,
            username: formData.username.trim(),
            email: formData.email.trim(),
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Unable to update your profile."
        );
      }

      setProfile(data as Profile);
      setFormData({
        full_name: data.full_name || "",
        username: data.username,
        email: data.email,
      });

      setEditingProfile(false);
      setProfileMessage("Your profile was updated successfully.");
    } catch (error) {
      setProfileError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const checkBackend = async () => {
    setChecking(true);
    setBackendStatus("checking");

    try {
      const response = await fetch(`${API_ORIGIN}/api/health`);

      if (!response.ok) {
        throw new Error("Backend connection failed");
      }

      setBackendStatus("online");
    } catch {
      setBackendStatus("offline");
    } finally {
      setChecking(false);
    }
  };

  const statusLabel = {
    unchecked: "Not checked",
    checking: "Checking...",
    online: "Connected",
    offline: "Disconnected",
  }[backendStatus];

  return (
    <div className="space-y-8">

      {/* PAGE HEADER */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-400">
          Workspace configuration
        </p>

        <h1 className="mt-2 text-3xl font-semibold text-white">
          Settings
        </h1>

        <p className="mt-2 text-sm text-slate-400">
          Manage your account, workspace and application information.
        </p>
      </div>

      {/* ACCOUNT */}
      <section className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#0D121D]">

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.07] p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-indigo-500/10 p-2.5 text-indigo-400">
              <UserRound size={20} />
            </div>

            <div>
              <h2 className="font-semibold text-white">
                Account information
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Manage your authenticated ChurnIQ account
              </p>
            </div>
          </div>

          {!editingProfile && (
            <button
              onClick={startEditing}
              className="flex items-center gap-2 rounded-lg border border-indigo-500/20 bg-indigo-500/10 px-4 py-2 text-sm font-medium text-indigo-300 transition hover:bg-indigo-500/20"
            >
              <Pencil size={15} />
              Edit profile
            </button>
          )}
        </div>

        <div className="p-5">

          <div className="mb-6 flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-500/20 text-xl font-semibold text-indigo-300">
              {displayName.charAt(0).toUpperCase()}
            </div>

            <div>
              <h3 className="text-lg font-semibold text-white">
                {displayName}
              </h3>

              <p className="mt-1 text-xs text-slate-400">
                {role}
              </p>
            </div>
          </div>

          {profileMessage && (
            <div className="mb-5 flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-400">
              <CheckCircle2 size={16} />
              {profileMessage}
            </div>
          )}

          {profileError && (
            <div className="mb-5 flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
              <AlertCircle size={16} />
              {profileError}
            </div>
          )}

          {editingProfile ? (
            <form onSubmit={saveProfile} className="space-y-5">

              <div className="grid gap-5 md:grid-cols-2">

                <FormField
                  label="Full name"
                  icon={<UserRound size={16} />}
                  value={formData.full_name}
                  onChange={(value) =>
                    setFormData((previous) => ({
                      ...previous,
                      full_name: value,
                    }))
                  }
                  placeholder="Enter your full name"
                />

                <FormField
                  label="Username"
                  icon={<AtSign size={16} />}
                  value={formData.username}
                  onChange={(value) =>
                    setFormData((previous) => ({
                      ...previous,
                      username: value,
                    }))
                  }
                  placeholder="Enter username"
                  required
                />

                <FormField
                  label="Email address"
                  icon={<Mail size={16} />}
                  value={formData.email}
                  onChange={(value) =>
                    setFormData((previous) => ({
                      ...previous,
                      email: value,
                    }))
                  }
                  placeholder="Enter email address"
                  type="email"
                  required
                />

              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="flex items-center gap-2 rounded-lg bg-indigo-500 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Save size={15} />
                  {savingProfile ? "Saving..." : "Save changes"}
                </button>

                <button
                  type="button"
                  onClick={cancelEditing}
                  disabled={savingProfile}
                  className="flex items-center gap-2 rounded-lg border border-white/10 px-5 py-2.5 text-sm text-slate-300 transition hover:bg-white/[0.05]"
                >
                  <X size={15} />
                  Cancel
                </button>
              </div>

            </form>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">

              <InfoCard
                icon={<UserRound size={16} />}
                label="Full name"
                value={profile?.full_name || "Not provided"}
              />

              <InfoCard
                icon={<AtSign size={16} />}
                label="Username"
                value={profile?.username || "—"}
              />

              <InfoCard
                icon={<Mail size={16} />}
                label="Email address"
                value={profile?.email || "—"}
              />

              <InfoCard
                icon={<ShieldCheck size={16} />}
                label="Account role"
                value={role}
              />

              <InfoCard
                icon={<CheckCircle2 size={16} />}
                label="Account status"
                value={profile?.is_active ? "Active" : "Inactive"}
              />

              <InfoCard
                icon={<CalendarDays size={16} />}
                label="Member since"
                value={
                  profile?.created_at
                    ? new Date(profile.created_at).toLocaleDateString()
                    : "—"
                }
              />

            </div>
          )}
        </div>
      </section>

      {/* WORKSPACE */}
      <section className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#0D121D]">

        <div className="flex items-center gap-3 border-b border-white/[0.07] p-5">
          <div className="rounded-lg bg-indigo-500/10 p-2.5 text-indigo-400">
            <Building2 size={20} />
          </div>

          <div>
            <h2 className="font-semibold text-white">Workspace</h2>
            <p className="mt-1 text-xs text-slate-500">
              Current workspace configuration
            </p>
          </div>
        </div>

        <div className="grid gap-5 p-5 md:grid-cols-2">
          <InfoCard
            icon={<Building2 size={16} />}
            label="Workspace name"
            value="Telecom Intelligence"
          />

          <InfoCard
            icon={<Database size={16} />}
            label="Active dataset"
            value={`Dataset #${activeDatasetId}`}
          />

          <InfoCard
            icon={<Database size={16} />}
            label="Database"
            value="PostgreSQL · Neon"
          />

          <InfoCard
            icon={<Server size={16} />}
            label="Backend framework"
            value="FastAPI"
          />
        </div>
      </section>

      {/* SECURITY */}
      <section className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#0D121D]">

        <div className="flex items-center gap-3 border-b border-white/[0.07] p-5">
          <div className="rounded-lg bg-indigo-500/10 p-2.5 text-indigo-400">
            <ShieldCheck size={20} />
          </div>

          <div>
            <h2 className="font-semibold text-white">Security</h2>
            <p className="mt-1 text-xs text-slate-500">
              Authentication and account security
            </p>
          </div>
        </div>

        <div className="space-y-4 p-5">

          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-200">
                Authentication
              </p>
              <p className="mt-1 text-xs text-slate-500">
                JSON Web Token authentication
              </p>
            </div>

            <StatusBadge
              label={accessToken ? "Authenticated" : "Not authenticated"}
              success={Boolean(accessToken)}
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-200">
                Password storage
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Argon2 password hashing on the backend
              </p>
            </div>

            <StatusBadge label="Configured" success />
          </div>

          <p className="rounded-lg border border-amber-500/15 bg-amber-500/[0.05] p-3 text-xs leading-5 text-amber-300">
            Your current login session is stored in application memory.
            Refreshing the browser currently requires signing in again.
          </p>
        </div>
      </section>

      {/* SYSTEM */}
      <section className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#0D121D]">

        <div className="flex items-center gap-3 border-b border-white/[0.07] p-5">
          <div className="rounded-lg bg-indigo-500/10 p-2.5 text-indigo-400">
            <Server size={20} />
          </div>

          <div>
            <h2 className="font-semibold text-white">System information</h2>
            <p className="mt-1 text-xs text-slate-500">
              Application service connectivity
            </p>
          </div>
        </div>

        <div className="space-y-5 p-5">

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-200">
                Backend API
              </p>

              <p className="mt-1 break-all text-xs text-slate-500">
                {API_ORIGIN}
              </p>
            </div>

            <StatusBadge
              label={statusLabel}
              success={backendStatus === "online"}
              warning={
                backendStatus === "checking" ||
                backendStatus === "unchecked"
              }
            />
          </div>

          {backendStatus === "offline" && (
            <div className="flex items-center gap-2 text-xs text-red-400">
              <AlertCircle size={15} />
              Backend connection could not be established.
            </div>
          )}

          <button
            onClick={checkBackend}
            disabled={checking}
            className="flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-2.5 text-sm text-slate-300 transition hover:bg-white/[0.07] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={15}
              className={checking ? "animate-spin" : ""}
            />

            {checking ? "Checking..." : "Check backend connection"}
          </button>

        </div>
      </section>

      <p className="text-center text-xs text-slate-600">
        ChurnIQ · Customer Intelligence Platform · 2026
      </p>

    </div>
  );
}

function FormField({
  label,
  icon,
  value,
  onChange,
  placeholder,
  type = "text",
  required = false,
}: {
  label: string;
  icon: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-400">
        <span className="text-indigo-400">{icon}</span>
        {label}
      </span>

      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
        minLength={type === "text" && label === "Username" ? 3 : undefined}
        maxLength={label === "Username" ? 50 : 255}
        className="w-full rounded-lg border border-white/10 bg-[#090E18] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-indigo-500/60 focus:ring-2 focus:ring-indigo-500/10"
      />
    </label>
  );
}

function InfoCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-4">
      <div className="mb-3 flex items-center gap-2 text-indigo-400">
        {icon}
        <span className="text-xs text-slate-400">{label}</span>
      </div>

      <p className="break-all text-sm font-medium text-slate-200">
        {value}
      </p>
    </div>
  );
}

function StatusBadge({
  label,
  success = false,
  warning = false,
}: {
  label: string;
  success?: boolean;
  warning?: boolean;
}) {
  const style = success
    ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
    : warning
      ? "border-amber-500/20 bg-amber-500/10 text-amber-400"
      : "border-red-500/20 bg-red-500/10 text-red-400";

  return (
    <span className={`rounded-full border px-3 py-1.5 text-[11px] font-medium ${style}`}>
      {label}
    </span>
  );
}

export default Settings;
