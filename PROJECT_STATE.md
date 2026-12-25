# AVITSENNA II — Project State

## 1. Architecture Summary
AVITSENNA II is a full-stack biomedical knowledge platform combining the original interactive dark/light visual atlas (Anatomy, Disease Explorer, Biological Search Tree, Simulation, Lab Analysis, Digital Human Twin, Education Quiz, Evidence Hub) with a persistent **SQLite (`node:sqlite`)** database, **Express API** (`server.ts`), multi-format **deterministic dataset import engine**, and **RBAC-protected Admin CMS** (`/admin`).

## 2. Completed & Verified
- **Visual Atlas & Public Modules**: Preserved original Stitch design system, dark/light themes, Uzbek (`UZ`) / English (`EN`) bilingual interface, and 6 locally generated biomedical assets.
- **Database Schema & FTS5**:
  - Normalized SQLite schema with WAL mode, foreign keys, and `schema_migrations` (**v1 + v2**).
  - Core tables (v1): `users`, `sessions`, `disease_categories` (all 19 medical categories), `diseases`, `diseases_fts` (FTS5 index), `biological_entities`, `scientific_sources`, `disease_sources`, `biological_relationships`, `import_jobs`, `review_history`, `audit_logs`.
  - Phase 1 Extension tables (v2): `anatomy_assets`, `clinical_datasets`, `clinical_patients`, `clinical_observations`, `human_twins`, `human_twin_records`, `simulation_models`, `research_hypotheses`, `site_settings`, `funding_ledger`.
  - Append-only enforcement on `audit_logs` via SQLite `BEFORE UPDATE` and `BEFORE DELETE` triggers.
  - Seed data initializes 19 medical categories, 7 verified scientific references, 41 biological entities, 5 baseline published diseases (Diabetes Mellitus, Hypertension, Bronchial Asthma, Chronic Kidney Disease, Chronic Gastritis), 31 relationships, 5 2D anatomy provenance records, 5 catalogued clinical dataset definitions (0 records imported initially), 2 scale-chain simulation models, and unverified empty Tirikchilik.uz settings.
- **Backend API & Auth (`/api/*`)**:
  - One-time first-admin bootstrap (`/api/auth/bootstrap`) locked once any user exists; optional `AVITSENNA_ADMIN_PASSCODE` override for `super_admin` recovery.
  - `scryptSync` per-user salted password hashing with `timingSafeEqual`; SHA-256 hashed Bearer session tokens held strictly in client memory.
  - 6-role RBAC matrix: `super_admin`, `admin`, `scientific_editor`, `scientific_reviewer`, `data_import_manager`, `researcher`.
  - Scientific review workflow, soft deletion & restore, and **atomic duplicate disease merge** (`POST /api/admin/diseases/merge`).
  - **2D Real Anatomy Mapper** (`/api/anatomy/assets`, magic-byte validated PNG/JPEG/WEBP uploads rejecting SVG, path-confined `/api/anatomy/media/:filename` with `nosniff`, mandatory provenance).
  - **Large-Scale Clinical Data System** (`/api/clinical/summary`, `/api/clinical/datasets`, batched 500-row CSV/JSON/JSONL imports strictly separating `real_deidentified`, `synthetic`, `clinical_trial`, and `biomarker_lab`).
  - **Owner-Isolated Personal Human Twin** (`/api/twin/profiles*`, authenticated, isolated from public KB).
  - **Local Deterministic Virtual Patient Research** (`POST /api/research/analyze`, zero paid APIs, 5 strict evidence tiers: `confirmed_knowledge`, `experimental_result`, `scientific_hypothesis`, `model_simulation`, `insufficient_evidence`).
  - **Open-Source Support & Transparency Ledger** (`/api/support/info`, `PUT /api/admin/support/settings`, `POST /api/admin/support/ledger`).
- **Multi-Format Deterministic Importer**:
  - Supports `JSON` (including OBOGraphs), `CSV`, `XLSX`, `XML` (entity expansion disabled), `OBO` (non-obsolete `[Term]` parsing), `PDF` (page-location extraction via `unpdf`, explicitly flagged unreviewed), and `ZIP` (zip-slip guarded).
  - Open Scientific Source Adapter Registry covering all **11** requested sources: MONDO, Disease Ontology, NCBI MedGen, HPO, UniProt, Reactome, PubMed, Europe PMC, Ensembl, WHO (ICD-10/11), and NCBI.
- **Admin CMS (`/admin*`)**:
  - Routes: `/admin`, `/admin/diseases` (with Duplicate Merge), `/admin/biology`, `/admin/relationships`, `/admin/sources`, `/admin/anatomy`, `/admin/clinical`, `/admin/imports`, `/admin/support`, `/admin/users`, `/admin/audit`.
- **Live Public Integration**:
  - `AnatomyView` (2D Atlas + provenance), `DiseasesView` (Uzbek `"Hozircha yetarli ilmiy ma’lumot mavjud emas"` for empty fields), `BiologicalSearchView`, `ClinicalDataView` (`/clinical-data`), `SimulationView` (explicit scale chain & model status), `VirtualResearchView` (`/research`), `HumanTwinView` (`/human-twin`), `EvidenceView` (`/data`), and `SupportView` (`/support`).

## 3. Known Limitations & Planned Next Work
- **Git Repository**: This sandbox workspace is not initialized as a Git repository (no `.git` directory), so commits/pushes must be done via GitHub sync or local clone.
- **Clinical Dataset Volume**: 5 clinical datasets (Synthea, MIMIC-IV, MIMIC-IV-ED, eICU-CRD, PhysioNet) are catalogued honestly with `0` imported patient records until an authorized dataset file is uploaded. Production-scale concurrent 4M+ workloads should migrate from SQLite to PostgreSQL.
- **Security Note (Transitive Audit)**: `bun audit` previously flagged transitive advisories inside `exceljs` (`unzipper@0.10.14` zip-slip high, `uuid@8.3.2` moderate); XLSX parsing runs strictly in memory (`wb.xlsx.load(buffer)`) without disk extraction.
- **Tirikchilik.uz Link**: Disabled by default (`donation_url = ''`, `donation_verified = false`) with no fake checkout UI until an admin verifies the official URL.
- **In-Memory Admin Sessions**: Sessions intentionally stay in React memory (not `localStorage`/`sessionStorage`), so refreshing prompts sign-in again.
