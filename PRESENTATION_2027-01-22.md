# AVITSENNA II — Taqdimot hujjati (2027-01-22)

**Loyiha:** AVITSENNA II — Universal inson biologiyasi hisoblash platformasi  
**Repository:** `https://github.com/Avitsenna-Lab/AVITSENNA-II`  
**Taqdimot sanasi:** 2027-01-22  
**Asosiy tamoyil:** Bu oddiy tibbiy ensiklopediya, kasalliklar katalogi yoki AI tashxis chatboti **emas**. Platforma inson biologiyasining barcha sathlarini yagona hisoblash va ilmiy dalillar modelida birlashtiradi.

---

## 1. Yettita asosiy ustun

1. **Universal Human Model** (`Molekula → Gen → Oqsil → Hujayra → To‘qima → Organ → Organ tizimi → Butun organizm`)
2. **Disease Knowledge Base** (19 toifa, standartlashtirilgan ICD-10/ICD-11/MONDO/DOID maydonlar, FTS5 qidiruv, dublikat birlashtirish)
3. **Biological Search Tree** (istalgan tugundan boshlanuvchi jonli graf qidiruv, muqobil yo‘llar va ziddiyatli dalillar filtri)
4. **Personal Human Twin** (autentifikatsiyalangan foydalanuvchiga biriktirilgan, ommaviy bazadan ajratilgan profil)
5. **Biological Simulation Engine** (`sim-glucose-insulin` ta’limiy model + `sim-raas-bp` konseptual qolipi)
6. **AI Virtual Patient Research** (pullik APIsiz mahalliy deterministik graf; 5 qat’iy dalil darajasi + *Correlation ≠ Causation*)
7. **Scientific Evidence Engine** (dalil darajasi, manba versiyasi, audit log va ontologiya kuzatuvi)

---

## 2. Arxitektura diagrammasi

```text
┌─────────────────────────────────────────────────────────────────────┐
│                 React + TypeScript + Vite Frontend                  │
│  Anatomy 2D · Diseases · Biological Tree · Simulations · Research   │
│  Personal Twin · Clinical Summary · Support Ledger · Admin CMS      │
└───────────────────────────────┬─────────────────────────────────────┘
                                │ JSON / Multipart (Same-Origin + Bearer)
┌───────────────────────────────▼─────────────────────────────────────┐
│              Express API Server (Node.js v22 native TS)             │
│  server.ts → security.ts (Headers, Same-Origin Guard, Rate Limit)   │
│  server/api.ts · api_phase2.ts · api_phase3.ts                      │
├─────────────────────────────────────────────────────────────────────┤
│  Import & Scientific Adapters Layer (Zero Paid APIs)                │
│  • MONDO / DOID / HPO (mondo-base.json, TSV nodes/edges, OBO)       │
│  • Streaming Clinical Import (CSV/TSV/JSONL, 500-row tx, Synthea)   │
│  • 11 Open Scientific Adapters (offline graceful fallback)          │
├─────────────────────────────────────────────────────────────────────┤
│  Storage Layer: SQLite WAL (data/avitsenna.db, Migration v1–v3)     │
│  FTS5 · Append-only Audit Logs · SHA-256 Duplicate Protection       │
│  (4M+ concurrent prod scale → PostgreSQL migration path below)      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 3. Hozirgi jonli baza holati (`data/avitsenna.db`)

| Jadval | Jonli yozuv soni | Izoh |
|---|---:|---|
| `schema_migrations` | 4 (v1–v4 qo‘llangan) | Migration v4: ilmiy manbalar auditini muvofiqlashtirish |
| `disease_categories` | 19 | Asosiy tibbiy toifalar |
| `diseases` | 5 | `diabetes`, `hypertension`, `asthma`, `ckd`, `gastritis` (barchasi nashr etilgan) |
| `biological_entities` | 41 | `organ`: 8, `organ_system`: 6, `gene`: 4, `cell_type`: 4, `tissue`: 4, `biomarker`: 4, `biological_process`: 4, `protein`: 3, `molecular_pathway`: 3, `cellular_structure`: 1 |
| `biological_relationships` | 31 | Tasdiqlanmagan manbaga bog‘langan yozuvlar `unreviewed`/`disputed` ga o‘tkazilgan |
| `scientific_sources` | 7 | 4 ta rasmiy qo‘llanma HTTP 200 bilan tasdiqlangan (`WHO`, `KDIGO`, `GINA`, `ESC`); 3 ta (`Nature` 404, `PubMed` mos kelmagan PMID tozalangan, `StatPearls` reCAPTCHA) `unreviewed`/`disputed` |
| `anatomy_assets` | 5 | Manba va litsenziya (provenance) saqlanadi |
| `clinical_datasets` | 5 | `ds-synthea`, `ds-mimic-iv`, `ds-mimic-iv-ed`, `ds-eicu-crd`, `ds-physionet-open` |
| `clinical_patients` | 0 | **Haqiqiy vs sintetik:** sun’iy 4M yozuv to‘qib chiqarilmagan |
| `clinical_observations` | 0 | RFC-4180 streaming import (`csv-parse` + `readline`) tayyor |
| `simulation_models` | 2 | `sim-glucose-insulin`, `sim-raas-bp` |
| `ontology_versions` / `terms` / `edges` | 0 | Import mexanizmi tayyor (`mondo-base.json`, TSV, OBO) |

---

## 4. Haqiqiy SQLite WAL Benchmark (50K → 1M kuzatuv)

Vaqtinchalik SQLite WAL bazasida (`node:sqlite`, 1,000 bemor, batch = 5,000) o‘tkazilgan real o‘lchovlar (ekstrapolyatsiyasiz):

| Qatorlar soni | Kiritish vaqti | Tezlik (rows/s) | Disk hajmi | RSS o‘sishi | Lookup p50 | Lookup p95 | `AVG` agregatsiya |
|---:|---:|---:|---:|---:|---:|---:|---:|
| **50,000** | 431 ms | 116,056 | 9.98 MB | +3.41 MB | 0.061 ms | 0.106 ms | 10.69 ms |
| **100,000** | 1,184 ms | 84,448 | 19.54 MB | +5.55 MB | 0.062 ms | 0.138 ms | 21.19 ms |
| **500,000** | 10,015 ms | 49,924 | 97.88 MB | +12.55 MB | 0.064 ms | 0.152 ms | 109.65 ms |
| **1,000,000** | 23,032 ms | 43,419 | 194.18 MB | +16.03 MB | 0.098 ms | 0.382 ms | 281.94 ms |

**Eslatma:** 4M+ bir vaqtning o‘zidagi (concurrent) ishlab chiqarish yuklamasi hali sinovdan o‘tkazilmagan; ekstrapolyatsiya o‘rniga PostgreSQL migratsiyasi tavsiya etiladi.

### PostgreSQL migratsiya rejasi (ko‘p foydalanuvchili 4M+ ishlab chiqarish uchun)
1. **Sxema ko‘chirish:** `clinical_patients` va `clinical_observations` jadvallarini `dataset_id` / `data_origin_type` bo‘yicha PostgreSQL `PARTITION BY LIST` + oylik/yillik bo‘limlarga ajratish.
2. **Indekslar & qidiruv:** SQLite FTS5 → PostgreSQL `tsvector` + `GIN` indeks; `ontology_edges` uchun rekursiv CTE yoki `ltree`.
3. **Import quvuri:** `COPY ... FROM STDIN` va navbat (background worker) orqali resumably batch import.
4. **Kesh & rate limiting:** xotira ichidagi rate limiter → Redis / Cloud Armor.

---

## 5. Imkoniyatlar matritsasi (Ishlayotgan / Qisman / Rejalashtirilgan)

| Modul | Holat | Izoh |
|---|---|---|
| Kasalliklar bazasi + FTS5 + Dublikat birlashtirish + Audit log | **Ishlayapti** | Draft/Review/Publish/Soft-delete/Restore |
| MONDO / DOID / HPO import (`mondo-base.json`, TSV, OBO) | **Ishlayapti** | Versiya, sinonim, `is_obsolete`, `replaced_by`, SHA-256 himoya; avtomatik *verified* qilmaydi |
| 11 ta ochiq ilmiy adapter | **10/11 jonli tasdiqlangan** | `mondo`, `disease_ontology`, `ncbi_medgen`, `hpo`, `uniprot`, `reactome`, `pubmed`, `europe_pmc`, `ensembl`, `ncbi` jonli ma’lumot qaytardi; `who_icd` bepul ro‘yxatdan o‘tishni talab qiladi |
| Streaming klinik import (CSV/TSV/JSONL, Synthea mos) | **Ishlayapti** | RFC-4180 `csv-parse` (ko‘p qatorli qo‘shtirnoq bilan), 500-satrli tranzaksiya, kelib chiqishini qat’iy ajratish (`real_deidentified` vs `synthetic`) |
| 2D Anatomiya atlasi (PNG/JPEG/WEBP + provenance) | **Ishlayapti** | SVG rad etiladi; DICOM/MRI/CT/FASTQ/BAM/VCF parserlar **mavjud emas** |
| Biologik simulyatsiya (`sim-glucose-insulin`) | **Ishlayapti (ta’limiy)** | Yopiq-shaklli algebraik model; individual klinik kalibrlashsiz |
| Biologik simulyatsiya (`sim-raas-bp`) | **Rejalashtirilgan (qolip)** | Differensial tenglamalar hali kalibrlanmagan |
| AI Virtual Patient Research | **Ishlayapti** | Mahalliy SQLite graf; 5 dalil darajasi + *Correlation ≠ Causation* |
| Personal Human Twin | **Ishlayapti** | Autentifikatsiya va egasi bo‘yicha qat’iy izolyatsiya |
| Tirikchilik.uz / Ochiq qo‘llab-quvvatlash | **Tayyor (havolasiz)** | Admin tasdiqlangan rasmiy URL kiritmaguncha faollashmaydi |

---

## 6. Xavfsizlik va bog‘liqliklar holati

- Autentifikatsiya (scrypt + sessiya hash), ishlab chiqarish muhitida qulflangan birinchi-admin bootstrap (`AVITSENNA_ADMIN_PASSCODE` yoki `AVITSENNA_ALLOW_BOOTSTRAP=true`), sozlanadigan `AVITSENNA_TRUST_PROXY` + `req.ip` asosidagi rate limit (`X-Forwarded-For` ni alday olmaydi), RBAC rollari, Personal Twin egasi izolyatsiyasi, o‘zgarmas (append-only) `audit_logs`, formulali CSV eksport himoyasi, PNG/JPEG/WEBP magic-byte tekshiruvi, yo‘l cheklovi (`path.basename` + root check), `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` va `sameOriginGuard` faollashtirilgan.
- **`bun audit`:** **0 ta zaiflik** (`exceljs` olib tashlanib, `adm-zip` + `fast-xml-parser` bilan xavfsiz xotira-ichidagi OOXML `.xlsx` o‘qishga o‘tkazildi).
- **`npm install --dry-run`:** `esbuild` `^0.28.0` ga ko‘tarilgach, dependency ziddiyati (`ERESOLVE`) bartaraf etildi.

---

## 7. GitHub sinxronlash bo‘yicha ko‘rsatma

Ushbu muhitda `.git` katalogi mavjud emas (`fatal: not a git repository`), shu sababli avtomatik commit/push bajarilmadi. Mahalliy repozitoriyga qo‘shish uchun:

```bash
git status
git add .
git commit -m "feat: MONDO import, streaming clinical engine, 5-tier evidence, security & tests"
git push origin main
```

---

## 8. Keyingi bosqich yo‘l xaritasi (2027-01-22 dan keyin)

1. Rasmiy `mondo-base.json`, `doid.obo` va `hp.obo` release fayllarini jonli bazaga yuklab versiyalash.
2. 3 ta tasdiqlanmagan seed yozuvini (`src-nature-beta-2025`, `src-pubmed-hyperinsulinemia`, `src-grays-statpearls`) tekshirilgan PubMed/Crossref havolalari bilan almashtirish.
3. De-identifikatsiya qilingan real yoki rasmiy Synthea kohortini streaming import orqali kiritish.
4. `sim-raas-bp` modelini peer-reviewed differensial tenglamalar bilan kalibrlash.
5. `Content-Security-Policy` sarlavhasini qo‘shish va ishlab chiqarish uchun tashqi rate-limiter (Redis) joriy etish.
6. Ko‘p foydalanuvchili 4M+ yuklama uchun PostgreSQL migratsiyasini amalga oshirish.
