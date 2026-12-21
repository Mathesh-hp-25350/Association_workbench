/**
 * Shared Association Workbench Engine
 * Preserves 100% of the CSV parsing, normalization, categorization,
 * VMDR group routing, support day-range splits, and canonicalization
 * from the original Association Workbench (app.js).
 */

export const DEFAULT_SHARED_CONFIG = {
  // Endpoint Security uses Native-style routing (debugger -> developer -> support); rosters start empty.
  endpointDebuggerNames: [],
  endpointAssigneeNames: [],
  nativeDebuggerNames: [
    "giri.r",
    "jayamurugan.rp",
    "srinivasa.rajarathinam",
    "aravindsiva.s",
    "mohanprasath.sj",
    "harish.krishnan",
    "thamarai.priya",
    "abirami.iyyappan",
    "vigneshwaran.ad",
    "punith.anguraj",
  ],
  nativeAssigneeNames: [
    "sundaramoorthy.s",
    "kalaiyarasi.ls",
    "paripugazh.m",
    "jayachithra.n",
    "rajasridhar.rm",
    "sujay.r",
    "madavan.k",
    "logashri.sr",
    "prabhu.dn",
    "harish.marimuthu",
    "anjaliraj.a",
    "manigandan.b",
    "sathasin.palraj",
    "esakki.rc",
    "vishwajith.s",
    "deepeshraj.s",
    "vignesh.sj",
    "subramanian.e",
    "naveen.ja",
    "lingeshwaran.m",
  ],
  vmdrDebuggerNames: [
    "giri.r",
    "dheenadayalan.nagarajan",
    "chandru.murugan",
    "sarath.palanisamy",
    "rithik.r",
    "jeswin.dany",
    "abirami.iyyappan",
    "jamuna.raghu",
    "thamarai.priya",
    "punith.anguraj",
    "mathesh.hp",
    "aravindsiva.s",
    "thamizhvendhan.v",
    "abimanyu.s",
    "navya.nj",
  ],
  vmdrDeveloperGroups: [
    {
      id: "default-1",
      assignee: "thamarai.priya",
      developers: ["vijay.raghavan", "ranjith.rm", "ranjithkumar.a", "chriskavin.romanus"],
    },
    {
      id: "default-2",
      assignee: "punith.anguraj",
      developers: ["esakkimuthu.p", "vishnupriyan.sp", "rajeshwari.c", "meena.babu", "krishprasanna.cr"],
    },
    {
      id: "default-3",
      assignee: "chandru.murugan",
      developers: ["sunithadevi.p", "ragothaman.g", "gopisankar.v", "vignesh.ravi", "rasheethkhan.m"],
    },
    {
      id: "default-4",
      assignee: "sarath.palanisamy",
      developers: ["poovizhi.rc", "aarthi.mp"],
    },
    {
      id: "default-5",
      assignee: "jamuna.raghu",
      developers: ["aravindraja.s", "kaviarasu.selvaraj", "santhosh.gr"],
    },
    {
      id: "default-6",
      assignee: "abirami.iyyappan",
      developers: [
        "jyoti.k",
        "saranraj.mk",
        "kabilan.sm",
        "srihari.rr",
        "manav.nair",
        "kantharhuban.rp",
        "gunalan.mp",
        "kamalesh.santhanakrishnan",
        "arul.pandian",
      ],
    },
    {
      id: "default-7",
      assignee: "dheenadayalan.nagarajan",
      developers: ["aruna.km", "aswin.k", "sujay.r", "logashri.sr", "sharanprasad.s"],
    },
    {
      id: "default-8",
      assignee: "vivekanantharajeswaran.s",
      developers: ["pravinkumar.p", "vivekanantharajeswaran.s"],
    },
  ],
  supportSplitRules: {
    endpoint: {},
    native: {
      "2026-01": [
        { start: 1, end: 5, assignee: "aravindsiva.s" },
        { start: 6, end: 10, assignee: "jayamurugan.rp" },
        { start: 11, end: 15, assignee: "giri.r" },
        { start: 16, end: 20, assignee: "harish.krishnan" },
        { start: 21, end: 25, assignee: "mohanprasath.sj" },
        { start: 26, end: 30, assignee: "srinivasa.rajarathinam" },
      ],
      "2026-02": [
        { start: 1, end: 4, assignee: "srinivasa.rajarathinam" },
        { start: 5, end: 8, assignee: "aravindsiva.s" },
        { start: 9, end: 12, assignee: "jayamurugan.rp" },
        { start: 13, end: 16, assignee: "giri.r" },
        { start: 17, end: 20, assignee: "harish.krishnan" },
        { start: 21, end: 24, assignee: "mohanprasath.sj" },
        { start: 25, end: 28, assignee: "vigneshwaran.ad" },
      ],
      "2026-03": [
        { start: 1, end: 4, assignee: "vigneshwaran.ad" },
        { start: 5, end: 8, assignee: "srinivasa.rajarathinam" },
        { start: 9, end: 13, assignee: "aravindsiva.s" },
        { start: 14, end: 18, assignee: "jayamurugan.rp" },
        { start: 19, end: 23, assignee: "giri.r" },
        { start: 24, end: 27, assignee: "harish.krishnan" },
        { start: 28, end: 31, assignee: "mohanprasath.sj" },
      ],
      "2026-04": [
        { start: 1, end: 4, assignee: "mohanprasath.sj" },
        { start: 5, end: 8, assignee: "vigneshwaran.ad" },
        { start: 9, end: 13, assignee: "srinivasa.rajarathinam" },
        { start: 14, end: 18, assignee: "aravindsiva.s" },
        { start: 19, end: 23, assignee: "jayamurugan.rp" },
        { start: 24, end: 27, assignee: "giri.r" },
        { start: 28, end: 30, assignee: "harish.krishnan" },
      ],
      "2026-05": [
        { start: 1, end: 4, assignee: "harish.krishnan" },
        { start: 5, end: 8, assignee: "mohanprasath.sj" },
        { start: 9, end: 13, assignee: "vigneshwaran.ad" },
        { start: 14, end: 18, assignee: "srinivasa.rajarathinam" },
        { start: 19, end: 23, assignee: "aravindsiva.s" },
        { start: 24, end: 27, assignee: "jayamurugan.rp" },
        { start: 28, end: 31, assignee: "giri.r" },
      ],
      "2026-06": [
        { start: 1, end: 4, assignee: "giri.r" },
        { start: 5, end: 8, assignee: "harish.krishnan" },
        { start: 9, end: 13, assignee: "mohanprasath.sj" },
        { start: 14, end: 18, assignee: "vigneshwaran.ad" },
        { start: 19, end: 23, assignee: "srinivasa.rajarathinam" },
        { start: 24, end: 27, assignee: "aravindsiva.s" },
        { start: 28, end: 30, assignee: "jayamurugan.rp" },
      ],
      "2026-07": [
        { start: 1, end: 4, assignee: "jayamurugan.rp" },
        { start: 5, end: 8, assignee: "giri.r" },
        { start: 9, end: 13, assignee: "harish.krishnan" },
        { start: 14, end: 18, assignee: "mohanprasath.sj" },
        { start: 19, end: 23, assignee: "vigneshwaran.ad" },
        { start: 24, end: 27, assignee: "srinivasa.rajarathinam" },
        { start: 28, end: 31, assignee: "aravindsiva.s" },
      ],
      "2026-08": [
        { start: 1, end: 4, assignee: "aravindsiva.s" },
        { start: 5, end: 8, assignee: "jayamurugan.rp" },
        { start: 9, end: 13, assignee: "giri.r" },
        { start: 14, end: 18, assignee: "harish.krishnan" },
        { start: 19, end: 23, assignee: "mohanprasath.sj" },
        { start: 24, end: 27, assignee: "vigneshwaran.ad" },
        { start: 28, end: 31, assignee: "srinivasa.rajarathinam" },
      ],
      "2026-09": [
        { start: 1, end: 4, assignee: "srinivasa.rajarathinam" },
        { start: 5, end: 8, assignee: "aravindsiva.s" },
        { start: 9, end: 13, assignee: "jayamurugan.rp" },
        { start: 14, end: 18, assignee: "giri.r" },
        { start: 19, end: 23, assignee: "harish.krishnan" },
        { start: 24, end: 27, assignee: "mohanprasath.sj" },
        { start: 28, end: 30, assignee: "vigneshwaran.ad" },
      ],
      "2026-10": [
        { start: 1, end: 4, assignee: "giri.r" },
        { start: 5, end: 8, assignee: "srinivasa.rajarathinam" },
        { start: 9, end: 13, assignee: "aravindsiva.s" },
        { start: 14, end: 18, assignee: "jayamurugan.rp" },
        { start: 19, end: 23, assignee: "vigneshwaran.ad" },
        { start: 24, end: 27, assignee: "harish.krishnan" },
        { start: 28, end: 31, assignee: "mohanprasath.sj" },
      ],
      "2026-11": [
        { start: 1, end: 4, assignee: "mohanprasath.sj" },
        { start: 5, end: 8, assignee: "vigneshwaran.ad" },
        { start: 9, end: 13, assignee: "srinivasa.rajarathinam" },
        { start: 14, end: 18, assignee: "punith.anguraj" },
        { start: 19, end: 22, assignee: "jayamurugan.rp" },
        { start: 23, end: 26, assignee: "abirami.iyyappan" },
        { start: 27, end: 30, assignee: "harish.krishnan" },
      ],
    },
    vmdr: {
      "2026-04": [
        { start: 1, end: 5, assignee: "jamuna.raghu" },
        { start: 6, end: 10, assignee: "chandru.murugan" },
        { start: 11, end: 15, assignee: "sarath.palanisamy" },
        { start: 16, end: 20, assignee: "abirami.iyyappan" },
        { start: 21, end: 25, assignee: "thamarai.priya" },
        { start: 26, end: 30, assignee: "punith.anguraj" },
      ],
      "2026-05": [
        { start: 1, end: 5, assignee: "punith.anguraj" },
        { start: 6, end: 10, assignee: "jamuna.raghu" },
        { start: 11, end: 15, assignee: "chandru.murugan" },
        { start: 16, end: 20, assignee: "sarath.palanisamy" },
        { start: 21, end: 25, assignee: "abirami.iyyappan" },
        { start: 26, end: 31, assignee: "thamarai.priya" },
      ],
      "2026-06": [
        { start: 1, end: 5, assignee: "thamarai.priya" },
        { start: 6, end: 10, assignee: "punith.anguraj" },
        { start: 11, end: 15, assignee: "jamuna.raghu" },
        { start: 16, end: 20, assignee: "chandru.murugan" },
        { start: 21, end: 25, assignee: "sarath.palanisamy" },
        { start: 26, end: 30, assignee: "abirami.iyyappan" },
      ],
      "2026-07": [
        { start: 1, end: 5, assignee: "dheenadayalan.nagarajan" },
        { start: 6, end: 9, assignee: "abirami.iyyappan" },
        { start: 10, end: 13, assignee: "thamarai.priya" },
        { start: 14, end: 17, assignee: "punith.anguraj" },
        { start: 18, end: 22, assignee: "jamuna.raghu" },
        { start: 23, end: 26, assignee: "chandru.murugan" },
        { start: 27, end: 31, assignee: "sarath.palanisamy" },
      ],
      "2026-08": [
        { start: 1, end: 5, assignee: "sarath.palanisamy" },
        { start: 6, end: 9, assignee: "dheenadayalan.nagarajan" },
        { start: 10, end: 13, assignee: "abirami.iyyappan" },
        { start: 14, end: 17, assignee: "thamarai.priya" },
        { start: 18, end: 22, assignee: "punith.anguraj" },
        { start: 23, end: 27, assignee: "jamuna.raghu" },
        { start: 28, end: 31, assignee: "chandru.murugan" },
      ],
      "2026-09": [
        { start: 1, end: 5, assignee: "chandru.murugan" },
        { start: 6, end: 9, assignee: "sarath.palanisamy" },
        { start: 10, end: 13, assignee: "dheenadayalan.nagarajan" },
        { start: 14, end: 17, assignee: "abirami.iyyappan" },
        { start: 18, end: 22, assignee: "thamarai.priya" },
        { start: 23, end: 27, assignee: "punith.anguraj" },
        { start: 28, end: 31, assignee: "jamuna.raghu" },
      ],
      "2026-10": [
        { start: 1, end: 5, assignee: "jamuna.raghu" },
        { start: 6, end: 9, assignee: "punith.anguraj" },
        { start: 10, end: 13, assignee: "sarath.palanisamy" },
        { start: 14, end: 17, assignee: "dheenadayalan.nagarajan" },
        { start: 18, end: 22, assignee: "abirami.iyyappan" },
        { start: 23, end: 27, assignee: "thamarai.priya" },
        { start: 28, end: 31, assignee: "chandru.murugan" },
      ],
      "2026-11": [
        { start: 1, end: 4, assignee: "chandru.murugan" },
        { start: 5, end: 8, assignee: "jamuna.raghu" },
        { start: 9, end: 13, assignee: "abimanyu.s" },
        { start: 14, end: 18, assignee: "sarath.palanisamy" },
        { start: 19, end: 22, assignee: "dheenadayalan.nagarajan" },
        { start: 23, end: 26, assignee: "giri.r" },
        { start: 27, end: 30, assignee: "thamarai.priya" },
      ],
    },
  },
};

export const VMDR_REQUIRED_DEVELOPER_GROUPS = {
  "abimanyu.s": ["mathesh.hp"],
  "thamarai.priya": ["srivatchan.mm"],
  "jamuna.raghu": ["arunmanikandan.k"],
};

export const VMDR_DEVELOPER_GROUPS_FROM_OCTOBER_2026 = [
  { assignee: "giri.r", section: "Patch", label: "Giri - Server", developers: ["vijay.raghavan", "ranjith.rm", "ranjithkumar.a", "chriskavin.romanus", "sarvesh.s"] },
  { assignee: "jamuna.raghu", section: "Patch", label: "Jamuna - Deployment", developers: ["jyoti.k", "saranraj.mk", "kabilan.sm", "srihari.rr", "manav.nair", "kantharhuban.rp", "gunalan.mp", "kamalesh.santhanakrishnan", "arul.pandian", "arunmanikandan.k"] },
  { assignee: "abimanyu.s", section: "Patch", label: "Abimanyu - Windows agent", developers: ["aravindraja.s", "kaviarasu.selvaraj", "santhosh.gr", "sureshkumar.t", "mathesh.hp"] },
  { assignee: "chandru.murugan", section: "Patch", label: "Chandru - Linux agent", developers: ["aruna.km", "aswin.k", "sujay.r", "logashri.sr", "sharanprasad.s"] },
  { assignee: "vivekanantharajeswaran.s", section: "Patch", label: "Vivek - Mac Agent", developers: ["pravinkumar.p", "vivekanantharajeswaran.s"] },
  { assignee: "dheenadayalan.nagarajan", section: "Patch", label: "Dheena - Integration", developers: ["poovizhi.rc", "aarthi.mp", "rajeshwari.c"] },
  { assignee: "thamarai.priya", section: "Vulnerability", label: "Thamarai - Server", developers: ["esakkimuthu.p", "meena.babu", "krishprasanna.cr", "srivatchan.mm"] },
  { assignee: "sarath.palanisamy", section: "Vulnerability", label: "Sarath - Agent", developers: ["ragothaman.g", "vishnupriyan.sp"] },
  { assignee: "abirami.iyyappan", section: "Vulnerability", label: "Abirami - Others", developers: ["sunithadevi.p", "gopisankar.v", "vignesh.ravi", "rasheethkhan.m", "anoop.vnc", "naveenrathnam.s"] },
];

export const VMDR_NOVEMBER_DEVELOPER_ASSIGNEES = {
  "sunithadevi.p": "sarath.palanisamy",
  "gopisankar.v": "sarath.palanisamy",
  "vignesh.ravi": "chandru.murugan",
  "rasheethkhan.m": "dheenadayalan.nagarajan",
  "anoop.vnc": "giri.r",
  "naveenrathnam.s": "giri.r",
};

export const VMDR_DEVELOPER_GROUPS_FROM_NOVEMBER_2026 = VMDR_DEVELOPER_GROUPS_FROM_OCTOBER_2026
  .map((group) => ({
    ...group,
    developers: [
      ...group.developers.filter((name) => !Object.prototype.hasOwnProperty.call(VMDR_NOVEMBER_DEVELOPER_ASSIGNEES, name)),
      ...Object.entries(VMDR_NOVEMBER_DEVELOPER_ASSIGNEES)
        .filter(([, assignee]) => assignee === group.assignee)
        .map(([developer]) => developer),
    ],
  }))
  .filter((group) => group.developers.length);

export const TEAM_CONFIG = {
  endpoint: {
    label: "Endpoint Security Team",
    subtabs: [
      { id: "endpoint_overall", label: "Overall Pending" },
      { id: "endpoint_debugger", label: "Debugger Involved" },
      { id: "endpoint_developer", label: "Developer Involved" },
      { id: "endpoint_support", label: "Support Involved" },
    ],
  },
  native: {
    label: "Native Team",
    subtabs: [
      { id: "native_overall", label: "Overall Pending" },
      { id: "native_debugger", label: "Debugger Involved" },
      { id: "native_developer", label: "Developer Involved" },
      { id: "native_support", label: "Support Involved" },
    ],
  },
  vmdr: {
    label: "VMDR Team",
    subtabs: [
      { id: "vmdr_overall", label: "Overall Pending" },
      { id: "vmdr_debugger", label: "Debugger Involved" },
      { id: "vmdr_developer", label: "Developer Involved" },
      { id: "vmdr_support", label: "Support Involved" },
    ],
  },
};

export const COLUMN_LABELS = {
  ticket_id: "Support Ticket ID",
  ticket_url: "Support Ticket URL",
  support_ticket_status: "Support Ticket Status",
  ticket_classification: "Ticket Classification",
  developers: "Developers",
  module: "Support Issue Module",
  ai_suggested_tag: "AI Suggested Tag",
  created_at: "Ticket Created Time",
  status: "Support Ticket State",
  ticket_closed_time: "Ticket Closed Time",
  modulelastupdatedby_empmail: "Modulelastupdatedby Empmail",
  modulelastupdatedtime: "Modulelastupdatedtime",
};

export const VISIBLE_COLUMN_KEYS = [
  "ticket_id",
  "ticket_url",
  "module",
  "ticket_classification",
  "support_ticket_status",
  "status",
  "developer_involved",
  "developers",
  "created_at",
  "ticket_closed_time",
  "modulelastupdatedby_empmail",
  "modulelastupdatedtime",
];

export const DEFAULT_VISIBLE_COLUMNS = [
  "ticket_id",
  "ticket_url",
  "module",
  "developers",
  "created_at",
  "status",
];

export const FIELD_ALIASES = {
  ticket_id: ["ticket_id", "support_ticket_id", "id", "case_id", "ticket", "ticket_number", "ticketnumber", "incident_id", "sr_number", "workorderid"],
  ticket_url: ["ticket_url", "support_ticket_url", "url", "link", "ticket_link", "case_link", "href"],
  ticket_classification: ["ticket_classification", "ticketclassification", "classification", "category", "type", "subtype", "ticket_type"],
  developers: ["developers", "developer", "developer_field", "developer_name", "developer_names", "assigned_developers", "dev_owner"],
  module: ["module", "support_issue_module", "support_ticket_module", "component", "product_module", "product", "feature", "sub_module"],
  ai_suggested_tag: ["ai_suggested_tag", "ai_tag", "suggested_tag", "ai_suggested_tags", "genai_tag"],
  created_at: ["created_at", "created_time", "created", "ticketcreatedtime", "date", "created_date", "open_time", "opened_at", "createdon"],
  developer_involved: ["developer_involved", "debugger_involved", "dev_involved", "developerinvolved"],
  association_id: ["association_id", "consultation_id", "issue_id", "consultationid", "associationid", "associated_id", "associateduserid", "associated_user_id"],
  support_ticket_status: ["support_ticket_status", "ticket_status"],
  status: ["status", "support_ticket_state", "state", "current_status"],
  ticket_closed_time: ["ticket_closed_time", "closed_time", "ticketclosedtime"],
  modulelastupdatedby_empmail: ["modulelastupdatedby_empmail", "module_last_updated_by_empmail"],
  modulelastupdatedtime: ["modulelastupdatedtime", "module_last_updated_time"],
};

export const ESSENTIAL_FIELDS = ["ticket_id", "created_at"];

export function normalizeName(name) {
  return String(name || "").trim().toLowerCase();
}

export function splitNames(value) {
  return String(value || "")
    .split(/[;,\n|/]+/)
    .map((v) => normalizeName(v))
    .filter(Boolean);
}

/** Unwraps a JSON link cell like {"value":"123","url":"https://..."} left by earlier syncs. */
export function unwrapJsonCell(value, wantUrl = false) {
  const text = String(value ?? "").trim();
  if (!text.startsWith("{") || !text.endsWith("}")) return value;
  try {
    const obj = JSON.parse(text);
    if (obj && typeof obj === "object") {
      if (wantUrl && obj.url) return String(obj.url);
      if (obj.value !== undefined) return String(obj.value);
      if (obj.url) return String(obj.url);
    }
  } catch {
    // not JSON - leave as is
  }
  return value;
}

export function normalizeTicketUrl(value) {
  const text = String(unwrapJsonCell(value, true) || "").trim();
  if (!text) return "";
  const href = text.match(/href=['"]([^'"]+)['"]/i);
  if (href && href[1]) return href[1];
  return text.replace(/<[^>]+>/g, "").trim();
}

export function normalizeHeader(h) {
  return String(h || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function countDelimiterInLine(line, delimiter) {
  let inQuotes = false;
  let count = 0;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (!inQuotes && ch === delimiter) count += 1;
  }
  return count;
}

export function detectDelimiter(text) {
  const firstLine = String(text || "").split(/\r?\n/).find((line) => line.trim().length > 0) || "";
  const candidates = [",", "\t", ";", "|"];
  let best = ",";
  let bestCount = -1;

  candidates.forEach((candidate) => {
    const count = countDelimiterInLine(firstLine, candidate);
    if (count > bestCount) {
      bestCount = count;
      best = candidate;
    }
  });
  return best;
}

export function parseCsvRows(text, delimiter) {
  const rows = [];
  let row = [];
  let value = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        value += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === delimiter && !inQuotes) {
      row.push(value);
      value = "";
      continue;
    }
    if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(value);
      rows.push(row);
      row = [];
      value = "";
      continue;
    }
    value += ch;
  }

  if (value.length || row.length) {
    row.push(value);
    rows.push(row);
  }
  return rows;
}

export function parseCsv(text) {
  const cleanText = String(text || "").replace(/^\uFEFF/, "");
  const delimiter = detectDelimiter(cleanText);
  const rows = parseCsvRows(cleanText, delimiter).filter((row) =>
    row.some((cell) => String(cell || "").trim() !== "")
  );
  if (!rows.length) return { headers: [], rows: [] };

  const headers = rows[0].map((h) => normalizeHeader(h));
  const mappedRows = rows.slice(1).map((cells, idx) => {
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = (cells[i] || "").trim();
    });
    obj.__rowNumber = idx + 2;
    return obj;
  });
  return { headers, rows: mappedRows };
}

export function getMissingEssentialFields(headers) {
  const headerSet = new Set((headers || []).map((h) => String(h || "").toLowerCase()));
  return ESSENTIAL_FIELDS.filter((field) => {
    const aliases = FIELD_ALIASES[field] || [field];
    return !aliases.some((alias) => headerSet.has(alias));
  });
}

export function toDate(value) {
  if (!value) return null;
  const direct = String(value || "").trim();
  const d = new Date(direct);
  if (!Number.isNaN(d.getTime())) return d;

  const dt = direct.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?)?$/i);
  if (dt) {
    const day = Number(dt[1]);
    const month = Number(dt[2]) - 1;
    const year = Number(dt[3]) < 100 ? 2000 + Number(dt[3]) : Number(dt[3]);
    let hour = Number(dt[4] || 0);
    const minute = Number(dt[5] || 0);
    const second = Number(dt[6] || 0);
    const meridian = String(dt[7] || "").toLowerCase();
    if (meridian === "pm" && hour < 12) hour += 12;
    if (meridian === "am" && hour === 12) hour = 0;
    const parsed = new Date(year, month, day, hour, minute, second);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }

  const isoLike = direct.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (isoLike) {
    const year = Number(isoLike[1]);
    const month = Number(isoLike[2]) - 1;
    const day = Number(isoLike[3]);
    const hour = Number(isoLike[4] || 0);
    const minute = Number(isoLike[5] || 0);
    const second = Number(isoLike[6] || 0);
    const parsed = new Date(year, month, day, hour, minute, second);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }

  const monthName = direct.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (monthName) {
    const months = {
      jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
      jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
    };
    const day = Number(monthName[1]);
    const mon = months[String(monthName[2]).toLowerCase()];
    const year = Number(monthName[3]) < 100 ? 2000 + Number(monthName[3]) : Number(monthName[3]);
    const hour = Number(monthName[4] || 0);
    const minute = Number(monthName[5] || 0);
    const second = Number(monthName[6] || 0);
    if (mon !== undefined) {
      const parsed = new Date(year, mon, day, hour, minute, second);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
  }

  return null;
}

export function pickField(raw, fieldName) {
  const aliases = FIELD_ALIASES[fieldName] || [];
  for (const alias of aliases) {
    if (raw[alias] !== undefined && String(raw[alias]).trim() !== "") {
      return raw[alias];
    }
  }

  const entries = Object.entries(raw);
  if (fieldName === "ticket_url") {
    const hit = entries.find(([key, value]) => /url|link|href/.test(key) || /^https?:\/\//i.test(String(value || "")));
    return hit ? hit[1] : "";
  }
  if (fieldName === "created_at") {
    const hit = entries.find(([key, value]) => /created|opened|date|time/.test(key) && toDate(value));
    return hit ? hit[1] : "";
  }
  if (fieldName === "ticket_id") {
    const hit = entries.find(([key, value]) => /ticket|case|incident|workorder|id/.test(key) && String(value || "").trim() !== "");
    return hit ? hit[1] : "";
  }
  if (fieldName === "developers") {
    return "";
  }
  if (fieldName === "module") {
    const hit = entries.find(([key]) => /module|component|product|feature/.test(key));
    return hit ? hit[1] : "";
  }
  if (fieldName === "ticket_classification") {
    const hit = entries.find(([key]) => /classification|category|type/.test(key));
    return hit ? hit[1] : "";
  }
  if (fieldName === "ai_suggested_tag") {
    const hit = entries.find(([key]) => /ai.*tag|suggested.*tag|tag/.test(key));
    return hit ? hit[1] : "";
  }
  if (fieldName === "association_id") {
    const hit = entries.find(([key]) => {
      if (/time|date/.test(key)) return false;
      return /association|consultation|issue.*id|associated.*id/.test(key);
    });
    return hit ? hit[1] : "";
  }
  if (fieldName === "status") {
    const hit = entries.find(([key]) => /status|state/.test(key));
    return hit ? hit[1] : "";
  }
  if (fieldName === "developer_involved") {
    const hit = entries.find(([key]) => /developer.*involved|debugger.*involved|dev.*involved/.test(key));
    return hit ? hit[1] : "";
  }
  return "";
}

export function normalizeTicketWithReason(raw) {
  const rowNumber = Number(raw.__rowNumber || 0);
  const ticketId = pickField(raw, "ticket_id") || pickField(raw, "id") || "";
  if (!ticketId) {
    return { rowNumber, ticketId: "", ticket: null, reason: "missing ticket id" };
  }

  const createdAtRaw = pickField(raw, "created_at");
  const createdAt = toDate(createdAtRaw);
  if (!createdAt) {
    return {
      rowNumber,
      ticketId,
      ticket: null,
      reason: `invalid created date/time (${String(createdAtRaw || "empty")})`,
    };
  }

  const developers = splitNames(pickField(raw, "developers"));

  const ticket = {
    _raw: raw,
    ticket_id: ticketId,
    ticket_url: normalizeTicketUrl(pickField(raw, "ticket_url")),
    ticket_classification: pickField(raw, "ticket_classification"),
    developers,
    module: pickField(raw, "module"),
    ai_suggested_tag: pickField(raw, "ai_suggested_tag"),
    created_at: createdAt.toISOString(),
    developer_involved: normalizeName(pickField(raw, "developer_involved")),
    association_id: pickField(raw, "association_id"),
    support_ticket_status: pickField(raw, "support_ticket_status"),
    status: pickField(raw, "status"),
    ticket_closed_time: pickField(raw, "ticket_closed_time"),
    modulelastupdatedby_empmail: pickField(raw, "modulelastupdatedby_empmail"),
    modulelastupdatedtime: pickField(raw, "modulelastupdatedtime"),
    ticket_subject: raw.ticketsubject || "",
    // Creator API names differ from the CSV export (e.g. SupTktZCID.AI_Summary), so match by meaning, not exact name
    ai_summary: raw.ai_summary || findRawText(raw, /ai_?summary|^summary$/, /is_ai|generated|flag/),
    problem_description:
      raw.problemdescription || raw.problem_description || findRawText(raw, /problem_?desc/, /feature|one_?line/),
    customer_description: raw.customer_description || findRawText(raw, /customer_?desc/),
    developer_description: findRawText(raw, /developer_?desc/),
    one_line_summary: findRawText(raw, /one_?line/),
    ai_suggested_issue: findRawText(raw, /ai_?suggested/, /is_new|entry|added/),
    department: raw.department || "",
    os_platform: raw.osplatform || "",
    associated_time: raw.associatedtime || "",
    association_type: raw.association_type || "",
  };
  return { rowNumber, ticketId, ticket, reason: "" };
}

/** First non-empty raw value whose normalized column name matches `include` (and not `exclude`). */
function findRawText(raw, include, exclude = null) {
  for (const [key, value] of Object.entries(raw || {})) {
    if (!include.test(key) || (exclude && exclude.test(key))) continue;
    const text = String(unwrapJsonCell(value) ?? "").trim();
    if (text && text !== "null" && text !== "undefined") return text;
  }
  return "";
}

export function normalizeTicket(raw) {
  return normalizeTicketWithReason(raw).ticket;
}

export function isPending(ticket) {
  return !(ticket.association_id && String(ticket.association_id).trim());
}

export function monthKey(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function dayOfMonth(iso) {
  return new Date(iso).getDate();
}

export function monthDesc(a, b) {
  return b.localeCompare(a);
}

export function dayLabel(day) {
  return String(day).padStart(2, "0");
}

export function formatMonthLabel(month) {
  if (!month || !month.includes("-")) return String(month || "");
  const [year, monthNum] = month.split("-").map(Number);
  return new Date(year, monthNum - 1, 1).toLocaleString("en-US", { month: "long", year: "numeric" });
}

export function shortMonthLabel(month) {
  if (!month || !month.includes("-")) return String(month || "");
  const [year, monthNum] = month.split("-").map(Number);
  return new Date(year, monthNum - 1, 1).toLocaleString("en-US", { month: "short", year: "numeric" });
}

export function normalizeSupportRules(rules) {
  const out = { native: {}, vmdr: {}, endpoint: {} };
  ["native", "vmdr", "endpoint"].forEach((team) => {
    const teamRules = (rules && rules[team]) || {};
    Object.keys(teamRules).forEach((month) => {
      const clean = (teamRules[month] || [])
        .map((rule) => ({
          start: Number(rule.start),
          end: Number(rule.end),
          assignee: normalizeName(rule.assignee),
        }))
        .filter((rule) => rule.start > 0 && rule.end >= rule.start && rule.assignee);
      if (clean.length) out[team][month] = clean;
    });
  });
  return out;
}

export function mergeVmdrGroups(groups) {
  const merged = new Map();
  (groups || []).forEach((group, idx) => {
    const assignee = normalizeName(group.assignee);
    if (!assignee) return;
    const current = merged.get(assignee) || { id: group.id || `group-${idx + 1}`, assignee, developers: [] };
    current.developers = [...new Set([...current.developers, ...(group.developers || []).map(normalizeName).filter(Boolean)])];
    merged.set(assignee, current);
  });
  return [...merged.values()];
}

export function enforceMandatorySupportOverrides(supportSplitRules) {
  const next = normalizeSupportRules(supportSplitRules || { native: {}, vmdr: {} });
  next.native["2026-10"] = DEFAULT_SHARED_CONFIG.supportSplitRules.native["2026-10"].map((rule) => ({ ...rule }));
  next.native["2026-11"] = DEFAULT_SHARED_CONFIG.supportSplitRules.native["2026-11"].map((rule) => ({ ...rule }));
  next.vmdr["2026-07"] = DEFAULT_SHARED_CONFIG.supportSplitRules.vmdr["2026-07"].map((rule) => ({ ...rule }));
  next.vmdr["2026-09"] = DEFAULT_SHARED_CONFIG.supportSplitRules.vmdr["2026-09"].map((rule) => ({ ...rule }));
  next.vmdr["2026-10"] = DEFAULT_SHARED_CONFIG.supportSplitRules.vmdr["2026-10"].map((rule) => ({ ...rule }));
  next.vmdr["2026-11"] = DEFAULT_SHARED_CONFIG.supportSplitRules.vmdr["2026-11"].map((rule) => ({ ...rule }));
  return next;
}

// Editable "current" VMDR developer groups (effective from November 2026 onward).
// Unlike mergeVmdrGroups(), this keeps the Patch / Vulnerability section and the display label.
export function normalizeCurrentVmdrGroups(groups) {
  const merged = new Map();
  (groups || []).forEach((group, idx) => {
    const assignee = normalizeName(group?.assignee);
    if (!assignee) return;
    const section = String(group?.section || "").toLowerCase() === "vulnerability" ? "Vulnerability" : "Patch";
    const key = `${section}|${assignee}`;
    const current = merged.get(key) || {
      id: group.id || `current-${idx + 1}`,
      assignee,
      section,
      label: String(group?.label || "").trim() || assignee,
      developers: [],
    };
    if (group?.label && String(group.label).trim()) current.label = String(group.label).trim();
    current.developers = [...new Set([...current.developers, ...(group.developers || []).map(normalizeName).filter(Boolean)])];
    merged.set(key, current);
  });
  return [...merged.values()].filter((g) => g.developers.length);
}

export function buildNormalizedConfig(inputConfig = {}) {
  const nativeDebuggerNames = [...new Set((inputConfig.nativeDebuggerNames || DEFAULT_SHARED_CONFIG.nativeDebuggerNames).map(normalizeName).filter(Boolean))];
  const nativeAssigneeNames = [...new Set((inputConfig.nativeAssigneeNames || DEFAULT_SHARED_CONFIG.nativeAssigneeNames).map(normalizeName).filter(Boolean))];
  const endpointDebuggerNames = [...new Set((inputConfig.endpointDebuggerNames || []).map(normalizeName).filter(Boolean))];
  const endpointAssigneeNames = [...new Set((inputConfig.endpointAssigneeNames || []).map(normalizeName).filter(Boolean))];
  const vmdrDebuggerNames = [...new Set((inputConfig.vmdrDebuggerNames || DEFAULT_SHARED_CONFIG.vmdrDebuggerNames).map(normalizeName).filter(Boolean))];
  const rawGroups = Array.isArray(inputConfig.vmdrDeveloperGroups) && inputConfig.vmdrDeveloperGroups.length
    ? inputConfig.vmdrDeveloperGroups
    : DEFAULT_SHARED_CONFIG.vmdrDeveloperGroups;
  const vmdrDeveloperGroups = mergeVmdrGroups(rawGroups);
  const supportSplitRules = enforceMandatorySupportOverrides(
    inputConfig.supportSplitRules || DEFAULT_SHARED_CONFIG.supportSplitRules
  );
  const hasCurrentGroups = Array.isArray(inputConfig.vmdrCurrentGroups) && inputConfig.vmdrCurrentGroups.length;
  const vmdrCurrentGroups = normalizeCurrentVmdrGroups(
    hasCurrentGroups ? inputConfig.vmdrCurrentGroups : VMDR_DEVELOPER_GROUPS_FROM_NOVEMBER_2026
  );
  return {
    nativeDebuggerNames,
    nativeAssigneeNames,
    endpointDebuggerNames,
    endpointAssigneeNames,
    vmdrDebuggerNames,
    vmdrDeveloperGroups,
    vmdrCurrentGroups,
    supportSplitRules,
  };
}

export function getVmdrDeveloperGroups(
  month,
  baseGroups = DEFAULT_SHARED_CONFIG.vmdrDeveloperGroups,
  currentGroups = null
) {
  const groups = month >= "2026-11"
    ? (Array.isArray(currentGroups) && currentGroups.length ? currentGroups : VMDR_DEVELOPER_GROUPS_FROM_NOVEMBER_2026)
    : month >= "2026-10"
      ? VMDR_DEVELOPER_GROUPS_FROM_OCTOBER_2026
      : baseGroups;
  const additions = VMDR_REQUIRED_DEVELOPER_GROUPS;
  const movedDevelopers = new Set(Object.values(additions).flat());
  const updated = groups.map((group) => ({
    ...group,
    developers: [...new Set([
      ...group.developers.filter((name) => !movedDevelopers.has(name)),
      ...(additions[group.assignee] || []),
    ])],
  }));
  Object.entries(additions).forEach(([assignee, developers]) => {
    if (!updated.some((group) => group.assignee === assignee)) {
      updated.push({ assignee, developers });
    }
  });
  return updated;
}

export function buildAssigneeAliasMap(team, config = DEFAULT_SHARED_CONFIG) {
  const names = new Set();
  if (team === "vmdr") {
    (config.vmdrDebuggerNames || []).forEach((name) => names.add(normalizeName(name)));
    (config.vmdrDeveloperGroups || []).forEach((group) => names.add(normalizeName(group.assignee)));
    (config.vmdrCurrentGroups || []).forEach((group) => names.add(normalizeName(group.assignee)));
  } else {
    const prefix = team === "endpoint" ? "endpoint" : "native";
    (config[`${prefix}DebuggerNames`] || []).forEach((name) => names.add(normalizeName(name)));
    (config[`${prefix}AssigneeNames`] || []).forEach((name) => names.add(normalizeName(name)));
  }

  const rules = (config.supportSplitRules && config.supportSplitRules[team]) || {};
  Object.values(rules).forEach((list) => {
    (list || []).forEach((rule) => names.add(normalizeName(rule.assignee)));
  });

  const list = [...names].filter(Boolean);
  const map = {};
  list.forEach((name) => {
    map[name] = name;
    if (name.includes(".")) {
      const base = name.split(".")[0];
      if (!base) return;
      const hits = list.filter((n) => n === base || n.startsWith(`${base}.`));
      const fullHits = hits.filter((n) => n.includes("."));
      if (!map[base] && fullHits.length === 1) {
        map[base] = fullHits[0];
      }
    }
  });
  return map;
}

export function canonicalizeAssignee(team, assignee, config = DEFAULT_SHARED_CONFIG) {
  const src = normalizeName(assignee) || "unassigned";
  if (team === "vmdr" && src === "mathesh.hp") return "abimanyu.s";
  if (src === "unassigned") return src;
  const aliasMap = buildAssigneeAliasMap(team, config);
  return aliasMap[src] || src;
}

export function splitNativeCategories(tickets, config = DEFAULT_SHARED_CONFIG, team = "native") {
  const out = { debugger: [], developer: [], support: [] };
  const prefix = team === "endpoint" ? "endpoint" : "native";
  const label = team === "endpoint" ? "Endpoint" : "Native";
  const dbgSet = new Set((config[`${prefix}DebuggerNames`] || []).map(normalizeName));
  const devSet = new Set((config[`${prefix}AssigneeNames`] || []).map(normalizeName));

  tickets.forEach((ticket) => {
    const devs = ticket.developers || [];
    const dbgHit = devs.find((n) => dbgSet.has(n));
    if (dbgHit) {
      out.debugger.push({
        ...ticket,
        __assignedTo: dbgHit,
        __category: "debugger",
        __matchRule: `${label} Debugger List`,
        __matchReason: `Developer '${dbgHit}' is registered in the ${label} Debugger roster.`,
      });
      return;
    }

    const devHit = devs.find((n) => devSet.has(n));
    if (devHit) {
      out.developer.push({
        ...ticket,
        __assignedTo: devHit,
        __category: "developer",
        __matchRule: `${label} Developer List`,
        __matchReason: `Developer '${devHit}' is registered in the ${label} Developer roster.`,
      });
      return;
    }

    out.support.push({
      ...ticket,
      __category: "support",
      __matchRule: `${label} Support Split`,
      __matchReason: devs.length
        ? `No listed developer (${devs.join(", ")}) matched Debugger/Developer rosters; routed to monthly Support rotation.`
        : "No developer assigned on ticket; routed to monthly Support rotation.",
    });
  });

  return out;
}

export function splitVmdrCategories(tickets, config = DEFAULT_SHARED_CONFIG) {
  const out = { debugger: [], developer: [], support: [] };
  const dbgSet = new Set((config.vmdrDebuggerNames || []).map(normalizeName));

  tickets.forEach((ticket) => {
    const devs = ticket.developers || [];
    const requiredGroup = Object.entries(VMDR_REQUIRED_DEVELOPER_GROUPS)
      .find(([, developers]) => devs.some((name) => developers.includes(name)));
    if (requiredGroup) {
      const matchedDev = devs.find((name) => requiredGroup[1].includes(name));
      out.developer.push({
        ...ticket,
        __assignedTo: requiredGroup[0],
        __category: "developer",
        __matchRule: "VMDR Required Group Override",
        __matchReason: `Required VMDR group override maps '${matchedDev}' to assignee '${requiredGroup[0]}'.`,
      });
      return;
    }

    const dbgHit = devs.find((n) => dbgSet.has(n));
    if (dbgHit) {
      out.debugger.push({
        ...ticket,
        __assignedTo: dbgHit,
        __category: "debugger",
        __matchRule: "VMDR Debugger List",
        __matchReason: `Developer '${dbgHit}' is registered in the VMDR Debugger roster.`,
      });
      return;
    }

    const mKey = monthKey(ticket.created_at);
    const groups = getVmdrDeveloperGroups(mKey, config.vmdrDeveloperGroups, config.vmdrCurrentGroups);
    const groupHit = groups.find((g) => devs.some((d) => g.developers.includes(d)));
    if (groupHit) {
      const matchedDev = devs.find((d) => groupHit.developers.includes(d));
      out.developer.push({
        ...ticket,
        __assignedTo: groupHit.assignee,
        __category: "developer",
        __matchRule: `VMDR Developer Group (${groupHit.label || groupHit.assignee})`,
        __matchReason: `Developer '${matchedDev}' belongs to VMDR group '${groupHit.label || groupHit.assignee}' for ${mKey}.`,
      });
      return;
    }

    out.support.push({
      ...ticket,
      __category: "support",
      __matchRule: "VMDR Support Split",
      __matchReason: devs.length
        ? `No listed developer (${devs.join(", ")}) matched VMDR Debugger/Group rules; routed to monthly Support rotation.`
        : "No developer assigned on ticket; routed to monthly Support rotation.",
    });
  });

  return out;
}

export function groupByMonthAssignee(tickets, pickAssignees, team, config = DEFAULT_SHARED_CONFIG) {
  const out = {};
  tickets.forEach((ticket) => {
    const month = monthKey(ticket.created_at);
    const assignees = pickAssignees(ticket);
    assignees.forEach((assignee) => {
      const key = canonicalizeAssignee(team, assignee, config);
      if (!out[month]) out[month] = {};
      if (!out[month][key]) out[month][key] = [];
      out[month][key].push({ ...ticket, __canonicalAssignee: key });
    });
  });
  return out;
}

export function groupBySupportRules(tickets, team, config = DEFAULT_SHARED_CONFIG) {
  const out = {};
  const teamRules = (config.supportSplitRules && config.supportSplitRules[team]) || {};
  tickets.forEach((ticket) => {
    const month = monthKey(ticket.created_at);
    const day = dayOfMonth(ticket.created_at);
    const rules = teamRules[month] || [];
    const hit = rules.find((r) => day >= r.start && day <= r.end && r.assignee);
    const assignee = canonicalizeAssignee(team, hit ? hit.assignee : "unassigned", config);
    const enriched = {
      ...ticket,
      __assignedTo: assignee,
      __canonicalAssignee: assignee,
      __supportRuleMatched: hit ? `${month} days ${dayLabel(hit.start)}-${dayLabel(hit.end)}` : null,
      __matchReason: hit
        ? `${ticket.__matchReason} Assigned via ${team.toUpperCase()} support schedule (${month}, days ${dayLabel(hit.start)}-${dayLabel(hit.end)}) to '${assignee}'.`
        : `${ticket.__matchReason} No support day-range rule configured for ${month} day ${dayLabel(day)}; marked 'unassigned'.`,
    };
    if (!out[month]) out[month] = {};
    if (!out[month][assignee]) out[month][assignee] = [];
    out[month][assignee].push(enriched);
  });
  return out;
}

export function mergeAssignmentMaps(team, config, ...maps) {
  const out = {};
  maps.forEach((map) => {
    Object.keys(map || {}).forEach((month) => {
      if (!out[month]) out[month] = {};
      Object.keys(map[month] || {}).forEach((assignee) => {
        const normalized = canonicalizeAssignee(team, assignee, config);
        if (!out[month][normalized]) out[month][normalized] = [];
        out[month][normalized].push(...(map[month][assignee] || []));
      });
    });
  });
  return out;
}

export function computeAssignments(pendingTickets, subtabId, config = DEFAULT_SHARED_CONFIG) {
  if (subtabId.startsWith("endpoint")) {
    const ep = splitNativeCategories(pendingTickets, config, "endpoint");
    if (subtabId === "endpoint_debugger") return groupByMonthAssignee(ep.debugger, (t) => [t.__assignedTo], "endpoint", config);
    if (subtabId === "endpoint_developer") return groupByMonthAssignee(ep.developer, (t) => [t.__assignedTo], "endpoint", config);
    if (subtabId === "endpoint_support") return groupBySupportRules(ep.support, "endpoint", config);
    if (subtabId === "endpoint_overall") {
      return mergeAssignmentMaps(
        "endpoint",
        config,
        groupByMonthAssignee(ep.debugger, (t) => [t.__assignedTo], "endpoint", config),
        groupByMonthAssignee(ep.developer, (t) => [t.__assignedTo], "endpoint", config),
        groupBySupportRules(ep.support, "endpoint", config)
      );
    }
  }

  if (subtabId.startsWith("native")) {
    const native = splitNativeCategories(pendingTickets, config);
    if (subtabId === "native_debugger") return groupByMonthAssignee(native.debugger, (t) => [t.__assignedTo], "native", config);
    if (subtabId === "native_developer") return groupByMonthAssignee(native.developer, (t) => [t.__assignedTo], "native", config);
    if (subtabId === "native_support") return groupBySupportRules(native.support, "native", config);
    if (subtabId === "native_overall") {
      return mergeAssignmentMaps(
        "native",
        config,
        groupByMonthAssignee(native.debugger, (t) => [t.__assignedTo], "native", config),
        groupByMonthAssignee(native.developer, (t) => [t.__assignedTo], "native", config),
        groupBySupportRules(native.support, "native", config)
      );
    }
  }

  if (subtabId.startsWith("vmdr")) {
    const vmdr = splitVmdrCategories(pendingTickets, config);
    if (subtabId === "vmdr_debugger") return groupByMonthAssignee(vmdr.debugger, (t) => [t.__assignedTo], "vmdr", config);
    if (subtabId === "vmdr_developer") return groupByMonthAssignee(vmdr.developer, (t) => [t.__assignedTo], "vmdr", config);
    if (subtabId === "vmdr_support") return groupBySupportRules(vmdr.support, "vmdr", config);
    if (subtabId === "vmdr_overall") {
      return mergeAssignmentMaps(
        "vmdr",
        config,
        groupByMonthAssignee(vmdr.debugger, (t) => [t.__assignedTo], "vmdr", config),
        groupByMonthAssignee(vmdr.developer, (t) => [t.__assignedTo], "vmdr", config),
        groupBySupportRules(vmdr.support, "vmdr", config)
      );
    }
  }

  return {};
}

export function isIsoDateOnly(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function displayValue(ticket, col) {
  if (col === "developers") return (ticket.developers || []).join(", ");
  if (col === "created_at") return ticket.created_at ? new Date(ticket.created_at).toLocaleString() : "";
  if (ticket._raw && ticket._raw[col] !== undefined) return String(unwrapJsonCell(ticket._raw[col], /url|link|href/i.test(col)));
  if (ticket[col] !== undefined) return String(ticket[col]);
  return "";
}

export function applyTicketFilter(tickets, filters = [], filterMode = "AND") {
  const activeFilters = (filters || []).filter((filter) => filter && filter.field && filter.value);
  if (!activeFilters.length) return tickets;
  const mode = filterMode === "OR" ? "OR" : "AND";
  return tickets.filter((ticket) => {
    const matches = (filter) => {
      if (filter.field === "created_at") {
        const filterDate = String(filter.value || "").trim();
        const ticketDate = String(ticket.created_at || "").slice(0, 10);
        if (!isIsoDateOnly(filterDate) || !isIsoDateOnly(ticketDate)) return false;
        return filter.operator === "after" ? ticketDate > filterDate : ticketDate < filterDate;
      }
      return displayValue(ticket, filter.field).toLowerCase().includes(String(filter.value).toLowerCase());
    };
    return mode === "OR" ? activeFilters.some(matches) : activeFilters.every(matches);
  });
}

export function generatePendingSummary(tickets) {
  const counts = new Map();
  tickets.filter(isPending).forEach((ticket) => {
    if (!Number.isFinite(new Date(ticket.created_at).getTime())) return;
    const month = monthKey(ticket.created_at);
    const entry = counts.get(month) || { total: 0, closed: 0 };
    entry.total += 1;
    if ([ticket.status, ticket.support_ticket_status].some((status) => normalizeName(status) === "closed")) {
      entry.closed += 1;
    }
    counts.set(month, entry);
  });
  const months = [...counts.keys()].filter((month) => counts.get(month).closed >= 10).sort(monthDesc);
  const lines = months.map((month) => {
    const { total, closed } = counts.get(month);
    return `${formatMonthLabel(month)} - Total: ${total}\nClosed state: ${closed}`;
  });
  return `Yet to associate (months with at least 10 closed pending tickets):\n${lines.length ? lines.join("\n\n") : "No matching months."}`;
}

/**
 * Evaluates a full parsed team dataset, returning normalized tickets with
 * precomputed association metadata (both already-associated vs pending, and
 * workbench category/assignee routing).
 */
export function processTeamDataset(team, parsed, config = DEFAULT_SHARED_CONFIG) {
  const normalizedConfig = buildNormalizedConfig(config);
  const missingEssentialFields = getMissingEssentialFields(parsed.headers);
  const normalizedWithReason = parsed.rows.map(normalizeTicketWithReason);
  const validTickets = normalizedWithReason.filter((x) => x.ticket).map((x) => x.ticket);
  const skippedRowsList = normalizedWithReason.filter((x) => !x.ticket);

  const associatedTickets = [];
  const pendingTickets = [];

  validTickets.forEach((ticket) => {
    if (isPending(ticket)) {
      pendingTickets.push(ticket);
    } else {
      associatedTickets.push({
        ...ticket,
        __category: "associated",
        __assignedTo: String(ticket.association_id || "").trim(),
        __canonicalAssignee: String(ticket.association_id || "").trim(),
        __matchRule: "Already Associated",
        __matchReason: `Ticket already has association reference '${String(ticket.association_id).trim()}'.`,
      });
    }
  });

  const overallMap = computeAssignments(pendingTickets, `${team}_overall`, normalizedConfig);
  const enrichedPending = [];
  Object.entries(overallMap).forEach(([month, assigneeMap]) => {
    Object.entries(assigneeMap).forEach(([assignee, list]) => {
      list.forEach((ticket) => {
        enrichedPending.push({ ...ticket, __month: month, __canonicalAssignee: assignee });
      });
    });
  });

  const allTickets = [
    ...associatedTickets.map((t) => ({ ...t, __month: monthKey(t.created_at), __isPending: false })),
    ...enrichedPending.map((t) => ({ ...t, __isPending: true })),
  ];

  const categoryBreakdown = { debugger: 0, developer: 0, support: 0, unassignedSupport: 0 };
  enrichedPending.forEach((t) => {
    const cat = normalizeName(t.__category || "support");
    if (cat === "debugger") categoryBreakdown.debugger += 1;
    else if (cat === "developer") categoryBreakdown.developer += 1;
    else {
      categoryBreakdown.support += 1;
      if (t.__canonicalAssignee === "unassigned") categoryBreakdown.unassignedSupport += 1;
    }
  });

  const totalValid = validTickets.length;
  const associatedCount = associatedTickets.length;
  const pendingCount = pendingTickets.length;
  const associationRate = totalValid > 0 ? Number(((associatedCount / totalValid) * 100).toFixed(2)) : 0;

  return {
    team,
    importMeta: {
      totalRows: parsed.rows.length,
      importedRows: validTickets.length,
      skippedRows: skippedRowsList.length,
      headers: parsed.headers,
      missingEssentialFields,
      skippedTicketIds: skippedRowsList.map((x) => x.ticketId || "unknown").slice(0, 30),
      skippedReasons: skippedRowsList
        .map((x) => `Row ${x.rowNumber}: ${x.ticketId ? `ticket_id=${x.ticketId}` : "ticket_id=unknown"} -> ${x.reason}`)
        .slice(0, 30),
    },
    stats: {
      totalTickets: totalValid,
      associatedTickets: associatedCount,
      unassociatedTickets: pendingCount,
      associationRate,
      openTickets: validTickets.filter((t) => normalizeName(t.status) === "open").length,
      closedTickets: validTickets.filter((t) => normalizeName(t.status) === "closed").length,
      categoryBreakdown,
      monthsCount: Object.keys(overallMap).length,
    },
    assignmentsOverall: overallMap,
    tickets: allTickets,
  };
}
