# Association Workbench 2.0 — User & Administrator Operations Guide

Welcome to **Association Workbench 2.0**. This guide explains how to sign in, browse ticket associations, upload new CSV datasets, understand snapshots/execution runs, and manage administrator settings.

---

## 1. Quick Answer: Uploading CSV vs. Running Association

### Is uploading a CSV enough, or do I need to run execution too?

| What happens when you... | Live Views (Dashboard, Ticket Association, Analytics) | History Ledger, Run Count & Trend Deltas |
| :--- | :--- | :--- |
| **Upload `native.csv` / `vmdr.csv` only** | **Updated immediately.** The backend validates the file, replaces it in `shared-data/`, and clears the memory cache so the next load or **Refresh** displays the new tickets. | **Not recorded yet.** Uploading alone does not create an association run record or update `Total Association Runs`. |
| **Click "Initiate Association Process" / "Run Association" / "Run New Snapshot"** | **Re-evaluated cleanly** from disk with current rules. | **Recorded permanently.** Saves a timestamped snapshot to **Association History**, updates `Total Association Runs`, calculates run-to-run trends, and logs processing duration telemetry. |

**Recommended Routine for Updating Data:**
1. Upload `native.csv` in **Data Management** (or **Admin Panel**).
2. Upload `vmdr.csv` in **Data Management** (or **Admin Panel**).
3. Confirm both cards show **Dataset Ready**, then click **Initiate Association Process** so the new paired datasets are audited and saved as a historical snapshot.

---

## 2. What Is "Run New Snapshot"?

Throughout the application, you will see four buttons that perform the exact same backend operation (`POST /api/association/run`):
- **Data Management** → **Initiate Association Process**
- **Dashboard** → **Run Association**
- **Association History** → **Run New Snapshot**
- **Admin Panel** → **Trigger Association Run**

### What a Snapshot Run Does
1. Clears the server's in-memory CSV cache so both `native.csv` and `vmdr.csv` are freshly read from `shared-data/`.
2. Runs the association engine (`processTeamDataset`) across all valid rows using your active Debugger, Developer, VMDR Group, and Support Split rules.
3. Measures execution duration (`durationMs`).
4. Saves an **immutable point-in-time record** into `server/database/workbench-db.json` containing:
   - Execution timestamp & initiating user
   - Total records processed, Associated count, Unassociated (Pending) count, and Success Rate %
   - Per-team (`Native` and `VMDR`) Debugger / Developer / Support category counts
   - File metadata references (`native.csv` and `vmdr.csv` byte size & modified time)

**Why Snapshots Matter:** When you upload new CSV exports next week, the live Dashboard updates to the new tickets—but your **Association History** keeps every past snapshot intact so you can compare progress over time (`runTrends` on the Dashboard appear automatically once 2+ runs exist).

---

## 3. Step-by-Step Procedure: Uploading New CSV Data

> **Requirement:** You must hold **Administrator** privileges (`ADMIN_ZOHO_EMAILS` or **Unlock Admin Role**).

1. **Sign In & Verify Admin Role**
   - Sign in via **Zoho One**.
   - If your profile pill does not show **Admin Role**, click your name in the top-right → **Unlock Admin Role** and enter your admin credentials.
2. **Open Data Management**
   - Click **Data Management** in the left sidebar.
3. **Upload Native CSV (`native.csv`)**
   - Click or drag-and-drop your exported Native `.csv` file into the **Native Team Dataset** box.
   - Review the selected file name, size, and timestamp, then click **Validate & Upload**.
   - Watch the progress bar reach `100%`. The backend checks:
     - File extension is `.csv` and under `100 MB`
     - Valid UTF-8 CSV text (not binary)
     - Essential columns exist (`ticket_id` / `Support Ticket ID` and `created_at` / `TicketCreatedTime`)
     - At least 1 valid ticket row parses cleanly
   - *Safety guarantee:* If validation fails, the existing valid `native.csv` is **not overwritten**, and the error is shown in red.
4. **Upload VMDR CSV (`vmdr.csv`)**
   - Repeat the same process in the **VMDR Team Dataset** box and click **Validate & Upload**.
5. **Initiate Association Process**
   - Once the top status banner shows **Both Native & VMDR Datasets Are Ready**, click **Initiate Association Process**.
   - You will be redirected to the **Dashboard** with updated KPIs, charts, and a new recorded run in **Association History**.

---

## 4. Using Every Module in Association Workbench

### A. Dashboard (`/`)
- **7 Real-Time KPI Cards**: Total Native Tickets, Total VMDR Tickets, Successfully Associated, Unassociated (Pending), Association Success Rate %, Latest Data Import, and Total Association Runs.
- **Visual Charts**: Native vs VMDR breakdown by category, Associated vs Unassociated donut, Monthly Activity timeline, Data Import Activity, and Recent Execution History.
- **Trend Badges**: Automatically appear on KPIs once at least 2 historical snapshots have been executed.

### B. Ticket Association (`/association`)
Preserves 100% of the original Workbench classification and routing rules:
- **Team Switcher**: Switch between **Native Team** and **VMDR Team**.
- **Category Subtabs**:
  - **Overall Pending**: Combined view of Debugger + Developer + Support pending tickets.
  - **Debugger Involved**: Tickets whose `Developers` list matches the team's Debugger roster.
  - **Developer Involved**: Tickets matching Native Developer roster or VMDR month-effective Developer Groups / Required Group overrides.
  - **Support Involved**: Remaining pending tickets routed by the monthly day-range rotation schedule.
- **View Modes**:
  - **By Month**: Segmented category bars (Overall) or interactive Pie charts (Sub-categories). Click any bar or slice to drill down into that assignee's tickets.
  - **By User**: Month-stacked bar chart + sortable **User Pending Summary** matrix. Click any count or total badge to drill down.
  - **All Records Table**: Paginated explorer with quick filter pills (**All**, **Associated**, **Unassociated**).
- **Interactive Ticket Detail Drawer**: Click **any ticket row** anywhere in the workbench to slide out the detail panel showing:
  - Ticket metadata, Zoho Desk external link, Problem Description, and AI Summary
  - **Association Match Pipeline**: Visual trace showing the exact rule (`__matchRule`) and human-readable explanation (`__matchReason`) of *why* the ticket was associated or routed to that person.
- **Tools**:
  - **Filters**: Multi-condition `AND` / `OR` filter builder (`Ticket State`, `Ticket Classification`, `Support Issue Module`, `Ticket Created Time` before/after).
  - **Generate Summary**: Generates the copyable summary of months with `≥ 10` closed pending tickets.
  - **Support Calendar** *(visible on Support Involved subtab)*: View monthly day-range assignee schedules; Admins can assign or remove day ranges (`Assign Range`).
  - **Columns / CSV / TXT**: Toggle visible table columns and export filtered/drilldown tickets to `.csv` or `.txt`.

### C. Association History (`/history`)
- Inspect every saved snapshot run across time.
- Filter by **Status**, **Initiating User**, or **Date Range**.
- Click any row to expand per-team (`Native` & `VMDR`) ticket and category counts.

### D. Analytics (`/analytics`)
- Filter by team (`All`, `Native`, `VMDR`) and date range.
- Inspect Monthly Volume & Success Rate %, Unassociated Breakdown by Category, Top Unassociated Modules, Top Unassociated Classifications, Processing Duration Telemetry (ms), and Upload Frequency.

### E. Admin Panel (`/admin`) *(Admins Only)*
- **System Telemetry**: Server status, Node.js version, platform, heap/RSS memory, Zoho OAuth configuration status, and max upload limit.
- **Dataset Uploaders**: Upload `native.csv` and `vmdr.csv` directly.
- **Team Debugger & Developer Rosters**: Add/remove usernames in `Native Debugger Names`, `Native Developer Names`, and `VMDR Debugger Names`, then click **Save Roster Changes**.
- **Security & Administrative Audit Log**: Track logins, admin role elevations, CSV uploads (accepted & rejected), config updates, and association runs.

### F. Global Controls (Top Bar & Sidebar)
- **Global Search (`Ctrl+K`)**: Instant search across both Native & VMDR tickets by Ticket ID, subject, module, developer, or classification; clicking a result jumps straight to that ticket.
- **Sun / Moon Toggle**: Switch instantaneously between **Dark Obsidian Glass** and **Light Frost Studio** themes (also configurable in **Settings**).
- **Notifications Bell**: View recent dataset uploads, association runs, and security events.
- **Collapsible Sidebar**: Collapse to icon-only mode with hover tooltips.
