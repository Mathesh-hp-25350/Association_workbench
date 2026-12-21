# Association Workbench 2.0 (React.js + Express.js)

Enterprise UI/UX revamp of **Association Workbench**, preserving 100% of the original ticket association matching engine, CSV parsing rules, shared-data path layout, and Zoho OAuth 2.0 server-side authentication.

---

## Architecture Overview

```text
association-workbench/
├── client/                  # React 18 + Vite + Framer Motion + Recharts + Lucide
│   ├── public/favicon.svg
│   ├── src/
│   │   ├── animations/      # GPU-friendly Framer Motion variants
│   │   ├── components/      # AppShell, GlassCard, AnimatedCounter, Drawers, Uploaders
│   │   ├── context/         # AuthContext (server session gate) & ToastContext
│   │   ├── pages/           # Dashboard, Association Workbench, History, Data Mgmt, Analytics, Admin, Settings, Profile
│   │   ├── services/        # Credentialed fetch & XHR upload-progress API client
│   │   └── styles/          # Enterprise dark obsidian glassmorphism theme
│   └── vite.config.js       # Dev server on port 2404 with /api & /auth proxy to 2405
├── server/                  # Node.js + Express.js backend
│   ├── association/         # Cached dataset loader, KPIs, analytics & run execution
│   ├── authentication/      # Zoho OAuth 2.0 Authorization Code client
│   ├── config/              # Validated .env configuration
│   ├── database/            # Atomic JSON persistence (runs, uploads, audits, rules)
│   ├── middleware/          # HttpOnly session, host validation, requireAuth, requireAdmin
│   ├── routes/              # /auth/* and /api/* protected endpoints
│   ├── scripts/             # hash-password.js (scrypt)
│   ├── uploads/             # CSV schema validation & atomic shared-data replacement
│   └── server.js            # Express app listening on port 2404 (or 2405 in dev proxy)
├── shared/
│   └── associationEngine.js # Exact preserved association logic shared by server & client
├── .env.example
├── package.json
├── start.bat                # One-click Windows production launcher (http://localhost:2404)
└── start-dev.bat            # Windows Vite hot-reload launcher (http://localhost:2404)
```

---

## Preserved Business Logic & Shared-Path

- **Shared Data Directory**: Configured via `SHARED_DATA_DIR` (defaults to `../shared-data`, resolving to `C:\Users\mathesh-25350\Downloads\Previous_project\shared-data` containing `native.csv`, `vmdr.csv`, and `manifest.json`).
- **Core Association Engine (`shared/associationEngine.js`)**:
  - Auto-detects CSV delimiter (`,`, `\t`, `;`, `|`), handles multiline quoted fields, normalizes headers via `FIELD_ALIASES`.
  - Evaluates pending tickets (`!association_id?.trim()`), Native Debugger / Developer / Support split rules, VMDR Required Group overrides (`VMDR_REQUIRED_DEVELOPER_GROUPS`), month-effective VMDR Developer groups (before Oct 2026, Oct 2026+, Nov 2026+), mandatory monthly support overrides, and canonical assignee aliases.
  - Exposes `__matchRule` and `__matchReason` metadata for interactive ticket inspection.

---

## Quick Start (Windows 11 — Port 2404)

### Prerequisites
- **Node.js 20 LTS** (or Node.js 18+) and **npm** installed on the target machine.
- **Windows Application Control (WDAC) & Node 26 Compatibility**: `client/` uses a 100% pure-JavaScript **Webpack 5 + Babel** build pipeline (`webpack.config.cjs`) so builds and dev-server execution require zero `.node` native addons, zero `.exe` binaries, and zero Go WASM child processes.

### 1. Configure Environment Variables
Copy `.env.example` to `.env` (or edit the existing `.env` inside `association-workbench/`):

```env
PORT=2404
INTERNAL_API_PORT=2405
SHARED_DATA_DIR=../shared-data

ZOHO_CLIENT_ID=1000.WAC86Z8NNKIJ70CH7T7PZGTYOOW3OM
ZOHO_CLIENT_SECRET=<your_zoho_client_secret>
ZOHO_SCOPE=ZOHOPEOPLE.forms.ALL
ZOHO_AUTH_URL=https://accounts.zoho.in/oauth/v2/auth
ZOHO_TOKEN_URL=https://accounts.zoho.in/oauth/v2/token
ZOHO_REDIRECT_URI=http://localhost:2404/auth/callback
ALLOWED_HOSTS=localhost,127.0.0.1,associationworkbench.csez.zohocorpin.com,associationworkbench.csez.zohocorp.in.com

SESSION_SECRET=<64_char_random_hex>
COOKIE_SECURE=false
SESSION_TTL_MINUTES=480

ADMIN_USERNAME=workbench_admin
ADMIN_PASSWORD_HASH=<scrypt_salt_colon_hash>
ADMIN_ZOHO_EMAILS=
```

### 2. Generate an Admin Password Hash
Run from `association-workbench/`:
```bash
npm run hash-password -- "YourStrongAdminPassword"
```
Paste the output (`salt:hash`) into `ADMIN_PASSWORD_HASH` in `.env`.

### 3. Zoho API Console Redirect URI
Ensure the redirect URI configured in `ZOHO_REDIRECT_URI` (e.g., `http://localhost:2404/auth/callback` for local runs, or `http://associationworkbench.csez.zohocorpin.com/auth/callback` for hosted runs) is registered in the Zoho API Console for client `1000.WAC86Z8NNKIJ70CH7T7PZGTYOOW3OM`.

### 4. Launch the Application
Double-click **`start.bat`** or run from a terminal inside `association-workbench/`:
```bash
start.bat
```
This installs dependencies (first run), builds the React production bundle, and starts the server at:

`http://localhost:2404`

To run with Vite hot-reload during development:
```bash
start-dev.bat
```

---

## Security Architecture

1. **Server-Side Zoho Gate**: `/auth/login`, `/auth/callback`, and `/auth/logout` exchange authorization codes exclusively on the Express backend. `ZOHO_CLIENT_SECRET` and Zoho tokens never leave the server.
2. **HttpOnly Sessions**: Uses `express-session` (`aw_sid` cookie with `HttpOnly`, `SameSite=Lax`, rolling 480-minute expiration).
3. **Zero Pre-Auth Exposure**: Every `/api/*` endpoint (except `/api/auth/session` and `/api/health`) and `/shared-data/*.csv` route enforces `requireAuth`. The React `AuthGate` verifies `/api/auth/session` before mounting any dashboard view.
4. **Role-Based Admin Control**: CSV uploads (`POST /api/datasets/upload/:team`), config updates (`PUT /api/config`), association execution (`POST /api/association/run`), and `/api/admin/overview` require `requireAdmin`, backed by `scrypt` + `timingSafeEqual` verification or `ADMIN_ZOHO_EMAILS`.
5. **Safe Atomic CSV Uploads**: Validates `.csv` extension, UTF-8 text integrity, 100 MB size cap, and required columns (`ticket_id`, `created_at`) before atomically replacing `shared-data/native.csv` or `shared-data/vmdr.csv` via temporary files.


---

## Spaces, Access Buckets & Admin Tools (latest changes)

- **Separate VMDR and Native spaces** – sidebar tabs `VMDR Space` (`/space/vmdr`) and `Native Space` (`/space/native`).
  Users listed in only one bucket see only that tab; users in both see both and can switch. Admins always see both.
  Access is enforced on the server (workspace, dashboard, analytics, search, dataset status, CSV streaming).
- **Admin Panel -> Space Access** – add people (Zoho email or user-name such as `mathesh.hp`) to the VMDR and/or Native bucket.
  Until at least one name is saved, every signed-in user sees both spaces (so upgrades don't lock anyone out).
- **Admin Panel -> VMDR Developer Grouping** – edit Patch / Vulnerability groups (assignee + developers). Applies to tickets
  created from Nov 2026 onward; earlier months keep their fixed historical groups.
- **Admin Panel -> Support Split** – day-range calendar per month for Native and VMDR (same editor as the old tool).
- **Dashboard** – "Total Tickets Pending in VMDR" card and an **Association Trend** line chart: ticket count of every uploaded
  data sheet by upload date (toggle Total / Pending). Each CSV upload now stores a snapshot for this chart.
- `shared-data/*.csv` is git-ignored (customer ticket data); upload the sheets from Admin Panel on each machine.

### Sync now (Zoho Creator RMT)
Admins get **Sync now** and **Test connection** on each dataset card (Data Management and Admin Panel). It pulls the report through the
Creator API v2.1 using the signed-in admin's Zoho token, converts it to CSV and runs the normal validation + atomic replace
(uploading a CSV still works). Reports: VMDR -> `PV_SupportTktYetProcess`, Native (agent) -> `Agent_Remote_Notification_Tkt_Yet_To_Process`
(app `unified-rmt`, owner `adventnetwebmaster`; override via `CREATOR_*` in `.env`).
Requirements: `ZohoCreator.report.READ` in `ZOHO_SCOPE`, restart, then sign out/in once to grant it; the admin must be able to open the reports.


### Database & one-click setup (PostgreSQL)
Data (settings, access buckets, snapshot history, upload history, audit log) now lives in **PostgreSQL**, not `workbench-db.json`.
On first start an existing `workbench-db.json` is imported automatically and renamed `workbench-db.json.imported`.

Run **`run.bat`** (normal, non-admin window). It checks Node, downloads a portable PostgreSQL into `.pg\` if missing (~300 MB, one time),
initialises `.pgdata\`, starts it on port **5433**, creates the `workbench` role + `association_workbench` database, writes `DATABASE_URL`
to `.env`, installs npm packages, builds the client and starts the server. `run.bat -Rebuild` rebuilds the client after a pull;
`run.bat -StopDb` stops PostgreSQL. To use your own PostgreSQL instead, set `DATABASE_URL` in `.env` (the script then skips the local one).

The Settings and User Profile pages were removed. "Run Association" was replaced by **Run new snapshot**, which records the actual
current ticket counts (history under *Snapshot History*).

### Run in the background (no window)
Run **`install-service.bat`** once from a normal (non-admin) window. It prepares everything (same as `run.bat`), then registers a hidden
task that starts PostgreSQL + the app every time you log in to Windows and restarts the server if it crashes. Open `http://localhost:2404`.
After pulling new code run `install-service.bat -Rebuild` (it restarts the app). `uninstall-service.bat` removes it. Log: `logs\workbench.log`.
Service commands (double-click or run from the project folder): `install-service.bat` · `restart-service.bat` (`-Rebuild` after a pull, `-WithDb` to restart PostgreSQL too) · `uninstall-service.bat`.

## Automatic Creator sync

Admin Panel → **Automatic Sync** lets an admin run "Sync now" on a schedule: every N minutes/hours/days (minimum **15 minutes**, maximum 7 days) or every day at fixed times (server local time), for VMDR, Native or both. Turn it off to stop it.

- Saving with Auto sync ON stores the admin's Zoho refresh token, encrypted with a key derived from `SESSION_SECRET`. Set a stable `SESSION_SECRET` of at least 32 characters in `.env`; changing it later means re-saving the schedule.
- The admin must have signed in with a refresh token. If saving says no refresh token is available, sign out, sign in again, then save.
- The scheduler runs inside the app process, so syncs only happen while the service is running.
- After `git pull`, run `restart-service.bat -Rebuild`.

## Module admins (per-space administrators)

Two admin levels:

- **Super admin** — emails in `ADMIN_ZOHO_EMAILS` (or password elevation). Manages everything: all modules, automatic sync, history/log clearing, and *who administers each module*.
- **Module admin** — assigned in Admin Panel → **Module Admins** (VMDR list, Native list). Can upload/sync data, run snapshots, edit rosters, VMDR groups, support split and the user-access list **only for their module(s)**. They cannot touch other modules, automatic sync, log clearing or the module-admin lists. Module admins automatically get access to their module's space.

Entries are Zoho emails or user-names (e.g. `thamarai.priya`). The rules are enforced on the server, not just hidden in the UI.

Adding another module (e.g. Endpoint Security) needs the module itself first (its own dataset, space page and rules); once it exists, add its key to `ALL_SPACES` in `server/middleware/auth.js` and the per-space lists, and it gets its own admin list the same way.

## Endpoint Security space

A third space (`/space/endpoint`) with **Native-style routing** (debugger → developer → support split). Data: `shared-data/endpoint.csv` (CSV upload or **Sync now**).

- Set the Creator report link name in `.env`: `CREATOR_REPORT_ENDPOINT=<report link name>` (same app/owner as the others), then restart the service. Without it, Sync now says the report is not configured; CSV upload still works.
- Rosters (Endpoint Debugger / Developer names) and the support-split calendar are managed in Admin Panel by a super admin or the module's admin.
- Add people under **Space Access** (who can see it) and **Module Admins** (who manages it). Existing VMDR/Native access lists are unchanged; super admins see the new space immediately, everyone else only once added (when access lists are configured).

## What a module admin can do

A module admin (assigned under **Module Admins**) has full control of **their own modules** and nothing else: data upload and Sync now, **Automatic Sync** (each module has its own schedule), snapshots, rosters, groups, support split, **Space Access** (who can open the module), clearing that module's history/logs, and **adding or removing other admins of the same module**. Super admins (`ADMIN_ZOHO_EMAILS`) manage every module. Old single auto-sync settings are migrated to per-module schedules automatically.

## Zoho Cliq bot

Scheduled per-person pending summary posted to a Cliq channel. Setup steps: [docs/cliq-bot.md](docs/cliq-bot.md).
