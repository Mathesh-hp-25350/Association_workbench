import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  Cpu,
  Play,
  Plus,
  RefreshCw,
  Save,
  Server,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { monthKey, normalizeName } from "@shared/associationEngine";
import { pageVariants } from "../animations/variants";
import AutoSyncCard from "../components/admin/AutoSyncCard";
import CliqBotCard from "../components/admin/CliqBotCard";
import SpaceAccessCard from "../components/admin/SpaceAccessCard";
import VmdrGroupsCard from "../components/admin/VmdrGroupsCard";
import { getAssigneeOptions } from "../utils/assigneeOptions";
import SupportCalendarPanel from "../components/association/SupportCalendarPanel";
import AdminElevateModal from "../components/common/AdminElevateModal";
import GlassCard from "../components/common/GlassCard";
import { TableSkeleton } from "../components/common/SkeletonLoader";
import StatusBadge from "../components/common/StatusBadge";
import CsvUploadCard from "../components/datamanagement/CsvUploadCard";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../services/api";

export default function AdminPanelPage() {
  const { isAdmin: isSuper, managedSpaces } = useAuth();
  // Super admins manage everything; module admins manage only the modules they were assigned.
  const isAdmin = isSuper || managedSpaces.length > 0;
  const managedKey = managedSpaces.join(",");
  const manages = (team) => managedKey.split(",").includes(team);
  const { pushToast } = useToast();

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [clearingTarget, setClearingTarget] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [elevateOpen, setElevateOpen] = useState(false);

  const [savingAccess, setSavingAccess] = useState(false);
  const [autoSync, setAutoSync] = useState(null);
  const [savingAutoSync, setSavingAutoSync] = useState(null);
  const [cliq, setCliq] = useState(null);
  const [cliqBusy, setCliqBusy] = useState(null);
  const [spaceAdmins, setSpaceAdmins] = useState(null);
  const [savingSpaceAdmins, setSavingSpaceAdmins] = useState(false);
  const [savingGroups, setSavingGroups] = useState(false);
  const [supportTeam, setSupportTeam] = useState(managedSpaces.includes("vmdr") ? "vmdr" : managedSpaces.includes("native") ? "native" : "endpoint");
  const [supportMonths, setSupportMonths] = useState({ native: [], vmdr: [], endpoint: [] });

  const [editableConfig, setEditableConfig] = useState(null);
  const [newInputs, setNewInputs] = useState({
    nativeDbg: "",
    nativeDev: "",
    vmdrDbg: "",
    endpointDbg: "",
    endpointDev: "",
  });

  const loadAdminOverview = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.getAdminOverview();
      setOverview(res);
      setEditableConfig(res.config);
    } catch (err) {
      pushToast({ type: "error", title: "Admin Load Failed", message: err.message });
    } finally {
      setLoading(false);
    }
  }, [isAdmin, pushToast]);

  useEffect(() => {
    loadAdminOverview();
  }, [loadAdminOverview]);

  // Months that have pending tickets, per team, to drive the support split calendar
  const loadSupportMonths = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const [native, vmdr, endpoint] = await Promise.all([
        manages("native") ? api.getWorkspace("native") : null,
        manages("vmdr") ? api.getWorkspace("vmdr") : null,
        manages("endpoint") ? api.getWorkspace("endpoint") : null,
      ]);
      const monthsOf = (ws) => [
        ...new Set((ws?.tickets || []).filter((t) => t.__isPending).map((t) => monthKey(t.created_at))),
      ];
      setSupportMonths({ native: monthsOf(native), vmdr: monthsOf(vmdr), endpoint: monthsOf(endpoint) });
    } catch {
      // Calendar still works for months that already have rules
    }
  }, [isAdmin, managedKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadSupportMonths();
  }, [loadSupportMonths]);

  // Persist only the given config keys on top of the last *saved* config, so unsaved roster edits are not swept in.
  const saveConfigPatch = async (patch) => {
    const base = overview?.config || editableConfig;
    const res = await api.updateConfig({ ...base, ...patch });
    setOverview((prev) => (prev ? { ...prev, config: res.config } : prev));
    setEditableConfig((prev) => ({ ...(prev || {}), ...Object.fromEntries(Object.keys(patch).map((k) => [k, res.config[k]])) }));
    return res.config;
  };

  useEffect(() => {
    if (!isAdmin) return;
    api.getAutoSync().then((res) => setAutoSync(res.autoSync)).catch(() => {});
    api.getCliq().then((res) => setCliq(res.cliq)).catch(() => {});
    api.getSpaceAdmins().then((res) => setSpaceAdmins(res.spaceAdmins)).catch(() => {});
  }, [isAdmin]);

  const handleSaveCliq = async (team, settings) => {
    setCliqBusy(team);
    try {
      const res = await api.saveCliq({ team, ...settings });
      setCliq(res.cliq);
      pushToast({ type: "success", title: settings.enabled ? "Cliq Posting Enabled" : "Cliq Posting Stopped", message: `${team.toUpperCase()} summary schedule saved.` });
    } catch (err) {
      pushToast({ type: "error", title: "Cliq Settings Not Saved", message: err.message });
    } finally {
      setCliqBusy(null);
    }
  };

  const handlePreviewCliq = async (team, months) => {
    try {
      const res = await api.cliqSend(team, true, months);
      return res.preview;
    } catch (err) {
      pushToast({ type: "error", title: "Preview Failed", message: err.message });
      return "";
    }
  };

  const handleSendCliq = async (team) => {
    setCliqBusy(team);
    try {
      const res = await api.cliqSend(team, false);
      if (res.cliq) setCliq(res.cliq);
      pushToast({ type: "success", title: "Posted To Cliq", message: `${res.people} people, ${res.total} pending tickets.` });
    } catch (err) {
      pushToast({ type: "error", title: "Cliq Post Failed", message: err.message });
    } finally {
      setCliqBusy(null);
    }
  };

  const handleSaveSpaceAdmins = async (next) => {
    setSavingSpaceAdmins(true);
    try {
      const res = await api.saveSpaceAdmins(next);
      setSpaceAdmins(res.spaceAdmins);
      pushToast({ type: "success", title: "Module Admins Saved", message: "The listed people can now manage only their assigned modules." });
    } catch (err) {
      pushToast({ type: "error", title: "Module Admins Not Saved", message: err.message });
    } finally {
      setSavingSpaceAdmins(false);
    }
  };

  const handleSaveAutoSync = async (team, settings) => {
    setSavingAutoSync(team);
    try {
      const res = await api.saveAutoSync({ team, ...settings });
      setAutoSync(res.autoSync);
      pushToast({
        type: "success",
        title: settings.enabled ? "Auto Sync Enabled" : "Auto Sync Stopped",
        message: settings.enabled ? "The reports will sync on the saved schedule." : "Scheduled syncing is off and the saved login was deleted.",
      });
    } catch (err) {
      pushToast({ type: "error", title: "Auto Sync Not Saved", message: err.message });
    } finally {
      setSavingAutoSync(null);
    }
  };

  const handleSaveAccess = async (teamAccess) => {
    setSavingAccess(true);
    try {
      const res = await api.updateTeamAccess(teamAccess);
      setOverview((prev) => (prev ? { ...prev, teamAccess: res.teamAccess, accessConfigured: res.accessConfigured } : prev));
      pushToast({ type: "success", title: "Space Access Saved", message: "Users now see only the spaces they are listed in." });
    } catch (err) {
      pushToast({ type: "error", title: "Access Save Failed", message: err.message });
    } finally {
      setSavingAccess(false);
    }
  };

  const handleSaveGroups = async (groups) => {
    setSavingGroups(true);
    try {
      await saveConfigPatch({ vmdrCurrentGroups: groups });
      pushToast({ type: "success", title: "Developer Groups Saved", message: "VMDR groups updated; workspace cache refreshed." });
    } catch (err) {
      pushToast({ type: "error", title: "Group Save Failed", message: err.message });
    } finally {
      setSavingGroups(false);
    }
  };

  const handleSaveSupportRules = async (team, teamRules) => {
    try {
      const base = overview?.config || editableConfig;
      await saveConfigPatch({ supportSplitRules: { ...base.supportSplitRules, [team]: teamRules } });
      pushToast({ type: "success", title: "Support Split Saved", message: `Updated ${team.toUpperCase()} support day-range schedule.` });
    } catch (err) {
      pushToast({ type: "error", title: "Support Split Save Failed", message: err.message });
    }
  };

  const handleRunAssociation = async () => {
    setRunning(true);
    try {
      const res = await api.runAssociation(managedSpaces, "snapshot");
      pushToast({
        type: "success",
        title: "Snapshot Recorded",
        message: `Processed ${res.run.totalProcessed.toLocaleString()} tickets in ${res.run.durationMs} ms.`,
      });
      await loadAdminOverview();
    } catch (err) {
      pushToast({ type: "error", title: "Execution Failed", message: err.message });
    } finally {
      setRunning(false);
    }
  };

  const handleSaveConfig = async () => {
    if (!editableConfig) return;
    setSavingConfig(true);
    try {
      const res = await api.updateConfig(editableConfig);
      setEditableConfig(res.config);
      pushToast({
        type: "success",
        title: "Association Rules Updated",
        message: "Roster changes saved and dataset cache invalidated.",
      });
      await loadAdminOverview();
    } catch (err) {
      pushToast({ type: "error", title: "Config Save Failed", message: err.message });
    } finally {
      setSavingConfig(false);
    }
  };

  const addName = (field, inputKey) => {
    const val = normalizeName(newInputs[inputKey]);
    if (!val || !editableConfig) return;
    const current = editableConfig[field] || [];
    if (current.includes(val)) {
      setNewInputs((p) => ({ ...p, [inputKey]: "" }));
      return;
    }
    setEditableConfig((prev) => ({
      ...prev,
      [field]: [...(prev[field] || []), val],
    }));
    setNewInputs((p) => ({ ...p, [inputKey]: "" }));
  };

  const removeName = (field, target) => {
    setEditableConfig((prev) => ({
      ...prev,
      [field]: (prev[field] || []).filter((item) => item !== target),
    }));
  };

  const handleClearHistory = async (target) => {
    if (confirmTarget !== target) {
      setConfirmTarget(target);
      return;
    }
    setConfirmTarget(null);
    setClearingTarget(target);
    try {
      await api.clearAdminHistory(target);
      const labels = {
        runs: "Execution History",
        uploads: "Upload History",
        audits: "Security Audit Logs",
        all: "All Execution, Upload, and Audit Logs",
      };
      pushToast({
        type: "success",
        title: "Logs Cleared",
        message: `${labels[target] || target} cleared successfully.`,
      });
      await loadAdminOverview();
    } catch (err) {
      pushToast({ type: "error", title: "Clear Failed", message: err.message });
    } finally {
      setClearingTarget(null);
    }
  };

  if (!isAdmin) {
    return (
      <motion.div
        variants={pageVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        style={{ minHeight: "62vh", display: "grid", placeItems: "center" }}
      >
        <GlassCard style={{ maxWidth: 480, width: "100%", padding: 32, textAlign: "center" }}>
          <div
            style={{
              width: 54,
              height: 54,
              borderRadius: 14,
              background: "rgba(244, 63, 94, 0.14)",
              border: "1px solid rgba(244, 63, 94, 0.3)",
              display: "grid",
              placeItems: "center",
              margin: "0 auto 16px",
              color: "var(--accent-rose)",
            }}
          >
            <ShieldAlert size={26} />
          </div>
          <h2 style={{ margin: "0 0 8px", fontSize: "1.25rem" }}>Administrator Access Restricted</h2>
          <p style={{ margin: "0 0 22px", fontSize: "0.86rem", color: "var(--text-secondary)", lineHeight: 1.6 }}>
            This section is guarded by backend RBAC authorization. Authenticate with your server-configured administrator credentials to manage datasets and association rules.
          </p>
          <button type="button" className="aw-btn aw-btn-primary" onClick={() => setElevateOpen(true)}>
            <ShieldCheck size={16} />
            Authenticate as Administrator
          </button>
        </GlassCard>
        <AdminElevateModal open={elevateOpen} onClose={() => setElevateOpen(false)} />
      </motion.div>
    );
  }

  if (loading && !overview) {
    return <TableSkeleton rows={8} />;
  }

  const sys = overview?.system || {};
  const datasets = overview?.datasets || {};
  const auditLogs = overview?.auditLogs || [];
  const counts = overview?.counts || {
    associationRuns: (overview?.associationRuns || []).length,
    uploadHistory: (overview?.uploadHistory || []).length,
    auditLogs: auditLogs.length,
  };

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={{ display: "grid", gap: 20 }}
    >
      {/* Header */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 700 }}>Administrator Control Center</h2>
          <p style={{ margin: "4px 0 0", fontSize: "0.86rem", color: "var(--text-secondary)" }}>
            Secure dataset upload, association rule management, execution control, and audit logging.
          </p>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <button type="button" className="aw-btn aw-btn-secondary" onClick={loadAdminOverview}>
            <RefreshCw size={15} />
            Refresh
          </button>
          <button type="button" className="aw-btn aw-btn-primary" onClick={handleRunAssociation} disabled={running}>
            <Play size={15} />
            {running ? "Recording..." : "Run new snapshot"}
          </button>
        </div>
      </div>

      {/* System Health Cards */}
      <div className="kpi-grid">
        <GlassCard style={{ padding: 16 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>System Status</span>
            <Activity size={16} color="#10b981" />
          </div>
          <div style={{ marginTop: 8 }}>
            <StatusBadge status="healthy" label="Operational" />
          </div>
          <div className="aw-mono" style={{ fontSize: "0.74rem", color: "var(--text-muted)", marginTop: 8 }}>
            Uptime: {sys.uptimeSeconds || 0}s
          </div>
        </GlassCard>

        <GlassCard style={{ padding: 16 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>Runtime Environment</span>
            <Server size={16} color="#ff8a4c" />
          </div>
          <div className="aw-mono" style={{ fontSize: "1.1rem", fontWeight: 700, marginTop: 8 }}>
            {sys.nodeVersion || "-"}
          </div>
          <div className="aw-mono" style={{ fontSize: "0.74rem", color: "var(--text-muted)", marginTop: 6 }}>
            Platform: {sys.platform || "-"}
          </div>
        </GlassCard>

        <GlassCard style={{ padding: 16 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>Memory Footprint</span>
            <Cpu size={16} color="#8b7cff" />
          </div>
          <div className="aw-mono" style={{ fontSize: "1.1rem", fontWeight: 700, marginTop: 8 }}>
            {sys.heapUsedMb || 0} MB Heap
          </div>
          <div className="aw-mono" style={{ fontSize: "0.74rem", color: "var(--text-muted)", marginTop: 6 }}>
            RSS: {sys.memoryRssMb || 0} MB
          </div>
        </GlassCard>

        <GlassCard style={{ padding: 16 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>Zoho OAuth Secret</span>
            <ShieldCheck size={16} color={sys.zohoConfigured ? "#10b981" : "#f59e0b"} />
          </div>
          <div style={{ marginTop: 8 }}>
            <StatusBadge
              status={sys.zohoConfigured ? "healthy" : "pending"}
              label={sys.zohoConfigured ? "Configured" : "Missing Secret"}
            />
          </div>
          <div className="aw-mono" style={{ fontSize: "0.74rem", color: "var(--text-muted)", marginTop: 8 }}>
            Max CSV: {sys.maxUploadMb || 100} MB
          </div>
        </GlassCard>
      </div>

      {/* Admin CSV Uploaders */}
      <div className="charts-grid-2">
        {manages("native") && (
          <CsvUploadCard
            team="native"
            title="Native CSV Upload"
            expectedFilename="native.csv"
            datasetStatus={datasets.native}
            isAdmin
            onUploadSuccess={loadAdminOverview}
          />
        )}
        {manages("endpoint") && (
          <CsvUploadCard
            team="endpoint"
            title="Endpoint Security CSV Upload"
            expectedFilename="endpoint.csv"
            datasetStatus={datasets.endpoint}
            isAdmin
            onUploadSuccess={loadAdminOverview}
          />
        )}
        {manages("vmdr") && (
          <CsvUploadCard
            team="vmdr"
            title="VMDR CSV Upload"
            expectedFilename="vmdr.csv"
            datasetStatus={datasets.vmdr}
            isAdmin
            onUploadSuccess={loadAdminOverview}
          />
        )}
      </div>

      <AutoSyncCard autoSync={autoSync} teams={managedSpaces} savingTeam={savingAutoSync} onSave={handleSaveAutoSync} />

      <CliqBotCard cliq={cliq} teams={managedSpaces} busyTeam={cliqBusy} onSave={handleSaveCliq} onPreview={handlePreviewCliq} onSendNow={handleSendCliq} />

      {/* Who administers each module (a module admin can only change their own modules) */}
      {(
        <SpaceAccessCard
          teamAccess={spaceAdmins}
          visibleSpaces={managedSpaces}
          accessConfigured
          saving={savingSpaceAdmins}
          onSave={handleSaveSpaceAdmins}
          title="Module Admins"
          saveLabel="Save Module Admins"
          adminList
          description="Choose who administers each module. A module admin manages everything for their own module (data upload and sync, automatic sync, snapshots, rosters, groups, support split, who can access it, history and logs) and can add or remove other admins of that same module, but cannot touch any other module. Use the Zoho email or user-name. Super admins (ADMIN_ZOHO_EMAILS) manage every module."
        />
      )}

      {/* Space access buckets */}
      <SpaceAccessCard
        teamAccess={overview?.teamAccess}
        visibleSpaces={managedSpaces}
        accessConfigured={Boolean(overview?.accessConfigured)}
        saving={savingAccess}
        onSave={handleSaveAccess}
      />

      {/* Roster Configuration */}
      {editableConfig && (
        <GlassCard style={{ padding: 20, display: "grid", gap: 16 }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: "1rem" }}>Team Debugger & Developer Rosters</h3>
              <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                Manage active developer/debugger lists used by the association engine
              </div>
            </div>
            <button type="button" className="aw-btn aw-btn-primary" onClick={handleSaveConfig} disabled={savingConfig}>
              <Save size={15} />
              {savingConfig ? "Saving..." : "Save Roster Changes"}
            </button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14 }}>
            {[
              { title: "Native Debugger Names", field: "nativeDebuggerNames", inputKey: "nativeDbg", space: "native" },
              { title: "Native Developer Names", field: "nativeAssigneeNames", inputKey: "nativeDev", space: "native" },
              { title: "VMDR Debugger Names", field: "vmdrDebuggerNames", inputKey: "vmdrDbg", space: "vmdr" },
              { title: "Endpoint Debugger Names", field: "endpointDebuggerNames", inputKey: "endpointDbg", space: "endpoint" },
              { title: "Endpoint Developer Names", field: "endpointAssigneeNames", inputKey: "endpointDev", space: "endpoint" },
            ].filter((section) => manages(section.space)).map((section) => (
              <div
                key={section.field}
                style={{
                  padding: 14,
                  borderRadius: 12,
                  background: "var(--bg-surface-deep)",
                  border: "1px solid var(--border-subtle)",
                  display: "grid",
                  gap: 10,
                  alignContent: "start",
                }}
              >
                <div style={{ fontSize: "0.84rem", fontWeight: 700 }}>{section.title}</div>
                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    className="aw-input"
                    placeholder="Add username..."
                    value={newInputs[section.inputKey]}
                    onChange={(e) => setNewInputs((p) => ({ ...p, [section.inputKey]: e.target.value }))}
                    onKeyDown={(e) => e.key === "Enter" && addName(section.field, section.inputKey)}
                  />
                  <button
                    type="button"
                    className="aw-btn aw-btn-secondary"
                    onClick={() => addName(section.field, section.inputKey)}
                  >
                    <Plus size={14} />
                  </button>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, maxHeight: 190, overflowY: "auto" }}>
                  {(editableConfig[section.field] || []).map((name) => (
                    <span
                      key={name}
                      className="aw-badge aw-badge-cyan aw-mono"
                      style={{ gap: 6 }}
                    >
                      {name}
                      <button
                        type="button"
                        onClick={() => removeName(section.field, name)}
                        style={{ background: "transparent", border: "none", color: "var(--accent-rose)", cursor: "pointer", padding: 0, display: "grid" }}
                      >
                        <Trash2 size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      {/* VMDR developer grouping (Patch / Vulnerability) */}
      {editableConfig && manages("vmdr") && (
        <VmdrGroupsCard
          groups={overview?.config?.vmdrCurrentGroups || []}
          saving={savingGroups}
          onSave={handleSaveGroups}
        />
      )}

      {/* Support split (day ranges per month) */}
      {editableConfig && (
        <div style={{ display: "grid", gap: 12 }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: "1rem" }}>Support Split</h3>
              <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                Assign day ranges of each month to a support owner. Changes save immediately.
                Months with a mandatory schedule (Native Oct/Nov 2026, VMDR Jul/Sep/Oct/Nov 2026) are fixed by the engine.
              </div>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              {["vmdr", "native", "endpoint"].filter(manages).map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`aw-btn ${supportTeam === t ? "aw-btn-primary" : "aw-btn-secondary"}`}
                  onClick={() => setSupportTeam(t)}
                >
                  {t === "vmdr" ? "VMDR" : t === "native" ? "Native" : "Endpoint"}
                </button>
              ))}
            </div>
          </div>
          <SupportCalendarPanel
            key={supportTeam}
            team={supportTeam}
            months={[
              ...new Set([
                ...supportMonths[supportTeam],
                ...Object.keys(overview?.config?.supportSplitRules?.[supportTeam] || {}),
              ]),
            ]}
            supportRules={overview?.config?.supportSplitRules}
            assigneeOptions={getAssigneeOptions(overview?.config, supportTeam)}
            isAdmin={isAdmin}
            onSaveRules={handleSaveSupportRules}
          />
        </div>
      )}

      {/* History & Log Maintenance (scoped to your modules unless you are a super admin) */}
      {isAdmin && <GlassCard style={{ padding: 20, display: "grid", gap: 14 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: "1rem" }}>History & Log Maintenance</h3>
            <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
              Clear persisted execution snapshots, CSV upload records, or audit logs (click twice to confirm). Module admins clear only the history that belongs to their own modules.
            </div>
          </div>
          {confirmTarget && (
            <button
              type="button"
              className="aw-btn aw-btn-ghost"
              onClick={() => setConfirmTarget(null)}
              style={{ fontSize: "0.78rem" }}
            >
              Cancel Confirmation
            </button>
          )}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          {[
            { target: "runs", label: "Clear Execution History", count: counts.associationRuns },
            { target: "uploads", label: "Clear Upload History", count: counts.uploadHistory },
            { target: "audits", label: "Clear Audit Logs", count: counts.auditLogs },
            {
              target: "all",
              label: "Clear All History & Logs",
              count: counts.associationRuns + counts.uploadHistory + counts.auditLogs,
            },
          ].map((item) => {
            const isConfirming = confirmTarget === item.target;
            const isBusy = clearingTarget === item.target;
            return (
              <button
                key={item.target}
                type="button"
                className={`aw-btn ${isConfirming ? "aw-btn-primary" : "aw-btn-danger"}`}
                disabled={isBusy || item.count === 0}
                onClick={() => handleClearHistory(item.target)}
              >
                <Trash2 size={14} />
                {isBusy
                  ? "Clearing..."
                  : isConfirming
                    ? `Confirm ${item.label}?`
                    : `${item.label} (${item.count})`}
              </button>
            );
          })}
        </div>
      </GlassCard>}

      {/* Administrative Audit Log (scoped to your modules unless you are a super admin) */}
      {isAdmin && <GlassCard style={{ padding: 20 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14, gap: 10 }}>
          <h3 style={{ margin: 0, fontSize: "0.98rem" }}>Security & Administrative Audit Log</h3>
          <span className="aw-badge aw-badge-slate aw-mono">{counts.auditLogs} Entries</span>
        </div>
        {auditLogs.length === 0 ? (
          <div style={{ padding: 24, textAlign: "center", color: "var(--text-muted)" }}>
            No administrative audit events logged yet.
          </div>
        ) : (
          <div className="aw-table-wrap">
            <table className="aw-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.slice(0, 40).map((log) => (
                  <tr key={log.id}>
                    <td className="aw-mono" style={{ fontSize: "0.76rem" }}>
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td>{log.actor}</td>
                    <td className="aw-mono" style={{ fontSize: "0.78rem", color: "var(--accent-cyan)" }}>{log.action}</td>
                    <td className="aw-mono" style={{ fontSize: "0.78rem" }}>{log.target || "-"}</td>
                    <td><StatusBadge status={log.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>}
    </motion.div>
  );
}
