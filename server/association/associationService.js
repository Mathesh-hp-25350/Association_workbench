import fsp from "node:fs/promises";
import {
  formatMonthLabel,
  monthDesc,
  monthKey,
  normalizeName,
  parseCsv,
  processTeamDataset,
} from "../../shared/associationEngine.js";
import { appendAssociationRun, appendAuditLog, attachUploadSnapshot, readDb } from "../database/store.js";
import {
  ALLOWED_TEAMS,
  getDatasetStatusSummary,
  readManifest,
  resolveSafeDatasetFile,
} from "../uploads/csvManager.js";

const datasetCache = new Map();

export function invalidateDatasetCache(team = null) {
  if (team) {
    datasetCache.delete(team);
  } else {
    datasetCache.clear();
  }
}

export async function loadProcessedTeam(team) {
  if (!ALLOWED_TEAMS[team]) {
    throw Object.assign(new Error("Unknown team"), { statusCode: 400 });
  }
  const db = readDb();
  const configHash = JSON.stringify(db.runtimeConfig);
  const { fileName, filePath } = resolveSafeDatasetFile(team);

  let stat;
  try {
    stat = await fsp.stat(filePath);
  } catch (err) {
    if (err.code === "ENOENT") {
      return {
        team,
        exists: false,
        fileName,
        updatedAt: null,
        importMeta: {
          totalRows: 0,
          importedRows: 0,
          skippedRows: 0,
          headers: [],
          missingEssentialFields: [],
          skippedTicketIds: [],
          skippedReasons: [],
        },
        stats: {
          totalTickets: 0,
          associatedTickets: 0,
          unassociatedTickets: 0,
          associationRate: 0,
          openTickets: 0,
          closedTickets: 0,
          categoryBreakdown: { debugger: 0, developer: 0, support: 0, unassignedSupport: 0 },
          monthsCount: 0,
        },
        assignmentsOverall: {},
        tickets: [],
        config: db.runtimeConfig,
      };
    }
    throw err;
  }

  const cacheKey = `${stat.mtimeMs}:${stat.size}:${configHash}`;
  const cached = datasetCache.get(team);
  if (cached && cached.cacheKey === cacheKey) {
    return cached.data;
  }

  const csvText = await fsp.readFile(filePath, "utf8");
  const parsed = parseCsv(csvText);
  const processed = processTeamDataset(team, parsed, db.runtimeConfig);
  const manifest = await readManifest();

  const data = {
    exists: true,
    fileName,
    updatedAt: manifest[team]?.updatedAt || stat.mtime.toISOString(),
    fileModifiedAt: stat.mtime.toISOString(),
    sizeBytes: stat.size,
    ...processed,
    config: db.runtimeConfig,
  };

  datasetCache.set(team, { cacheKey, data });
  return data;
}

function emptyTeamData() {
  return {
    exists: false,
    stats: {
      totalTickets: 0,
      associatedTickets: 0,
      unassociatedTickets: 0,
      associationRate: 0,
      categoryBreakdown: { debugger: 0, developer: 0, support: 0, unassignedSupport: 0 },
    },
    tickets: [],
  };
}

function localDay(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Association trend: one point per upload date and team, carrying the ticket count of the
 * uploaded data sheet (total rows and still-pending rows at upload time).
 */
function buildAssociationTrend(db, spaces, currentData) {
  const byDayTeam = new Map(); // `${day}|${team}` -> {day, team, total, pending}
  const seenLatest = new Set();

  for (const u of db.uploadHistory) {
    if (u.status !== "validated_stored" || !spaces.includes(u.team)) continue;
    const day = localDay(u.uploadedAt);
    if (!day) continue;
    const key = `${day}|${u.team}`;
    if (byDayTeam.has(key)) continue; // history is newest-first: keep the last upload of the day
    const isLatestForTeam = !seenLatest.has(u.team);
    seenLatest.add(u.team);
    let total = u.snapshot?.totalTickets ?? u.validation?.importedRows ?? null;
    let pending = u.snapshot?.pendingTickets ?? null;
    if (isLatestForTeam && pending === null && currentData[u.team]?.exists) {
      // Older uploads were stored before snapshots existed; the newest one is the live file.
      pending = currentData[u.team].stats.unassociatedTickets;
      total = currentData[u.team].stats.totalTickets;
    }
    byDayTeam.set(key, { day, team: u.team, total, pending });
  }

  // Datasets placed on disk without any recorded upload still get one point (manifest date).
  spaces.forEach((team) => {
    const data = currentData[team];
    if (!data?.exists) return;
    if ([...byDayTeam.values()].some((p) => p.team === team)) return;
    const day = localDay(data.fileModifiedAt || data.updatedAt);
    if (!day) return;
    byDayTeam.set(`${day}|${team}`, {
      day,
      team,
      total: data.stats.totalTickets,
      pending: data.stats.unassociatedTickets,
    });
  });

  const rows = new Map();
  byDayTeam.forEach((p) => {
    const row = rows.get(p.day) || { date: p.day };
    row[`${p.team}Total`] = p.total;
    row[`${p.team}Pending`] = p.pending;
    rows.set(p.day, row);
  });
  return [...rows.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** After a dataset file changed: drop the cache and store this sheet's ticket counts for the dashboard trend. */
export async function recordUploadSnapshot(team, uploadId) {
  invalidateDatasetCache(team);
  try {
    const processed = await loadProcessedTeam(team);
    await attachUploadSnapshot(uploadId, {
      totalTickets: processed.stats.totalTickets,
      pendingTickets: processed.stats.unassociatedTickets,
      associatedTickets: processed.stats.associatedTickets,
    });
  } catch (err) {
    console.warn("[Dataset] Could not record snapshot:", err?.message || err);
  }
}

export async function getDashboardOverview(spaces = ["native", "vmdr", "endpoint"]) {
  const allowed = spaces.filter((t) => ALLOWED_TEAMS[t]);
  const [nativeData, vmdrData, endpointData, datasetStatusAll] = await Promise.all([
    allowed.includes("native") ? loadProcessedTeam("native") : Promise.resolve(emptyTeamData()),
    allowed.includes("vmdr") ? loadProcessedTeam("vmdr") : Promise.resolve(emptyTeamData()),
    allowed.includes("endpoint") ? loadProcessedTeam("endpoint") : Promise.resolve(emptyTeamData()),
    getDatasetStatusSummary(),
  ]);
  const datasetStatus = Object.fromEntries(Object.entries(datasetStatusAll).filter(([team]) => allowed.includes(team)));

  const db = readDb();
  const totalNativeTickets = nativeData.stats.totalTickets;
  const totalVmdrTickets = vmdrData.stats.totalTickets;
  const totalEndpointTickets = endpointData.stats.totalTickets;
  const totalTickets = totalNativeTickets + totalVmdrTickets + totalEndpointTickets;
  const associatedTickets = nativeData.stats.associatedTickets + vmdrData.stats.associatedTickets + endpointData.stats.associatedTickets;
  const unassociatedTickets = nativeData.stats.unassociatedTickets + vmdrData.stats.unassociatedTickets + endpointData.stats.unassociatedTickets;
  const associationSuccessRate = totalTickets > 0
    ? Number(((associatedTickets / totalTickets) * 100).toFixed(2))
    : 0;

  const latestUpload = db.uploadHistory.find((u) => u.status === "validated_stored" && allowed.includes(u.team)) || null;
  const totalAssociationRuns = db.associationRuns.length;
  const associationTrend = buildAssociationTrend(db, allowed, { native: nativeData, vmdr: vmdrData, endpoint: endpointData });

  // Build real monthly activity series across both datasets
  const monthBuckets = new Map();
  const collectMonthStats = (teamName, tickets) => {
    tickets.forEach((t) => {
      const m = t.__month || monthKey(t.created_at);
      const entry = monthBuckets.get(m) || {
        month: m,
        label: formatMonthLabel(m),
        native: 0,
        vmdr: 0,
        endpoint: 0,
        associated: 0,
        unassociated: 0,
        debugger: 0,
        developer: 0,
        support: 0,
      };
      entry[teamName] += 1;
      if (t.__isPending) {
        entry.unassociated += 1;
        const cat = normalizeName(t.__category || "support");
        if (cat === "debugger") entry.debugger += 1;
        else if (cat === "developer") entry.developer += 1;
        else entry.support += 1;
      } else {
        entry.associated += 1;
      }
      monthBuckets.set(m, entry);
    });
  };
  collectMonthStats("native", nativeData.tickets);
  collectMonthStats("vmdr", vmdrData.tickets);
  collectMonthStats("endpoint", endpointData.tickets);

  const monthlyActivity = [...monthBuckets.values()].sort((a, b) => a.month.localeCompare(b.month));

  // Build real trend comparison ONLY if at least 2 historical association runs exist
  let runTrends = null;
  if (db.associationRuns.length >= 2) {
    const latest = db.associationRuns[0];
    const previous = db.associationRuns[1];
    const sumOf = (run, field) => ["native", "vmdr", "endpoint"].reduce((n, t) => n + (run.summary?.[t]?.[field] || 0), 0);
    const latestTotal = sumOf(latest, "totalTickets");
    const prevTotal = sumOf(previous, "totalTickets");
    const latestAssoc = sumOf(latest, "associatedTickets");
    const prevAssoc = sumOf(previous, "associatedTickets");
    const latestRate = latestTotal > 0 ? (latestAssoc / latestTotal) * 100 : 0;
    const prevRate = prevTotal > 0 ? (prevAssoc / prevTotal) * 100 : 0;
    runTrends = {
      totalDelta: latestTotal - prevTotal,
      associatedDelta: latestAssoc - prevAssoc,
      rateDelta: Number((latestRate - prevRate).toFixed(2)),
    };
  }

  // Real data import activity grouped by date from uploadHistory
  const importMap = new Map();
  db.uploadHistory.forEach((u) => {
    const day = String(u.uploadedAt || "").slice(0, 10);
    if (!day) return;
    const entry = importMap.get(day) || { date: day, nativeUploads: 0, vmdrUploads: 0, endpointUploads: 0, failed: 0 };
    if (u.team && !allowed.includes(u.team)) return;
    if (u.status !== "validated_stored") {
      entry.failed += 1;
    } else if (u.team === "native") {
      entry.nativeUploads += 1;
    } else if (u.team === "vmdr") {
      entry.vmdrUploads += 1;
    } else if (u.team === "endpoint") {
      entry.endpointUploads += 1;
    }
    importMap.set(day, entry);
  });
  const importActivity = [...importMap.values()].sort((a, b) => a.date.localeCompare(b.date));

  return {
    kpis: {
      totalNativeTickets,
      totalVmdrTickets,
      totalEndpointTickets,
      totalTickets,
      pendingEndpointTickets: endpointData.stats.unassociatedTickets,
      pendingVmdrTickets: vmdrData.stats.unassociatedTickets,
      pendingNativeTickets: nativeData.stats.unassociatedTickets,
      successfullyAssociatedTickets: associatedTickets,
      unassociatedTickets,
      associationSuccessRate,
      latestDataImport: latestUpload
        ? {
            team: latestUpload.team,
            fileName: latestUpload.fileName,
            uploadedAt: latestUpload.uploadedAt,
            uploadedBy: latestUpload.uploadedBy,
          }
        : datasetStatus.native?.manifestUpdatedAt || datasetStatus.vmdr?.manifestUpdatedAt
          ? {
              team: "shared-data",
              fileName: "native.csv / vmdr.csv",
              uploadedAt: datasetStatus.vmdr?.manifestUpdatedAt || datasetStatus.native?.manifestUpdatedAt,
              uploadedBy: "shared-data manifest",
            }
          : null,
      totalAssociationRuns,
    },
    runTrends,
    distributions: {
      teamDistribution: [
        { name: "Native Team", value: totalNativeTickets, team: "native" },
        { name: "VMDR Team", value: totalVmdrTickets, team: "vmdr" },
        { name: "Endpoint Security Team", value: totalEndpointTickets, team: "endpoint" },
      ],
      associationStatus: [
        { name: "Associated", value: associatedTickets },
        { name: "Unassociated (Pending)", value: unassociatedTickets },
      ],
      categorySplit: {
        native: nativeData.stats.categoryBreakdown,
        vmdr: vmdrData.stats.categoryBreakdown,
        endpoint: endpointData.stats.categoryBreakdown,
      },
    },
    spaces: allowed,
    monthlyActivity,
    importActivity,
    associationTrend,
    recentRuns: db.associationRuns.slice(0, 8),
    datasetStatus,
  };
}

export async function runAssociationProcess({ initiatedBy, triggerType = "manual", teams = ["native", "vmdr", "endpoint"] }) {
  const start = performance.now();
  const targetTeams = teams.filter((t) => ALLOWED_TEAMS[t]);
  if (!targetTeams.length) {
    throw Object.assign(new Error("At least one valid team (native, vmdr, endpoint) is required."), { statusCode: 400 });
  }

  invalidateDatasetCache();
  const [datasetStatus, nativeData, vmdrData, endpointData] = await Promise.all([
    getDatasetStatusSummary(),
    targetTeams.includes("native") ? loadProcessedTeam("native") : Promise.resolve(null),
    targetTeams.includes("vmdr") ? loadProcessedTeam("vmdr") : Promise.resolve(null),
    targetTeams.includes("endpoint") ? loadProcessedTeam("endpoint") : Promise.resolve(null),
  ]);

  const durationMs = Math.max(1, Math.round(performance.now() - start));
  const summary = {};
  if (nativeData) summary.native = nativeData.stats;
  if (vmdrData) summary.vmdr = vmdrData.stats;
  if (endpointData) summary.endpoint = endpointData.stats;

  const all = [nativeData, vmdrData, endpointData];
  const totalProcessed = all.reduce((n, d) => n + (d?.stats.totalTickets || 0), 0);
  const totalAssociated = all.reduce((n, d) => n + (d?.stats.associatedTickets || 0), 0);
  const totalUnassociated = all.reduce((n, d) => n + (d?.stats.unassociatedTickets || 0), 0);

  const runRecord = await appendAssociationRun({
    executedAt: new Date().toISOString(),
    initiatedBy: initiatedBy || "authenticated-user",
    teams: targetTeams,
    triggerType,
    durationMs,
    status: totalProcessed > 0 ? "completed" : "empty_dataset",
    totalProcessed,
    successfullyAssociated: totalAssociated,
    unassociated: totalUnassociated,
    associationRate: totalProcessed > 0 ? Number(((totalAssociated / totalProcessed) * 100).toFixed(2)) : 0,
    summary,
    datasetRefs: {
      native: datasetStatus.native.exists
        ? { fileName: "native.csv", sizeBytes: datasetStatus.native.sizeBytes, lastModified: datasetStatus.native.lastModified }
        : null,
      vmdr: datasetStatus.vmdr.exists
        ? { fileName: "vmdr.csv", sizeBytes: datasetStatus.vmdr.sizeBytes, lastModified: datasetStatus.vmdr.lastModified }
        : null,
      endpoint: datasetStatus.endpoint?.exists
        ? { fileName: "endpoint.csv", sizeBytes: datasetStatus.endpoint.sizeBytes, lastModified: datasetStatus.endpoint.lastModified }
        : null,
    },
  });

  await appendAuditLog({
    actor: initiatedBy,
    action: "ASSOCIATION_RUN_EXECUTED",
    target: targetTeams.join(","),
    status: runRecord.status,
    details: {
      runId: runRecord.id,
      durationMs,
      totalProcessed,
      successfullyAssociated: totalAssociated,
      unassociated: totalUnassociated,
    },
  });

  return runRecord;
}

export async function getAnalyticsReport({ team = "all", startDate = "", endDate = "", spaces = ["native", "vmdr", "endpoint"] } = {}) {
  const wants = (t) => (team === "all" || team === t) && spaces.includes(t);
  const [nativeData, vmdrData, endpointData] = await Promise.all([
    wants("native") ? loadProcessedTeam("native") : Promise.resolve(null),
    wants("vmdr") ? loadProcessedTeam("vmdr") : Promise.resolve(null),
    wants("endpoint") ? loadProcessedTeam("endpoint") : Promise.resolve(null),
  ]);

  const combined = [];
  if (nativeData) combined.push(...nativeData.tickets.map((t) => ({ ...t, __team: "native" })));
  if (vmdrData) combined.push(...vmdrData.tickets.map((t) => ({ ...t, __team: "vmdr" })));
  if (endpointData) combined.push(...endpointData.tickets.map((t) => ({ ...t, __team: "endpoint" })));

  const filtered = combined.filter((t) => {
    const isoDay = String(t.created_at || "").slice(0, 10);
    if (startDate && isoDay < startDate) return false;
    if (endDate && isoDay > endDate) return false;
    return true;
  });

  const total = filtered.length;
  const associated = filtered.filter((t) => !t.__isPending).length;
  const unassociated = total - associated;
  const rate = total > 0 ? Number(((associated / total) * 100).toFixed(2)) : 0;

  // Monthly trend
  const monthlyMap = new Map();
  filtered.forEach((t) => {
    const m = t.__month || monthKey(t.created_at);
    const entry = monthlyMap.get(m) || {
      month: m,
      label: formatMonthLabel(m),
      total: 0,
      associated: 0,
      unassociated: 0,
      rate: 0,
    };
    entry.total += 1;
    if (t.__isPending) entry.unassociated += 1;
    else entry.associated += 1;
    entry.rate = entry.total > 0 ? Number(((entry.associated / entry.total) * 100).toFixed(2)) : 0;
    monthlyMap.set(m, entry);
  });
  const monthlyTrend = [...monthlyMap.values()].sort((a, b) => a.month.localeCompare(b.month));

  // Unassociated ticket analysis by module, classification, and state
  const moduleCounts = new Map();
  const classificationCounts = new Map();
  const stateCounts = new Map();
  const categoryCounts = { debugger: 0, developer: 0, support: 0 };

  filtered
    .filter((t) => t.__isPending)
    .forEach((t) => {
      const mod = String(t.module || "Unspecified").trim() || "Unspecified";
      moduleCounts.set(mod, (moduleCounts.get(mod) || 0) + 1);

      const cls = String(t.ticket_classification || "Unspecified").trim() || "Unspecified";
      classificationCounts.set(cls, (classificationCounts.get(cls) || 0) + 1);

      const st = String(t.status || "Unknown").trim() || "Unknown";
      stateCounts.set(st, (stateCounts.get(st) || 0) + 1);

      const cat = normalizeName(t.__category || "support");
      if (cat === "debugger") categoryCounts.debugger += 1;
      else if (cat === "developer") categoryCounts.developer += 1;
      else categoryCounts.support += 1;
    });

  const toSortedArray = (map, limit = 10) =>
    [...map.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);

  const db = readDb();
  const performanceHistory = db.associationRuns
    .slice(0, 20)
    .reverse()
    .map((r) => ({
      id: r.id.slice(0, 8),
      executedAt: r.executedAt,
      durationMs: r.durationMs,
      totalProcessed: r.totalProcessed,
    }));

  const uploadFrequencyMap = new Map();
  db.uploadHistory.forEach((u) => {
    if (u.team && !spaces.includes(u.team)) return;
    const day = String(u.uploadedAt || "").slice(0, 10);
    if (!day) return;
    const item = uploadFrequencyMap.get(day) || { date: day, uploads: 0, success: 0, failed: 0 };
    item.uploads += 1;
    if (u.status === "validated_stored") item.success += 1;
    else item.failed += 1;
    uploadFrequencyMap.set(day, item);
  });

  return {
    summary: {
      total,
      associated,
      unassociated,
      associationRate: rate,
      nativeTotal: nativeData ? filtered.filter((t) => t.__team === "native").length : 0,
      vmdrTotal: vmdrData ? filtered.filter((t) => t.__team === "vmdr").length : 0,
      endpointTotal: endpointData ? filtered.filter((t) => t.__team === "endpoint").length : 0,
    },
    monthlyTrend,
    unassociatedBreakdown: {
      byCategory: [
        { name: "Debugger Involved", count: categoryCounts.debugger },
        { name: "Developer Involved", count: categoryCounts.developer },
        { name: "Support Involved", count: categoryCounts.support },
      ],
      byModule: toSortedArray(moduleCounts, 10),
      byClassification: toSortedArray(classificationCounts, 10),
      byState: toSortedArray(stateCounts, 8),
    },
    uploadFrequency: [...uploadFrequencyMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
    processingPerformance: performanceHistory,
  };
}

export function sortMonthsDesc(months) {
  return [...months].sort(monthDesc);
}
