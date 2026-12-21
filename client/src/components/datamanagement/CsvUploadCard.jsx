import React, { useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Lock,
  RefreshCw,
  UploadCloud,
} from "lucide-react";
import { useToast } from "../../context/ToastContext";
import { api, uploadDatasetWithProgress } from "../../services/api";
import GlassCard from "../common/GlassCard";
import StatusBadge from "../common/StatusBadge";

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(idx === 0 ? 0 : 2)} ${units[idx]}`;
}

export default function CsvUploadCard({
  team,
  title,
  expectedFilename,
  datasetStatus,
  isAdmin,
  onUploadSuccess,
  onRequestAdmin,
}) {
  const { pushToast } = useToast();
  const inputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const [syncing, setSyncing] = useState(false);
  const [syncInfo, setSyncInfo] = useState(null);

  // Pull the report straight from Zoho Creator (RMT) instead of exporting + uploading a CSV
  const handleSync = async (dryRun) => {
    if (!isAdmin) {
      onRequestAdmin?.();
      return;
    }
    setSyncing(true);
    setError(null);
    setResult(null);
    setSyncInfo(null);
    try {
      const res = await api.syncDataset(team, dryRun);
      if (dryRun) {
        setSyncInfo(res);
        pushToast({
          type: "success",
          title: "Creator Connection OK",
          message: `${res.report}: ${res.recordCount.toLocaleString()} records, ${res.headers.length} columns.`,
        });
      } else {
        setResult(res);
        pushToast({
          type: "success",
          title: `${title} Synced`,
          message: `Imported ${res.validation?.importedRows?.toLocaleString() || 0} of ${res.recordCount.toLocaleString()} Creator records.`,
        });
        onUploadSuccess?.(res);
      }
    } catch (err) {
      setError(err.message || "Creator sync failed.");
      pushToast({ type: "error", title: `${title} Sync Failed`, message: err.message });
    } finally {
      setSyncing(false);
    }
  };

  const pickFile = (file) => {
    if (!file) return;
    setError(null);
    setResult(null);
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setSelectedFile(null);
      setError("Invalid file type. Only .csv files are accepted.");
      return;
    }
    setSelectedFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    if (!isAdmin) {
      onRequestAdmin?.();
      return;
    }
    setUploading(true);
    setProgress(0);
    setError(null);
    setResult(null);

    try {
      const res = await uploadDatasetWithProgress(team, selectedFile, setProgress);
      setResult(res);
      setSelectedFile(null);
      if (inputRef.current) inputRef.current.value = "";
      pushToast({
        type: "success",
        title: `${title} Updated`,
        message: `Validated ${res.validation?.importedRows?.toLocaleString() || 0} rows and stored ${expectedFilename}.`,
      });
      onUploadSuccess?.(res);
    } catch (err) {
      setError(err.message || "CSV upload failed validation.");
      pushToast({
        type: "error",
        title: `${title} Upload Rejected`,
        message: err.message,
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <GlassCard style={{ padding: 22, display: "grid", gap: 16 }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 12,
              background: team === "native" ? "rgba(255, 138, 76, 0.14)" : team === "endpoint" ? "rgba(20, 184, 166, 0.16)" : "rgba(139, 124, 255, 0.16)",
              border: `1px solid ${team === "native" ? "rgba(255, 138, 76, 0.35)" : team === "endpoint" ? "rgba(20, 184, 166, 0.35)" : "rgba(139, 124, 255, 0.35)"}`,
              display: "grid",
              placeItems: "center",
              color: team === "native" ? "var(--accent-cyan)" : team === "endpoint" ? "#14b8a6" : "var(--accent-indigo)",
            }}
          >
            <FileSpreadsheet size={20} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: "1.02rem" }}>{title}</h3>
            <div className="aw-mono" style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: 2 }}>
              Target: {expectedFilename}
            </div>
          </div>
        </div>
        <StatusBadge
          status={datasetStatus?.ready ? "validated_stored" : "pending"}
          label={datasetStatus?.ready ? "Dataset Ready" : "Missing"}
        />
      </div>

      {/* Active Dataset Metadata (never exposes server disk paths) */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: 10,
          padding: 12,
          borderRadius: 12,
          background: "var(--bg-surface-deep)",
          border: "1px solid var(--border-subtle)",
          fontSize: "0.78rem",
        }}
      >
        <div>
          <div style={{ color: "var(--text-muted)", fontSize: "0.7rem" }}>Active File</div>
          <div className="aw-mono" style={{ fontWeight: 600, marginTop: 2 }}>{expectedFilename}</div>
        </div>
        <div>
          <div style={{ color: "var(--text-muted)", fontSize: "0.7rem" }}>File Size</div>
          <div className="aw-mono" style={{ fontWeight: 600, marginTop: 2 }}>
            {datasetStatus?.exists ? formatBytes(datasetStatus.sizeBytes) : "-"}
          </div>
        </div>
        <div>
          <div style={{ color: "var(--text-muted)", fontSize: "0.7rem" }}>Last Updated</div>
          <div className="aw-mono" style={{ fontWeight: 600, marginTop: 2, fontSize: "0.73rem" }}>
            {datasetStatus?.lastModified
              ? new Date(datasetStatus.lastModified).toLocaleString()
              : datasetStatus?.manifestUpdatedAt || "-"}
          </div>
        </div>
      </div>

      {isAdmin && (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <button type="button" className="aw-btn aw-btn-primary" onClick={() => handleSync(false)} disabled={syncing || uploading}>
            <RefreshCw size={14} className={syncing ? "aw-spin" : ""} />
            {syncing ? "Syncing from Creator..." : "Sync now"}
          </button>
          <button type="button" className="aw-btn aw-btn-secondary" onClick={() => handleSync(true)} disabled={syncing || uploading}>
            Test connection
          </button>
          <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
            Pulls the report from Zoho Creator (RMT). You can still upload a CSV below.
          </span>
        </div>
      )}
      {syncInfo && (
        <div style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border-subtle)", fontSize: "0.76rem", display: "grid", gap: 4 }}>
          <div><strong>{syncInfo.report}</strong>: {syncInfo.recordCount.toLocaleString()} records</div>
          <div className="aw-mono" style={{ color: "var(--text-muted)", wordBreak: "break-word" }}>Columns: {syncInfo.headers.join(", ")}</div>
          {syncInfo.sampleRecord && (
            <details>
              <summary style={{ cursor: "pointer" }}>First record (raw Creator values)</summary>
              <pre className="aw-mono" style={{ margin: "6px 0 0", maxHeight: 220, overflow: "auto", whiteSpace: "pre-wrap", fontSize: "0.7rem" }}>
                {JSON.stringify(syncInfo.sampleRecord, null, 2).slice(0, 6000)}
              </pre>
            </details>
          )}
        </div>
      )}

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (isAdmin) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!isAdmin) {
            onRequestAdmin?.();
            return;
          }
          pickFile(e.dataTransfer.files?.[0]);
        }}
        onClick={() => (isAdmin ? inputRef.current?.click() : onRequestAdmin?.())}
        style={{
          padding: "24px 16px",
          borderRadius: 14,
          border: `1.5px dashed ${dragging ? "#ff8a4c" : "rgba(148, 163, 184, 0.25)"}`,
          background: dragging ? "rgba(255, 138, 76, 0.08)" : "var(--bg-surface-soft)",
          textAlign: "center",
          cursor: "pointer",
          transition: "all 0.18s ease",
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          style={{ display: "none" }}
          onChange={(e) => pickFile(e.target.files?.[0])}
        />
        {isAdmin ? (
          <>
            <UploadCloud size={26} color="#ff8a4c" style={{ marginBottom: 8 }} />
            <div style={{ fontSize: "0.86rem", fontWeight: 600 }}>
              Click or drag & drop <span className="aw-mono">{expectedFilename}</span>
            </div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: 4 }}>
              Validated server-side for ticket_id & created_at before replacing active dataset (max 100 MB)
            </div>
          </>
        ) : (
          <>
            <Lock size={24} color="#f59e0b" style={{ marginBottom: 8 }} />
            <div style={{ fontSize: "0.86rem", fontWeight: 600, color: "var(--accent-amber)" }}>
              Administrator Role Required to Upload
            </div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: 4 }}>
              Click here to unlock administrator privileges
            </div>
          </>
        )}
      </div>

      {/* Selected File Preview */}
      {selectedFile && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: "10px 12px",
            borderRadius: 10,
            background: "rgba(255, 138, 76, 0.08)",
            border: "1px solid rgba(255, 138, 76, 0.26)",
            fontSize: "0.8rem",
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div className="aw-mono" style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {selectedFile.name}
            </div>
            <div style={{ color: "var(--text-secondary)", fontSize: "0.73rem", marginTop: 2 }}>
              {formatBytes(selectedFile.size)} • Selected {new Date(selectedFile.lastModified).toLocaleString()}
            </div>
          </div>
          <button type="button" className="aw-btn aw-btn-primary" onClick={handleUpload} disabled={uploading}>
            {uploading ? `Uploading ${progress}%` : "Validate & Upload"}
          </button>
        </div>
      )}

      {/* Upload Progress */}
      {uploading && (
        <div style={{ display: "grid", gap: 6 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "var(--text-secondary)" }}>
            <span>Streaming & validating CSV structure...</span>
            <span className="aw-mono">{progress}%</span>
          </div>
          <div style={{ height: 6, borderRadius: 999, background: "rgba(148, 163, 184, 0.16)", overflow: "hidden" }}>
            <motion.div
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.2 }}
              style={{ height: "100%", background: "linear-gradient(90deg, #ff6a3d, #10b981)", borderRadius: 999 }}
            />
          </div>
        </div>
      )}

      {/* Result Banner */}
      {result && (
        <div
          style={{
            padding: "11px 13px",
            borderRadius: 10,
            background: "rgba(16, 185, 129, 0.12)",
            border: "1px solid rgba(16, 185, 129, 0.3)",
            fontSize: "0.8rem",
            color: "var(--accent-emerald)",
            display: "flex",
            alignItems: "flex-start",
            gap: 9,
          }}
        >
          <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <strong>Upload & Validation Succeeded:</strong> {result.validation?.importedRows?.toLocaleString()} valid rows imported
            {result.validation?.skippedRows > 0 ? ` (${result.validation.skippedRows} skipped)` : ""}.
            <div style={{ fontSize: "0.73rem", color: "#a7f3d0", marginTop: 2 }}>
              Timestamp: {new Date(result.uploadedAt).toLocaleString()}
            </div>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div
          style={{
            padding: "11px 13px",
            borderRadius: 10,
            background: "rgba(244, 63, 94, 0.12)",
            border: "1px solid rgba(244, 63, 94, 0.3)",
            fontSize: "0.8rem",
            color: "var(--accent-rose)",
            display: "flex",
            alignItems: "flex-start",
            gap: 9,
          }}
        >
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <strong>Validation Failed (Existing dataset preserved):</strong> {error}
          </div>
        </div>
      )}
    </GlassCard>
  );
}
