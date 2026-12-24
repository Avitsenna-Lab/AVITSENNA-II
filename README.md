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

On first boot, the SQLite database is automatically created at `./data/avitsenna.sqlite` (configurable via `AVITSENNA_DB_PATH`), schema migrations run, and baseline verified records are seeded.

## First Administrator Setup
1. Open **`/admin`** (or click **Admin** in the top navigation bar).
2. Because the `users` table starts empty, the **Initial Super Administrator Setup** screen is displayed once.
3. Enter your name, email, and a strong password (minimum 8 characters) to claim the first `super_admin` account.
4. Once created, `/api/auth/bootstrap` permanently locks (`409 Conflict`).
5. Optional recovery passcode: set `AVITSENNA_ADMIN_PASSCODE` in `.env` (or Settings → Secrets) before deploying.

## Adding a Disease Manually
1. Sign in to `/admin/diseases` as `super_admin`, `admin`, or `scientific_editor`.
2. Click **Add Disease**.
3. Complete the 4 tabs: **Identification**, **Scientific Description**, **Biological Links**, and **References**. Leave unavailable scientific fields blank.
4. Click **Save as Draft** (or **Save & Submit for Review**).
5. A reviewer/admin uses **Approve** and **Publish** to expose the record in the public `/diseases` catalog and FTS5 search index.

## Importing a Scientific Dataset
1. Go to `/admin/imports` (requires `data_import_manager`, `admin`, or `super_admin`).
2. Upload a `.json`, `.csv`, `.xlsx`, `.xml`, `.pdf`, or `.zip` file (max 20 MB).
3. Review the staging preview: total/valid counts, duplicate matches, code/name conflicts, missing fields, and source locations (PDF entries preserve page numbers and are flagged as unreviewed).
4. Click **Approve as Drafts** to insert records with `publication_status = 'draft'` and `verification_status = 'imported'`. Nothing is auto-published as verified medical knowledge.
5. Use **Rollback Import** if you need to soft-delete all drafts created by an import job.

## Backups & Restore
- **Create Backup**: Open `/admin` and click **Create SQLite Backup** (runs `VACUUM INTO` to `./backups/avitsenna-backup-*.sqlite`), then download the snapshot.
- **Restore Backup**: Stop the server, replace `./data/avitsenna.sqlite` with your `.sqlite` backup file, remove any stale `-wal`/`-shm` sidecars, and restart the server.
