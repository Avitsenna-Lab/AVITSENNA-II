# AVITSENNA II — Project State

## 1. Architecture Summary
AVITSENNA II is a full-stack biomedical knowledge platform combining the original interactive dark/light visual atlas (Anatomy, Disease Explorer, Biological Search Tree, Simulation, Lab Analysis, Digital Human Twin, Education Quiz, Evidence Hub) with a persistent **SQLite (`node:sqlite`)** database, **Express API** (`server.ts`), multi-format **deterministic dataset import engine**, and **RBAC-protected Admin CMS** (`/admin`).

## 2. Completed & Verified
- **Visual Atlas & Public Modules**: Preserved original Stitch design system, dark/light themes, Uzbek (`UZ`) / English (`EN`) bilingual interface, and 6 locally generated biomedical assets.
- **Database Schema & FTS5**:
  - Normalized SQLite schema with WAL mode, foreign keys, and `schema_migrations`.
  - Tables: `users`, `sessions`, `disease_categories` (all 19 medical categories), `diseases`, `diseases_fts` (FTS5 index), `biological_entities`, `scientific_sources`, `disease_sources`, `biological_relationships`, `import_jobs`, `review_history`, `audit_logs`.
  - Append-only enforcement on `audit_logs` via SQLite `BEFORE UPDATE` and `BEFORE DELETE` triggers.
  - Seed data initializes 19 medical categories, 7 verified scientific references, 41 biological entities, 5 baseline published diseases (Type 2 Diabetes, Hypertension, Bronchial Asthma, Chronic Kidney Disease, Chronic Gastritis), and 31 relationships (including contradictory evidence).
- **Backend API & Auth (`/api/*`)**:
  - One-time first-admin bootstrap (`/api/auth/bootstrap`) locked once any user exists; optional `AVITSENNA_ADMIN_PASSCODE` override for `super_admin` recovery.
  - `scryptSync` per-user salted password hashing with `timingSafeEqual`; SHA-256 hashed Bearer session tokens held strictly in client memory.
  - 6-role RBAC matrix: `super_admin`, `admin`, `scientific_editor`, `scientific_reviewer`, `data_import_manager`, `researcher`.
  - Scientific review workflow: `draft → submitted → under_review → approved → published`, plus `returned`, `rejected`, `archived`, `disputed`, `outdated`.
  - Soft deletion & restore with full audit log tracking.
  - Live SQLite BFS graph traversal (`/api/biology/graph`) supporting seed selection, depth 1–7, direct/indirect filters, and contradictory evidence toggling.
  - SQLite snapshot backups (`VACUUM INTO`) with path-confined admin download.
- **Multi-Format Deterministic Importer**:
  - Supports `JSON` (including OBOGraphs), `CSV`, `XLSX`, `XML` (entity expansion disabled), `PDF` (page-location extraction via `unpdf`, explicitly flagged unreviewed), and `ZIP` (zip-slip guarded, max 50 entries / 40MB uncompressed).
  - Stages records into `import_jobs` preview, detects duplicates & code/name conflicts, tracks missing fields, approves strictly as `draft` + `imported`, and supports rollback.
  - Open Scientific Source Adapter Registry (MONDO, Disease Ontology, NCBI MedGen, HPO, UniProt, Reactome, PubMed, Europe PMC) with SSRF-allowlisted live Europe PMC citation search.
- **Admin CMS (`/admin*`)**:
  - Routes: `/admin`, `/admin/diseases`, `/admin/biology`, `/admin/relationships`, `/admin/sources`, `/admin/imports`, `/admin/users`, `/admin/audit`.
  - 4-tab standardized disease creation/edit modal covering all identification, scientific description, biological link, and reference fields.
- **Live Public Integration**:
  - `DiseasesView` (`/diseases`), `BiologicalSearchView` (`/biological-search`), `EvidenceView` (`/data`), and TopNav global search all read live data from SQLite.

## 3. Known Limitations & Planned Next Work
- **Automated External Bulk Sync Daemons**: Scheduled background importers for full MONDO/DOID/MedGen/HPO/UniProt/Reactome dumps are not yet automated; the adapter registry documents licenses, formats, and commercial use, and Europe PMC supports live interactive citation search.
- **Scanned PDF OCR**: `unpdf` extracts selectable text only; scanned image PDFs require an OCR stage (not currently bundled).
- **Database Engine Portability**: Built on Node.js native `node:sqlite` (`DatabaseSync`) for zero-external-service local persistence. Scaling to multi-node production deployments will benefit from porting the SQL repository layer to PostgreSQL (e.g., Drizzle ORM + Cloud SQL).
- **Rich Visual Body Overlays**: Disease records link to primary organs and open them in the Anatomy view, though full 3D mesh highlighting across all 19 categories uses the current 2D layered atlas imagery.
- **In-Memory Admin Sessions**: Sessions intentionally stay in React memory (not `localStorage`/`sessionStorage`), so refreshing the page prompts the administrator to sign in again.
