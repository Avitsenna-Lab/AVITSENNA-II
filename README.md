# AVITSENNA II — Biomedical Knowledge Platform & Admin CMS

AVITSENNA II is an interactive human biology atlas and standardized disease knowledge base backed by **Express**, **Node.js native SQLite (`node:sqlite`)** with **FTS5**, a **deterministic multi-format import engine**, and a **role-based Admin CMS**.

## Features
- **Interactive Public Atlas**: Anatomy explorer (`/anatomy`), live Disease Knowledge Base across 19 medical categories (`/diseases`), live BFS Biological Knowledge Graph (`/biological-search`), Simulation (`/simulation`), Lab Biomarker Analyzer (`/analysis`), Digital Human Twin (`/human-twin`), Knowledge Check (`/education`), and live Evidence Hub (`/data`).
- **Standardized Disease Schema**: Identification (ICD-10, ICD-11, MONDO, DOID, alternative names), scientific description (etiology, pathogenesis, genetics, molecular/cellular/tissue/organ changes, symptoms, diagnostics, biomarkers, stages, complications, treatments, prevention, prognosis), linked biological entities, and scientific references. Missing fields remain `null` — values are never invented.
- **Admin CMS (`/admin`)**:
  - `/admin` — Live DB metrics, data quality coverage, recent audit activity, SQLite backups
  - `/admin/diseases` — CRUD, duplicate, soft-delete/restore, bulk CSV/JSON export, review workflow
  - `/admin/biology` — Manage organ systems, organs, tissues, cell types, genes, proteins, biomarkers, pathways, processes
  - `/admin/relationships` — Curate directed disease/entity links with direct/indirect & contradictory classifications
  - `/admin/sources` — Citations registry, verification actions, live Europe PMC lookup
  - `/admin/imports` — Upload & preview `JSON`, `CSV`, `XLSX`, `XML`, `PDF`, and `ZIP` datasets; approve as drafts; rollback
  - `/admin/users` — 6-role RBAC management (`super_admin`, `admin`, `scientific_editor`, `scientific_reviewer`, `data_import_manager`, `researcher`)
  - `/admin/audit` — Read-only, trigger-protected append-only audit logs

## How to Run Locally

Requirements: **Node.js 22+** (native `node:sqlite` support).

```bash
# 1. Install dependencies
npm install

# 2. Configure optional environment variables
cp .env.example .env

# 3. Start development server (Express + Vite on http://localhost:3000)
npm run dev

# 4. Run automated database & API tests
npm test

# 5. Build frontend for production
npm run build
```

On first boot, the SQLite database is automatically created at `./data/avitsenna.db` (configurable via `AVITSENNA_DB_PATH`; legacy `./data/avitsenna.sqlite` is still read if present and `avitsenna.db` does not exist). Schema migrations **v1–v4** run automatically and seed baseline records.

## First Administrator Setup
1. Open **`/admin`** (or click **Admin** in the top navigation bar).
2. In development (`NODE_ENV !== 'production'`), if the `users` table is empty, the **Initial Super Administrator Setup** screen is displayed once.
3. Enter your name, email, and a strong password (minimum 8 characters) to claim the first `super_admin` account.
4. In **production** (`NODE_ENV === 'production'`), public first-admin bootstrap is **locked (`403`)** unless you set `AVITSENNA_ADMIN_PASSCODE` (recommended) or explicitly set `AVITSENNA_ALLOW_BOOTSTRAP=true` during initial provisioning.
5. Once any user exists, `/api/auth/bootstrap` permanently locks (`409 Conflict`).
6. Behind a reverse proxy, set `AVITSENNA_TRUST_PROXY` (`1` or `true` when behind 1 trusted hop; defaults to `1` only when `K_SERVICE` is set on Cloud Run, otherwise `false`).

## Adding a Disease Manually
1. Sign in to `/admin/diseases` as `super_admin`, `admin`, or `scientific_editor`.
2. Click **Add Disease**.
3. Complete the 4 tabs: **Identification**, **Scientific Description**, **Biological Links**, and **References**. Leave unavailable scientific fields blank.
4. Click **Save as Draft** (or **Save & Submit for Review**).
5. A reviewer/admin uses **Approve** and **Publish** to expose the record in the public `/diseases` catalog and FTS5 search index.

## Importing a Scientific Dataset
1. Go to `/admin/imports` (requires `data_import_manager`, `admin`, or `super_admin`).
2. Upload a `.json`, `.csv`, `.tsv`, `.xlsx`, `.xml`, `.obo`, `.pdf`, or `.zip` file (max 20 MB). `.xlsx` files are parsed safely in memory using `adm-zip` + `fast-xml-parser` (no `exceljs`).
3. Review the staging preview: total/valid counts, duplicate matches, code/name conflicts, missing fields, and source locations (PDF entries preserve page numbers and are flagged as unreviewed).
4. Click **Approve as Drafts** to insert records with `publication_status = 'draft'` and `verification_status = 'imported'`. Nothing is auto-published as verified medical knowledge.
5. Use **Rollback Import** if you need to soft-delete all drafts created by an import job.
6. Large clinical cohorts (CSV/TSV/JSONL, Synthea-compatible) stream via RFC-4180 `csv-parse` / `readline` in 500-row batched transactions.

## Backups & Restore
- **Create Backup**: Open `/admin` and click **Create SQLite Backup** (runs `VACUUM INTO` to `./data/backups/avitsenna-backup-*.sqlite`), then download the snapshot.
- **Restore Backup**: Stop the server, replace `./data/avitsenna.db` with your `.sqlite` backup file, remove any stale `-wal`/`-shm` sidecars, and restart the server.
