import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Play, RefreshCw, Shield } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { pageVariants } from "../animations/variants";
import AdminElevateModal from "../components/common/AdminElevateModal";
import GlassCard from "../components/common/GlassCard";
import { TableSkeleton } from "../components/common/SkeletonLoader";
import StatusBadge from "../components/common/StatusBadge";
import CsvUploadCard from "../components/datamanagement/CsvUploadCard";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../services/api";

function formatBytes(bytes) {
  if (!bytes) return "-";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function DataManagementPage() {
  const { isAdmin, spaces, managedSpaces } = useAuth();
  const anyAdmin = isAdmin || managedSpaces.length > 0;
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [statusData, setStatusData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [elevateOpen, setElevateOpen] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getDatasetsStatus();
      setStatusData(res);
    } catch (err) {
      pushToast({ type: "error", title: "Failed to Load Dataset Status", message: err.message });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleRunAssociation = async () => {
    if (!anyAdmin) {
      setElevateOpen(true);
      return;
    }
    setRunning(true);
    try {
      const res = await api.runAssociation(isAdmin ? ["native", "vmdr"] : managedSpaces, "snapshot");
      pushToast({
        type: "success",
        title: "Snapshot Recorded",
        message: `Processed ${res.run.totalProcessed.toLocaleString()} tickets (${res.run.durationMs} ms).`,
      });
      navigate("/");
    } catch (err) {
      pushToast({ type: "error", title: "Execution Failed", message: err.message });
    } finally {
      setRunning(false);
    }
  };

  if (loading && !statusData) {
    return <TableSkeleton rows={6} />;
  }

  const datasets = statusData?.datasets || {};
  const history = statusData?.uploadHistory || [];
  const bothReady = Boolean(datasets.native?.ready && datasets.vmdr?.ready);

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
          <h2 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 700 }}>CSV Data Management</h2>
          <p style={{ margin: "4px 0 0", fontSize: "0.86rem", color: "var(--text-secondary)" }}>
            Upload, validate, and atomically store <code>native.csv</code>, <code>vmdr.csv</code> and <code>endpoint.csv</code> into the shared dataset store without manual file copying.
          </p>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          {!anyAdmin && (
            <button type="button" className="aw-btn aw-btn-secondary" onClick={() => setElevateOpen(true)}>
              <Shield size={15} />
              Unlock Admin Upload
            </button>
          )}
          <button type="button" className="aw-btn aw-btn-secondary" onClick={loadStatus}>
            <RefreshCw size={15} />
            Refresh Status
          </button>
        </div>
      </div>

      {/* Controlled Workflow Bar */}
      <GlassCard
        style={{
          padding: 18,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 14,
          borderColor: bothReady ? "rgba(16, 185, 129, 0.3)" : "var(--border-subtle)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <CheckCircle2 size={20} color={bothReady ? "#10b981" : "#f59e0b"} />
          <div>
            <div style={{ fontWeight: 700, fontSize: "0.94rem" }}>
              {bothReady
                ? "Both Native & VMDR Datasets Are Ready"
                : "Waiting for Both Datasets to Be Ready"}
            </div>
            <div style={{ fontSize: "0.79rem", color: "var(--text-secondary)" }}>
              Record a snapshot to log the actual current ticket counts of the loaded datasets.
            </div>
          </div>
        </div>

        <button
          type="button"
          className="aw-btn aw-btn-primary"
          disabled={!bothReady || running}
          onClick={handleRunAssociation}
        >
          <Play size={15} />
          {running ? "Recording..." : "Run new snapshot"}
          <ArrowRight size={15} />
        </button>
      </GlassCard>

      {/* Two Separate Upload Sections */}
      <div className="charts-grid-2">
        {spaces.includes("native") && <CsvUploadCard
          team="native"
          title="Native Team Dataset"
          expectedFilename="native.csv"
          datasetStatus={datasets.native}
          isAdmin={managedSpaces.includes("native")}
          onUploadSuccess={loadStatus}
          onRequestAdmin={() => setElevateOpen(true)}
        />}
        {spaces.includes("endpoint") && <CsvUploadCard
          team="endpoint"
          title="Endpoint Security Dataset"
          expectedFilename="endpoint.csv"
          datasetStatus={datasets.endpoint}
          isAdmin={managedSpaces.includes("endpoint")}
          onUploadSuccess={loadStatus}
          onRequestAdmin={() => setElevateOpen(true)}
        />}
        {spaces.includes("vmdr") && <CsvUploadCard
          team="vmdr"
          title="VMDR Team Dataset"
          expectedFilename="vmdr.csv"
          datasetStatus={datasets.vmdr}
          isAdmin={managedSpaces.includes("vmdr")}
          onUploadSuccess={loadStatus}
          onRequestAdmin={() => setElevateOpen(true)}
        />}
      </div>

      {/* Upload Audit History */}
      <GlassCard style={{ padding: 20 }}>
        <div style={{ marginBottom: 14 }}>
          <h3 style={{ margin: 0, fontSize: "0.98rem" }}>CSV Upload Audit History</h3>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
            Chronological record of validated uploads and rejected invalid files
          </div>
        </div>

        {history.length === 0 ? (
          <div style={{ padding: 24, textAlign: "center", color: "var(--text-muted)", fontSize: "0.84rem" }}>
            No uploads recorded yet through the Workbench interface.
          </div>
        ) : (
          <div className="aw-table-wrap">
            <table className="aw-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Dataset</th>
                  <th>Original File</th>
                  <th>Size</th>
                  <th>Imported / Skipped</th>
                  <th>Uploaded By</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr key={item.id}>
                    <td className="aw-mono" style={{ fontSize: "0.77rem" }}>
                      {new Date(item.uploadedAt).toLocaleString()}
                    </td>
                    <td>
                      <span className="aw-badge aw-badge-cyan">{String(item.team || "").toUpperCase()}</span>
                    </td>
                    <td className="aw-mono" style={{ fontSize: "0.78rem" }}>{item.originalName}</td>
                    <td className="aw-mono">{formatBytes(item.bytes)}</td>
                    <td className="aw-mono">
                      {item.validation?.ok
                        ? `${item.validation.importedRows} / ${item.validation.skippedRows}`
                        : item.validation?.error || "Rejected"}
                    </td>
                    <td>{item.uploadedBy}</td>
                    <td><StatusBadge status={item.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      <AdminElevateModal open={elevateOpen} onClose={() => setElevateOpen(false)} />
    </motion.div>
  );
}
