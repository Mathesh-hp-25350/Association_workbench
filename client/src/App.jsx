import React, { Suspense, lazy } from "react";
import { AnimatePresence, MotionConfig } from "framer-motion";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams, useSearchParams } from "react-router-dom";
import ErrorBoundary from "./components/common/ErrorBoundary";
import ScrollUtilities from "./components/common/ScrollUtilities";
import { DashboardSkeleton } from "./components/common/SkeletonLoader";
import AppShell from "./components/layout/AppShell";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import { UnsavedProvider } from "./context/UnsavedContext";
import AccessDenied from "./pages/AccessDenied";
import AuthGate from "./pages/AuthGate";

const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const AssociationWorkbenchPage = lazy(() => import("./pages/AssociationWorkbenchPage"));
const HistoryPage = lazy(() => import("./pages/HistoryPage"));
const DataManagementPage = lazy(() => import("./pages/DataManagementPage"));
const AnalyticsPage = lazy(() => import("./pages/AnalyticsPage"));
const AdminPanelPage = lazy(() => import("./pages/AdminPanelPage"));
const AuditLogsPage = lazy(() => import("./pages/AuditLogsPage"));
const MyTicketsPage = lazy(() => import("./pages/MyTicketsPage"));

function NoSpaceAccess() {
  return (
    <div style={{ minHeight: "50vh", display: "grid", placeItems: "center", textAlign: "center", padding: 24 }}>
      <div style={{ maxWidth: 460 }}>
        <h2 style={{ margin: "0 0 8px" }}>No space access</h2>
        <p style={{ margin: 0, color: "var(--text-secondary)", lineHeight: 1.6 }}>
          Your account has not been added to the VMDR, Native or Endpoint Security space yet. Ask an administrator to add you
          from the Admin Panel, then reload.
        </p>
      </div>
    </div>
  );
}

function SpaceRoute() {
  const { team } = useParams();
  const { spaces } = useAuth();
  if (!["vmdr", "native", "endpoint"].includes(team)) return <Navigate to="/" replace />;
  if (!spaces.includes(team)) {
    return spaces.length ? <Navigate to={`/space/${spaces[0]}`} replace /> : <NoSpaceAccess />;
  }
  return <AssociationWorkbenchPage key={team} team={team} />;
}

// Legacy /association?team=vmdr links (e.g. global search hits) land in the matching space.
function LegacyAssociationRedirect() {
  const [params] = useSearchParams();
  const { spaces } = useAuth();
  const wanted = params.get("team");
  const team = spaces.includes(wanted) ? wanted : spaces[0];
  if (!team) return <NoSpaceAccess />;
  const rest = new URLSearchParams(params);
  rest.delete("team");
  const qs = rest.toString();
  return <Navigate to={`/space/${team}${qs ? `?${qs}` : ""}`} replace />;
}

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/space/:team" element={<SpaceRoute />} />
        <Route path="/association" element={<LegacyAssociationRedirect />} />
        <Route path="/my-tickets" element={<MyTicketsPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/data-management" element={<DataManagementPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/admin" element={<AdminPanelPage />} />
        <Route path="/audit" element={<AuditLogsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
}

function AuthenticatedApp() {
  const { checking, authenticated, isAdmin, spaces, managedSpaces } = useAuth();

  if (checking || !authenticated) {
    return <AuthGate />;
  }

  // Not listed in any module and not an admin: no tabs at all.
  if (!isAdmin && !(spaces || []).length && !(managedSpaces || []).length) {
    return <AccessDenied />;
  }

  return (
    <div style={{ position: "relative", zIndex: 2 }}>
      <ScrollUtilities />
      <AppShell>
        <ErrorBoundary>
          <Suspense fallback={<DashboardSkeleton />}>
            <AnimatedRoutes />
          </Suspense>
        </ErrorBoundary>
      </AppShell>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <div className="ambient-backdrop">
          <div className="ambient-orb ambient-orb-1" />
          <div className="ambient-orb ambient-orb-2" />
          <div className="ambient-grid" />
        </div>
        <BrowserRouter>
          <ToastProvider>
            <UnsavedProvider>
            <AuthProvider>
              <AuthenticatedApp />
            </AuthProvider>
            </UnsavedProvider>
          </ToastProvider>
        </BrowserRouter>
      </ThemeProvider>
    </MotionConfig>
  );
}
