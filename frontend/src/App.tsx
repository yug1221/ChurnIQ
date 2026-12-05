
import { useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Link,
  Outlet,
} from "react-router-dom";

import Sidebar from "./components/layout/Sidebar";
import Topbar from "./components/layout/Topbar";

import Overview from "./pages/Overview";
import DataIntelligence from "./pages/DataIntelligence";
import CustomerDirectory from "./pages/CustomerDirectory";
import Customer360 from "./pages/Customer360";
import Analytics from "./pages/Analytics";
import ChurnPredictions from "./pages/ChurnPredictions";
import RetentionStudio from "./pages/RetentionStudio";
import Explainability from "./pages/Explainability";
import ModelObservatory from "./pages/ModelObservatory";
import Login from "./pages/Login";
import SettingsPage from "./pages/Settings";

import { DatasetProvider } from "./context/DatasetContext";
import { AuthProvider, useAuth } from "./context/AuthContext";

function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#080B12] flex items-center justify-center text-slate-400">
        Checking authentication...
      </div>
    );
  }

  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
}

function RegisterPlaceholder() {
  return (
    <div className="min-h-screen bg-[#080B12] flex flex-col items-center justify-center px-6 text-center text-white">
      <h1 className="text-3xl font-bold">
        Churn<span className="text-indigo-400">IQ</span>
      </h1>

      <p className="mt-4 text-slate-400">
        Account registration is coming soon.
      </p>

      <Link
        to="/login"
        className="mt-6 text-indigo-400 hover:text-indigo-300"
      >
        Back to login
      </Link>
    </div>
  );
}

function AppContent() {
  const [activePage, setActivePage] = useState("Overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const descriptions: Record<string, string> = {
    "Data Intelligence": "Upload, validate and understand your customer data.",
    "Churn Predictions": "Identify customers at risk of leaving.",
    "Retention Studio": "Plan and manage your customer retention strategies.",
    "Explainability Studio":
      "Understand why your AI model predicts customer churn.",
    "Model Observatory": "Monitor model performance and reliability.",
  };

  const handleNavigate = (page: string) => {
    setActivePage(page);
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#080B12] text-slate-100 md:flex">
      <Sidebar
        activePage={activePage}
        onNavigate={handleNavigate}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="min-w-0 flex-1">
        <Topbar
          activePage={activePage}
          onMenuClick={() => setSidebarOpen(true)}
          onNavigate={handleNavigate}
        />

        <div className="mx-auto max-w-[1500px] px-5 py-8 md:px-9 md:py-10">
          {activePage === "Overview" ? (
            <Overview />
          ) : activePage === "Data Intelligence" ? (
            <DataIntelligence />
          ) : activePage === "Customer 360" ? (
            <Customer360 />
          ) : activePage === "Customers" ? (
            <CustomerDirectory />
          ) : activePage === "Analytics" ? (
            <Analytics />
          ) : activePage === "Churn Predictions" ? (
            <ChurnPredictions />
          ) : activePage === "Retention Studio" ? (
            <RetentionStudio />
          ) : activePage === "Explainability Studio" ? (
            <Explainability />
          ) : activePage === "Model Observatory" ? (
            <ModelObservatory />
          ) : activePage === "Settings" ? (
            <SettingsPage />
          ) : (
            <section className="flex min-h-[350px] flex-col items-center justify-center rounded-xl border border-white/[0.07] bg-[#0D121D] px-6 text-center">
              <h2 className="text-xl font-semibold text-white">
                {activePage}
              </h2>

              <p className="mt-3 max-w-md text-sm leading-6 text-slate-500">
                {descriptions[activePage] ?? "Explore this ChurnIQ module."}
              </p>

              <p className="mt-2 text-xs text-slate-600">
                This module will be implemented in an upcoming development phase.
              </p>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <DatasetProvider>
          <Routes>
            <Route path="/login" element={<Login />} />

            <Route path="/register" element={<RegisterPlaceholder />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/" element={<AppContent />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </DatasetProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
