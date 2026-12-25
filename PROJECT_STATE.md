# AVITSENNA II — Project State

## 1. Architecture Summary
AVITSENNA II is a full-stack biomedical knowledge platform combining the original interactive dark/light visual atlas (Anatomy, Disease Explorer, Biological Search Tree, Simulation, Lab Analysis, Digital Human Twin, Education Quiz, Evidence Hub) with a persistent **SQLite (`node:sqlite`)** database, **Express API** (`server.ts`), multi-format **deterministic dataset import engine**, and **RBAC-protected Admin CMS** (`/admin`).

## 2. Completed & Verified
- **Visual Atlas & Public Modules**: Preserved original Stitch design system, dark/light themes, Uzbek (`UZ`) / English (`EN`) bilingual interface, and 6 locally generated biomedical assets.
- **Database Schema & FTS5**:
  - Normalized SQLite schema at `./data/avitsenna.db` (legacy `avitsenna.sqlite` fallback supported) with WAL mode, foreign keys, and `schema_migrations` (**v1–v4**).
  - Core tables (v1): `users`, `sessions`, `disease_categories` (all 19 medical categories), `diseases`, `diseases_fts` (FTS5 index), `biological_entities`, `scientific_sources`, `disease_sources`, `biological_relationships`, `import_jobs`, `review_history`, `audit_logs`.
  - Extension tables (v2): `anatomy_assets`, `clinical_datasets`, `clinical_patients`, `clinical_observations`, `human_twins`, `human_twin_records`, `simulation_models`, `research_hypotheses`, `site_settings`, `funding_ledger`.
  - Ontology & import tracking tables (v3): `ontology_versions`, `ontology_terms`, `ontology_edges`, `import_logs`, plus version/provenance columns on `import_jobs` and `biological_entities`.
  - Scientific source audit reconciliation (v4): live checks against Crossref, PubMed E-utilities, NCBI Bookshelf, and official URLs downgraded 3 unconfirmed/mismatched seeded citations (`src-nature-beta-2025` → `unreviewed` [Crossref 404], `src-pubmed-hyperinsulinemia` → `disputed` & PMID cleared [mismatched chemistry paper], `src-grays-statpearls` → `unreviewed` [E-utilities `count=0` / reCAPTCHA]) and removed `verified` status from relationships citing them. WHO, KDIGO, GINA, and ESC official guideline URLs returned HTTP 200 and remain `verified`.
  - Append-only enforcement on `audit_logs` via SQLite `BEFORE UPDATE` and `BEFORE DELETE` triggers.
- **Repository Repairs (2026-12-25 Audit)**:
  - Fixed `.gitignore` (`data/` → `/data/`, `/backups/`, `/uploads/`) so `src/data/` is never ignored.
  - Restored `src/data/assets.ts` and `src/data/biomedicalData.ts` (zero fabricated DOIs/PMIDs).
  - Resolved `npm install` `ERESOLVE` conflict by updating `esbuild` from `^0.25.0` to `^0.28.0`.
  - Removed `exceljs` and replaced XLSX reading with a safe pure-JS OOXML parser (`adm-zip` + `fast-xml-parser`, entity expansion disabled). `bun audit` now reports **0 vulnerabilities** across 276 packages.
  - Upgraded clinical CSV/TSV streaming importer from manual line splitting to RFC-4180 streaming `csv-parse` (handles quoted commas and multiline quoted fields).
- **Backend API & Auth (`/api/*`)**:
  - Hardened first-admin bootstrap: locked (`403`) in production unless `AVITSENNA_ADMIN_PASSCODE` (checked via `timingSafeEqual`) or `AVITSENNA_ALLOW_BOOTSTRAP=true` is configured; permanently locked (`409`) once any user exists.
  - Configurable reverse-proxy trust (`AVITSENNA_TRUST_PROXY`; defaults to `1` only when `K_SERVICE` is set on Cloud Run, otherwise `false`). Rate limiter uses Express `req.ip` rather than trusting raw `X-Forwarded-For`.
  - `scryptSync` per-user salted password hashing with `timingSafeEqual`; SHA-256 hashed Bearer session tokens held strictly in client memory.
  - 6-role RBAC matrix: `super_admin`, `admin`, `scientific_editor`, `scientific_reviewer`, `data_import_manager`, `researcher`.
  - Scientific review workflow, soft deletion & restore, and **atomic duplicate disease merge** (`POST /api/admin/diseases/merge`).
  - **2D Real Anatomy Mapper** (`/api/anatomy/assets`, magic-byte validated PNG/JPEG/WEBP uploads rejecting SVG, path-confined `/api/anatomy/media/:filename` with `nosniff`, mandatory provenance).
  - **Large-Scale Clinical Data System** (`/api/clinical/summary`, `/api/clinical/datasets`, batched 500-row streaming CSV/TSV/JSONL imports strictly separating `real_deidentified`, `synthetic`, `clinical_trial`, and `biomarker_lab`).
  - **Owner-Isolated Personal Human Twin** (`/api/twin/profiles*`, authenticated, isolated from public KB).
  - **Local Deterministic Virtual Patient Research** (`POST /api/research/analyze`, zero paid APIs, 5 strict evidence buckets).
  - **Open-Source Support & Transparency Ledger** (`/api/support/info`, `PUT /api/admin/support/settings`, `POST /api/admin/support/ledger`).
- **Open Scientific Source Adapters**:
  - **10/11 live connectors verified** returning real external data: `mondo`, `disease_ontology`, `ncbi_medgen`, `hpo`, `uniprot`, `reactome`, `pubmed`, `europe_pmc`, `ensembl`, `ncbi` (ClinVar).
  - `who_icd` requires free WHO registration; offline local CSV/JSON/XML/OBO import is supported.
- **Verification Summary**:
  - `node --test tests/*.test.ts`: **23/23 passing** on plain Node.js v22 native TypeScript.
  - `tsc --noEmit`: **0 errors**; `vite build`: **succeeded** (`dist/` 4.7 MB; JS bundle 1,005 KB; CSS 64 KB).
  - Progressive SQLite WAL benchmark (temp DB): 50K rows (`116,056/s`, `9.98 MB`), 100K rows (`84,448/s`, `19.54 MB`), 500K rows (`49,924/s`, `97.88 MB`), 1M rows (`43,419/s`, `194.18 MB`, p50 `0.098 ms`, p95 `0.382 ms`, agg `281.94 ms`).

## 3. Known Limitations & Planned Next Work
- **Git Repository**: This sandbox workspace is not initialized as a Git repository (no `.git` directory), so commits/pushes are `BLOCKED` and must be performed from a local clone or GitHub sync.
- **Clinical Dataset Volume**: 5 clinical datasets (Synthea, MIMIC-IV, MIMIC-IV-ED, eICU-CRD, PhysioNet) are catalogued honestly with `0` imported patient records until an authorized dataset file is uploaded. Tested up to **1M** synthetic observations in SQLite WAL; 4M+ concurrent multi-user production workloads are **not** yet benchmarked and should migrate to PostgreSQL.
- **Content-Security-Policy Header**: Not currently set by `server/security.ts` (`X-Content-Type-Options: nosniff` and `Referrer-Policy` are active; `X-Frame-Options` is omitted for preview iframe compatibility).
- **Seeded Unconfirmed Sources**: 3 seeded citations (`src-nature-beta-2025`, `src-pubmed-hyperinsulinemia`, `src-grays-statpearls`) remain flagged `unreviewed`/`disputed` pending replacement with verified PubMed/Crossref records.
- **Tirikchilik.uz Link**: Disabled by default (`donation_url = ''`, `donation_verified = false`) until an admin verifies the official URL.
- **In-Memory Admin Sessions**: Sessions intentionally stay in React memory (not `localStorage`/`sessionStorage`), so refreshing prompts sign-in again.
