import { FormEvent, useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Copy,
  Trash2,
  RotateCcw,
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Database,
  ExternalLink,
  Archive,
} from 'lucide-react';
import { apiFetch, downloadProtectedFile } from '../../lib/api';
import { DiseaseFormModal } from './DiseaseFormModal';
import { AdminDiseaseMergeBar } from './AdminPhase2Sections';
import type { AdminUserSession } from './AdminAuthGate';

interface CategoryRow {
  id: string;
  name_en: string;
  name_uz: string;
}

interface DiseaseRow {
  id: string;
  official_name: string;
  official_name_uz: string | null;
  latin_name: string | null;
  icd10_code: string | null;
  icd11_code: string | null;
  mondo_id: string | null;
  category_id: string;
  category_name_en?: string;
  publication_status: string;
  verification_status: string;
  is_deleted: boolean;
  updated_at: string;
}

const PUB_BADGE: Record<string, string> = {
  published: 'text-normal-bright',
  approved: 'text-normal-bright',
  submitted: 'text-cyan-accent',
  under_review: 'text-caution-bright',
  draft: 'text-app-text-muted',
  returned: 'text-caution-bright',
  rejected: 'text-pathology-bright',
  archived: 'text-app-text-muted opacity-70',
};

/* ---------------- 4.1 ADMIN DASHBOARD ---------------- */
export function AdminDashboardSection({
  user,
  onNavigateAdmin,
}: {
  user: AdminUserSession;
  onNavigateAdmin: (sub: string) => void;
}) {
  const [data, setData] = useState<{
    counts: Record<string, number>;
    dataQuality: Record<string, number>;
    recentAudit: Array<{
      id: string;
      actor_email: string;
      action: string;
      summary: string;
      created_at: string;
    }>;
  } | null>(null);
  const [backups, setBackups] = useState<{ filename: string; size: number; createdAt: string }[]>([]);
  const [backupMsg, setBackupMsg] = useState('');

  const canBackup = user.permissions.includes('backup:manage');

  const load = async () => {
    const res = await apiFetch<typeof data>('/api/admin/dashboard');
    setData(res);
    if (canBackup) {
      const b = await apiFetch<{ items: typeof backups }>('/api/admin/backups');
      setBackups(b.items);
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const createBackup = async () => {
    setBackupMsg('Creating SQLite snapshot...');
    try {
      const res = await apiFetch<{ backup: { filename: string } }>('/api/admin/backups', {
        method: 'POST',
      });
      setBackupMsg(`Saved: ${res.backup.filename}`);
      await load();
    } catch (err) {
      setBackupMsg(err instanceof Error ? err.message : 'Backup failed');
    }
  };

  if (!data) {
    return <div className="p-6 text-xs text-app-text-muted">Loading live database metrics...</div>;
  }

  const c = data.counts;
  const kpis = [
    { label: 'Total Diseases', value: c.totalDiseases, sub: `${c.verifiedDiseases} verified`, action: 'diseases' },
    { label: 'Published', value: c.publishedDiseases, sub: 'Visible in public atlas', action: 'diseases' },
    { label: 'Drafts', value: c.draftDiseases, sub: `${c.unreviewedDiseases} unreviewed/imported`, action: 'diseases' },
    { label: 'Pending Review', value: c.pendingReview, sub: `${c.rejectedDiseases} rejected`, action: 'diseases' },
    { label: 'Biological Entities', value: c.totalEntities, sub: 'Organs, cells, genes, proteins', action: 'biology' },
    { label: 'Relationships', value: c.totalRelationships, sub: 'Graph edges in SQLite', action: 'relationships' },
    { label: 'Scientific Sources', value: c.totalSources, sub: 'WHO, PubMed, DOI refs', action: 'sources' },
    { label: 'Imported Datasets', value: c.importedDatasets, sub: `${c.activeUsers} active users`, action: 'imports' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-xl font-bold text-app-text">Admin Dashboard</h1>
          <p className="text-xs text-app-text-muted">
            Live database metrics computed directly from SQLite records.
          </p>
        </div>
        {canBackup && (
          <button
            type="button"
            onClick={createBackup}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-app-surface-high border border-app-border-active text-xs font-semibold text-app-text hover:bg-app-surface"
          >
            <Database className="w-3.5 h-3.5 text-cyan-accent" />
            <span>Create SQLite Backup</span>
          </button>
        )}
      </div>

      {backupMsg && (
        <div className="px-3 py-2 rounded bg-normal/15 border border-normal-bright text-xs text-normal-bright">
          {backupMsg}
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {kpis.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => onNavigateAdmin(k.action)}
            className="text-left rounded-md bg-app-surface-low border border-app-border hover:border-app-border-active p-4 transition-colors"
          >
            <div className="text-[11px] font-semibold font-label text-app-secondary-text">
              {k.label}
            </div>
            <div className="font-mono text-2xl font-bold text-app-text tabular-nums mt-1">
              {k.value}
            </div>
            <div className="text-[11px] text-app-text-muted mt-0.5">{k.sub}</div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.3fr] gap-4">
        <div className="rounded-md bg-app-surface-low border border-app-border p-4 space-y-3">
          <h2 className="font-headline text-sm font-semibold text-app-text">
            Data Quality Indicators
          </h2>
          {[
            { label: 'Scientific Definition Coverage', pct: data.dataQuality.definitionCoverage },
            { label: 'ICD-10 Code Coverage', pct: data.dataQuality.icd10Coverage },
            { label: 'MONDO Identifier Coverage', pct: data.dataQuality.mondoCoverage },
          ].map((q) => (
            <div key={q.label} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-app-text-muted">{q.label}</span>
                <span className="font-mono text-app-text tabular-nums">{q.pct}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-app-surface overflow-hidden">
                <div
                  className="h-full bg-cyan-accent rounded-full"
                  style={{ width: `${q.pct}%` }}
                />
              </div>
            </div>
          ))}

          {canBackup && backups.length > 0 && (
            <div className="pt-3 border-t border-app-border/60 space-y-1.5">
              <div className="text-xs font-semibold text-app-secondary-text">Recent Backups</div>
              {backups.slice(0, 3).map((b) => (
                <div key={b.filename} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono text-app-text-muted truncate">{b.filename}</span>
                  <button
                    type="button"
                    onClick={() => downloadProtectedFile(`/api/admin/backups/${b.filename}/download`, b.filename)}
                    className="text-cyan-accent hover:underline shrink-0"
                  >
                    Download
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-md bg-app-surface-low border border-app-border p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-sm font-semibold text-app-text">
              Recent Administrative Activity
            </h2>
            <button
              type="button"
              onClick={() => onNavigateAdmin('audit')}
              className="text-xs text-cyan-accent hover:underline"
            >
              View all logs
            </button>
          </div>
          {data.recentAudit.length === 0 ? (
            <p className="text-xs text-app-text-muted">No administrative actions recorded yet.</p>
          ) : (
            <ul className="divide-y divide-app-border/40 text-xs">
              {data.recentAudit.slice(0, 7).map((a) => (
                <li key={a.id} className="py-2 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-app-text font-medium truncate">{a.summary}</div>
                    <div className="text-[11px] text-app-text-muted">
                      {a.actor_email} · <span className="font-mono">{a.action}</span>
                    </div>
                  </div>
                  <span className="font-mono text-[10px] text-app-text-muted shrink-0 tabular-nums">
                    {new Date(a.created_at).toLocaleDateString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- 4.2 DISEASE MANAGEMENT ---------------- */
export function AdminDiseasesSection({ user }: { user: AdminUserSession }) {
  const [items, setItems] = useState<DiseaseRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [entities, setEntities] = useState<{ id: string; name: string; entity_type: string }[]>([]);
  const [sources, setSources] = useState<{ id: string; title: string; journal_or_source: string; identifier_value: string | null }[]>([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('all');
  const [pubStatus, setPubStatus] = useState('all');
  const [verStatus, setVerStatus] = useState('all');
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<DiseaseRow | null>(null);
  const [toast, setToast] = useState('');

  const canWrite = user.permissions.includes('diseases:write');
  const canDelete = user.permissions.includes('diseases:delete');
  const canReview = user.permissions.includes('diseases:review');
  const canPublish = user.permissions.includes('diseases:publish');

  const fetchList = async () => {
    const params = new URLSearchParams({
      q,
      category,
      publication_status: pubStatus,
      verification_status: verStatus,
      includeDeleted: String(includeDeleted),
      page: String(page),
      limit: '15',
    });
    const res = await apiFetch<{
      items: DiseaseRow[];
      total: number;
      totalPages: number;
    }>(`/api/admin/diseases?${params}`);
    setItems(res.items);
    setTotal(res.total);
    setTotalPages(res.totalPages);
  };

  useEffect(() => {
    apiFetch<{ categories: CategoryRow[] }>('/api/categories').then((r) => setCategories(r.categories)).catch(() => {});
    apiFetch<{ items: typeof entities }>('/api/admin/biology').then((r) => setEntities(r.items)).catch(() => {});
    apiFetch<{ items: typeof sources }>('/api/admin/sources').then((r) => setSources(r.items)).catch(() => {});
  }, []);

  useEffect(() => {
    fetchList().catch(() => {});
  }, [q, category, pubStatus, verStatus, includeDeleted, page]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const handleReviewAction = async (id: string, action: string) => {
    try {
      await apiFetch(`/api/admin/diseases/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      showToast(`Review status updated: ${action}`);
      await fetchList();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed');
    }
  };

  const handleDuplicate = async (id: string) => {
    await apiFetch(`/api/admin/diseases/${id}/duplicate`, { method: 'POST' });
    showToast('Duplicated disease as draft');
    await fetchList();
  };

  const handleSoftDelete = async (row: DiseaseRow) => {
    await apiFetch(`/api/admin/diseases/${row.id}`, { method: 'DELETE' });
    setConfirmDelete(null);
    showToast(`Archived "${row.official_name}" (recoverable)`);
    await fetchList();
  };

  const handleRestore = async (id: string) => {
    await apiFetch(`/api/admin/diseases/${id}/restore`, { method: 'POST' });
    showToast('Restored disease as draft');
    await fetchList();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-xl font-bold text-app-text">
            Disease Management ({total})
          </h1>
          <p className="text-xs text-app-text-muted">
            Full lifecycle: Draft → Submitted → Under Review → Approved → Published.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadProtectedFile('/api/admin/diseases/export?format=csv', 'avitsenna-diseases.csv')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-app-surface-low border border-app-border text-xs font-semibold text-app-text hover:border-app-border-active"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => downloadProtectedFile('/api/admin/diseases/export?format=json', 'avitsenna-diseases.json')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-app-surface-low border border-app-border text-xs font-semibold text-app-text hover:border-app-border-active"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
          {canWrite && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-electric-blue text-[#060E1F] text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Disease</span>
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div className="px-3 py-2 rounded bg-app-surface-high border border-app-border-active text-xs text-cyan-accent">
          {toast}
        </div>
      )}

      {canWrite && canDelete && (
        <AdminDiseaseMergeBar
          diseases={items.filter((i) => !i.is_deleted)}
          onMerged={fetchList}
        />
      )}

      {/* Filter Toolbar */}
      <div className="rounded-md bg-app-surface-low border border-app-border p-3 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-app-text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, ICD-10, MONDO..."
            className="w-full pl-8 pr-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text focus:border-app-border-active focus:outline-none"
          />
        </div>
        <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text">
          <option value="all">All Categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name_en}</option>)}
        </select>
        <select value={pubStatus} onChange={(e) => { setPubStatus(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text">
          <option value="all">All Pub Status</option>
          <option value="draft">Draft</option>
          <option value="submitted">Submitted</option>
          <option value="under_review">Under Review</option>
          <option value="approved">Approved</option>
          <option value="published">Published</option>
          <option value="returned">Returned</option>
          <option value="rejected">Rejected</option>
          <option value="archived">Archived</option>
        </select>
        <select value={verStatus} onChange={(e) => { setVerStatus(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text">
          <option value="all">All Verification</option>
          <option value="imported">Imported</option>
          <option value="unreviewed">Unreviewed</option>
          <option value="reviewed">Reviewed</option>
          <option value="verified">Verified</option>
          <option value="published">Published</option>
          <option value="disputed">Disputed</option>
          <option value="outdated">Outdated</option>
        </select>
        <label className="flex items-center gap-1.5 text-xs text-app-text-muted px-2 cursor-pointer">
          <input type="checkbox" checked={includeDeleted} onChange={(e) => setIncludeDeleted(e.target.checked)} />
          <span>Show archived</span>
        </label>
      </div>

      {/* Table */}
      <div className="rounded-md bg-app-surface-lowest border border-app-border overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[820px]">
          <thead>
            <tr className="bg-app-surface-low border-b border-app-border text-[11px] font-label text-app-secondary-text">
              <th className="py-2.5 px-3 font-semibold">Disease</th>
              <th className="py-2.5 px-3 font-semibold">Codes</th>
              <th className="py-2.5 px-3 font-semibold">Category</th>
              <th className="py-2.5 px-3 font-semibold">Workflow</th>
              <th className="py-2.5 px-3 font-semibold">Verification</th>
              <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-app-border/40 text-xs">
            {items.map((row) => (
              <tr key={row.id} className={`hover:bg-app-surface-low/50 ${row.is_deleted ? 'opacity-60' : ''}`}>
                <td className="py-2.5 px-3">
                  <div className="font-semibold text-app-text">{row.official_name}</div>
                  <div className="text-[11px] text-app-text-muted">
                    {row.official_name_uz || row.latin_name || row.id}
                  </div>
                </td>
                <td className="py-2.5 px-3 font-mono text-[11px] text-app-secondary-text">
                  {[row.icd10_code, row.mondo_id].filter(Boolean).join(' · ') || '—'}
                </td>
                <td className="py-2.5 px-3 text-app-text-muted">{row.category_name_en || row.category_id}</td>
                <td className={`py-2.5 px-3 font-semibold font-label ${PUB_BADGE[row.publication_status] || 'text-app-text-muted'}`}>
                  {row.publication_status}
                </td>
                <td className="py-2.5 px-3 text-app-text-muted font-mono text-[11px]">
                  {row.verification_status}
                </td>
                <td className="py-2.5 px-3">
                  <div className="flex items-center justify-end gap-1.5">
                    {!row.is_deleted ? (
                      <>
                        {canReview && row.publication_status !== 'published' && (
                          <button type="button" onClick={() => handleReviewAction(row.id, 'approve')} className="px-2 py-1 rounded bg-app-surface border border-normal-bright/50 text-[10px] font-semibold text-normal-bright">
                            Approve
                          </button>
                        )}
                        {canPublish && row.publication_status !== 'published' && (
                          <button type="button" onClick={() => handleReviewAction(row.id, 'publish')} className="px-2 py-1 rounded bg-normal text-on-normal text-[10px] font-semibold">
                            Publish
                          </button>
                        )}
                        {canWrite && (
                          <button type="button" onClick={() => { setEditingId(row.id); setModalOpen(true); }} title="Edit" className="p-1.5 rounded bg-app-surface border border-app-border text-app-text hover:border-app-border-active">
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canWrite && (
                          <button type="button" onClick={() => handleDuplicate(row.id)} title="Duplicate" className="p-1.5 rounded bg-app-surface border border-app-border text-app-text hover:border-app-border-active">
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button type="button" onClick={() => setConfirmDelete(row)} title="Soft delete" className="p-1.5 rounded bg-app-surface border border-pathology-bright/40 text-pathology-bright hover:bg-pathology/15">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    ) : (
                      canDelete && (
                        <button type="button" onClick={() => handleRestore(row.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-app-surface border border-app-border-active text-[11px] font-semibold text-cyan-accent">
                          <RotateCcw className="w-3 h-3" />
                          Restore
                        </button>
                      )
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-app-text-muted">
                  No diseases match current filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-app-text-muted">
        <span className="font-mono tabular-nums">
          Page {page} / {totalPages}
        </span>
        <div className="flex gap-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1 rounded bg-app-surface-low border border-app-border disabled:opacity-40">Previous</button>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1 rounded bg-app-surface-low border border-app-border disabled:opacity-40">Next</button>
        </div>
      </div>

      {modalOpen && (
        <DiseaseFormModal
          existingId={editingId}
          categories={categories}
          entities={entities}
          sources={sources}
          onClose={() => setModalOpen(false)}
          onSaved={() => {
            setModalOpen(false);
            showToast(editingId ? 'Disease updated' : 'Disease created as draft');
            fetchList();
          }}
        />
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-md bg-app-surface-low border border-pathology-bright p-5 space-y-3">
            <h3 className="font-headline text-base font-semibold text-app-text">
              Archive "{confirmDelete.official_name}"?
            </h3>
            <p className="text-xs text-app-text-muted">
              This performs a soft deletion so the record can be restored later and remains in audit history.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setConfirmDelete(null)} className="px-3 py-1.5 rounded border border-app-border text-xs">Cancel</button>
              <button type="button" onClick={() => handleSoftDelete(confirmDelete)} className="px-3 py-1.5 rounded bg-pathology text-on-pathology text-xs font-semibold">Archive Record</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- 4.4 BIOLOGICAL ENTITIES ---------------- */
export function AdminBiologySection({ user }: { user: AdminUserSession }) {
  const [items, setItems] = useState<{ id: string; entity_type: string; name: string; name_uz: string | null; external_id: string | null; verification_status: string }[]>([]);
  const [typeFilter, setTypeFilter] = useState('all');
  const [name, setName] = useState('');
  const [nameUz, setNameUz] = useState('');
  const [entityType, setEntityType] = useState('gene');
  const [extId, setExtId] = useState('');
  const [desc, setDesc] = useState('');
  const canWrite = user.permissions.includes('biology:write');

  const load = async () => {
    const res = await apiFetch<{ items: typeof items }>(`/api/admin/biology?type=${typeFilter}`);
    setItems(res.items);
  };

  useEffect(() => {
    load().catch(() => {});
  }, [typeFilter]);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await apiFetch('/api/admin/biology', {
      method: 'POST',
      body: JSON.stringify({ entity_type: entityType, name, name_uz: nameUz || null, external_id: extId || null, description: desc || null }),
    });
    setName(''); setNameUz(''); setExtId(''); setDesc('');
    await load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-headline text-xl font-bold text-app-text">Biological Entities ({items.length})</h1>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="px-2.5 py-1.5 rounded bg-app-surface-low border border-app-border text-xs text-app-text">
          <option value="all">All Types</option>
          {['organ_system', 'organ', 'tissue', 'cell_type', 'cellular_structure', 'gene', 'protein', 'biomarker', 'molecular_pathway', 'biological_process'].map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>

      {canWrite && (
        <form onSubmit={handleAdd} className="rounded-md bg-app-surface-low border border-app-border p-3.5 grid grid-cols-1 md:grid-cols-6 gap-2">
          <select value={entityType} onChange={(e) => setEntityType(e.target.value)} className="px-2.5 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text">
            {['organ_system', 'organ', 'tissue', 'cell_type', 'cellular_structure', 'gene', 'protein', 'biomarker', 'molecular_pathway', 'biological_process'].map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Entity name" className="px-2.5 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text" />
          <input value={nameUz} onChange={(e) => setNameUz(e.target.value)} placeholder="Uzbek name" className="px-2.5 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text" />
          <input value={extId} onChange={(e) => setExtId(e.target.value)} placeholder="External ID (HGNC/UniProt)" className="px-2.5 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text" />
          <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Short description" className="px-2.5 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text" />
          <button type="submit" className="px-3 py-1.5 rounded bg-electric-blue text-[#060E1F] text-xs font-semibold">Add Entity</button>
        </form>
      )}

      <div className="rounded-md bg-app-surface-lowest border border-app-border overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[650px]">
          <thead>
            <tr className="bg-app-surface-low border-b border-app-border text-[11px] text-app-secondary-text">
              <th className="py-2.5 px-3">Name</th>
              <th className="py-2.5 px-3">Type</th>
              <th className="py-2.5 px-3">External ID</th>
              <th className="py-2.5 px-3">Status</th>
              {canWrite && <th className="py-2.5 px-3 text-right">Archive</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-app-border/40">
            {items.map((e) => (
              <tr key={e.id}>
                <td className="py-2 px-3">
                  <div className="font-medium text-app-text">{e.name}</div>
                  {e.name_uz && <div className="text-[11px] text-app-text-muted">{e.name_uz}</div>}
                </td>
                <td className="py-2 px-3 font-mono text-[11px] text-app-secondary-text">{e.entity_type}</td>
                <td className="py-2 px-3 font-mono text-[11px] text-app-text-muted">{e.external_id || '—'}</td>
                <td className="py-2 px-3 text-normal-bright text-[11px]">{e.verification_status}</td>
                {canWrite && (
                  <td className="py-2 px-3 text-right">
                    <button type="button" onClick={async () => { await apiFetch(`/api/admin/biology/${e.id}`, { method: 'DELETE' }); load(); }} className="p-1 text-app-text-muted hover:text-pathology-bright" title="Archive">
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- 4.5 RELATIONSHIPS ---------------- */
export function AdminRelationshipsSection({ user }: { user: AdminUserSession }) {
  const [rels, setRels] = useState<Array<{ id: string; source_name: string; target_name: string; relationship_type: string; effect_mode: string; evidence_class: string; confidence_score: number | null; journal_or_source: string | null }>>([]);
  const [entities, setEntities] = useState<{ id: string; name: string }[]>([]);
  const [diseases, setDiseases] = useState<{ id: string; official_name: string }[]>([]);
  const [sources, setSources] = useState<{ id: string; title: string }[]>([]);
  const [sourceKind, setSourceKind] = useState<'disease' | 'entity'>('disease');
  const [sourceId, setSourceId] = useState('');
  const [relType, setRelType] = useState('affects');
  const [targetKind, setTargetKind] = useState<'disease' | 'entity'>('entity');
  const [targetId, setTargetId] = useState('');
  const [effectMode, setEffectMode] = useState<'direct' | 'indirect'>('direct');
  const [evidenceClass, setEvidenceClass] = useState('moderate');
  const [srcRefId, setSrcRefId] = useState('');
  const [note, setNote] = useState('');
  const canWrite = user.permissions.includes('relationships:write');

  const load = async () => {
    const [r, e, d, s] = await Promise.all([
      apiFetch<{ items: typeof rels }>('/api/admin/relationships'),
      apiFetch<{ items: typeof entities }>('/api/admin/biology'),
      apiFetch<{ items: typeof diseases }>('/api/admin/diseases?limit=100'),
      apiFetch<{ items: typeof sources }>('/api/admin/sources'),
    ]);
    setRels(r.items);
    setEntities(e.items);
    setDiseases(d.items);
    setSources(s.items);
    if (!sourceId && d.items[0]) setSourceId(d.items[0].id);
    if (!targetId && e.items[0]) setTargetId(e.items[0].id);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!sourceId || !targetId) return;
    await apiFetch('/api/admin/relationships', {
      method: 'POST',
      body: JSON.stringify({
        source_kind: sourceKind,
        source_id: sourceId,
        target_kind: targetKind,
        target_id: targetId,
        relationship_type: relType,
        effect_mode: effectMode,
        evidence_class: evidenceClass,
        scientific_source_id: srcRefId || null,
        evidence_note: note || null,
      }),
    });
    setNote('');
    await load();
  };

  return (
    <div className="space-y-4">
      <h1 className="font-headline text-xl font-bold text-app-text">
        Biological Relationships ({rels.length})
      </h1>

      {canWrite && (
        <form onSubmit={handleCreate} className="rounded-md bg-app-surface-low border border-app-border p-3.5 grid grid-cols-1 md:grid-cols-4 gap-2 text-xs">
          <div className="flex gap-1">
            <select value={sourceKind} onChange={(e) => setSourceKind(e.target.value as 'disease' | 'entity')} className="px-2 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text">
              <option value="disease">Disease</option>
              <option value="entity">Entity</option>
            </select>
            <select value={sourceId} onChange={(e) => setSourceId(e.target.value)} className="flex-1 min-w-0 px-2 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text">
              {(sourceKind === 'disease' ? diseases.map((d) => ({ id: d.id, label: d.official_name })) : entities.map((en) => ({ id: en.id, label: en.name }))).map((o) => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
          </div>
          <select value={relType} onChange={(e) => setRelType(e.target.value)} className="px-2 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text">
            {['affects', 'causes', 'contains', 'encodes', 'participates_in', 'associated_with', 'secondary_effect', 'complication', 'inhibits', 'activates'].map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <div className="flex gap-1">
            <select value={targetKind} onChange={(e) => setTargetKind(e.target.value as 'disease' | 'entity')} className="px-2 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text">
              <option value="entity">Entity</option>
              <option value="disease">Disease</option>
            </select>
            <select value={targetId} onChange={(e) => setTargetId(e.target.value)} className="flex-1 min-w-0 px-2 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text">
              {(targetKind === 'disease' ? diseases.map((d) => ({ id: d.id, label: d.official_name })) : entities.map((en) => ({ id: en.id, label: en.name }))).map((o) => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-1">
            <select value={effectMode} onChange={(e) => setEffectMode(e.target.value as 'direct' | 'indirect')} className="px-2 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text">
              <option value="direct">Direct</option>
              <option value="indirect">Indirect</option>
            </select>
            <select value={evidenceClass} onChange={(e) => setEvidenceClass(e.target.value)} className="flex-1 px-2 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text">
              <option value="confirmed">Confirmed</option>
              <option value="moderate">Moderate</option>
              <option value="preliminary">Preliminary</option>
              <option value="contradictory">Contradictory</option>
              <option value="unreviewed">Unreviewed</option>
            </select>
          </div>
          <select value={srcRefId} onChange={(e) => setSrcRefId(e.target.value)} className="md:col-span-2 px-2 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text">
            <option value="">Optional linked source...</option>
            {sources.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Evidence note" className="px-2.5 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text" />
          <button type="submit" className="px-3 py-1.5 rounded bg-electric-blue text-[#060E1F] font-semibold">Link Relationship</button>
        </form>
      )}

      <div className="rounded-md bg-app-surface-lowest border border-app-border overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[720px]">
          <thead>
            <tr className="bg-app-surface-low border-b border-app-border text-[11px] text-app-secondary-text">
              <th className="py-2.5 px-3">Relationship</th>
              <th className="py-2.5 px-3">Mode</th>
              <th className="py-2.5 px-3">Evidence</th>
              <th className="py-2.5 px-3">Source</th>
              {canWrite && <th className="py-2.5 px-3 text-right">Remove</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-app-border/40">
            {rels.map((r) => (
              <tr key={r.id}>
                <td className="py-2 px-3 text-app-text">
                  <span className="font-semibold">{r.source_name}</span>{' '}
                  <span className="font-mono text-cyan-accent">→ {r.relationship_type} →</span>{' '}
                  <span className="font-semibold">{r.target_name}</span>
                </td>
                <td className="py-2 px-3 text-app-text-muted">{r.effect_mode}</td>
                <td className={`py-2 px-3 font-medium ${r.evidence_class === 'contradictory' ? 'text-caution-bright' : 'text-normal-bright'}`}>
                  {r.evidence_class}
                </td>
                <td className="py-2 px-3 text-app-text-muted">{r.journal_or_source || '—'}</td>
                {canWrite && (
                  <td className="py-2 px-3 text-right">
                    <button type="button" onClick={async () => { await apiFetch(`/api/admin/relationships/${r.id}`, { method: 'DELETE' }); load(); }} className="p-1 text-app-text-muted hover:text-pathology-bright">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- 4.6 SCIENTIFIC SOURCES ---------------- */
export function AdminSourcesSection({ user }: { user: AdminUserSession }) {
  const [items, setItems] = useState<Array<{ id: string; title: string; journal_or_source: string; identifier_type: string; identifier_value: string | null; publication_year: number | null; verification_status: string; evidence_quality: string; url: string | null }>>([]);
  const [title, setTitle] = useState('');
  const [journal, setJournal] = useState('');
  const [idType, setIdType] = useState('PMID');
  const [idVal, setIdVal] = useState('');
  const [year, setYear] = useState('');
  const [epmcQuery, setEpmcQuery] = useState('');
  const [epmcResults, setEpmcResults] = useState<Array<{ title: string; journal: string; year: number | null; pmid: string | null; doi: string | null; url: string | null }>>([]);
  const [epmcErr, setEpmcErr] = useState('');
  const canWrite = user.permissions.includes('sources:write');
  const canVerify = user.permissions.includes('sources:verify');

  const load = async () => {
    const res = await apiFetch<{ items: typeof items }>('/api/admin/sources');
    setItems(res.items);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const addSource = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/sources', {
      method: 'POST',
      body: JSON.stringify({
        title,
        journal_or_source: journal,
        identifier_type: idType,
        identifier_value: idVal || null,
        publication_year: year ? Number(year) : null,
      }),
    });
    setTitle(''); setJournal(''); setIdVal(''); setYear('');
    await load();
  };

  const searchPmc = async () => {
    setEpmcErr('');
    try {
      const res = await apiFetch<{ results: typeof epmcResults }>(`/api/admin/imports/europe-pmc?q=${encodeURIComponent(epmcQuery)}`);
      setEpmcResults(res.results);
    } catch (err) {
      setEpmcErr(err instanceof Error ? err.message : 'Europe PMC lookup failed');
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="font-headline text-xl font-bold text-app-text">
        Sources & Evidence Registry ({items.length})
      </h1>

      {canWrite && (
        <form onSubmit={addSource} className="rounded-md bg-app-surface-low border border-app-border p-3.5 grid grid-cols-1 md:grid-cols-7 gap-2 text-xs">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Publication title" className="md:col-span-2 px-2.5 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text" />
          <input required value={journal} onChange={(e) => setJournal(e.target.value)} placeholder="Journal / Source" className="px-2.5 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text" />
          <select value={idType} onChange={(e) => setIdType(e.target.value)} className="px-2 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text">
            {['PMID', 'DOI', 'WHO', 'MONDO', 'URL', 'OTHER'].map((t) => <option key={t}>{t}</option>)}
          </select>
          <input value={idVal} onChange={(e) => setIdVal(e.target.value)} placeholder="ID / DOI / PMID" className="px-2.5 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text" />
          <input value={year} onChange={(e) => setYear(e.target.value)} type="number" min={1800} max={2100} placeholder="Year" className="px-2.5 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text" />
          <button type="submit" className="px-3 py-1.5 rounded bg-electric-blue text-[#060E1F] font-semibold">Add Source</button>
        </form>
      )}

      {canWrite && (
        <div className="rounded-md bg-app-surface-low border border-app-border p-3.5 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-app-secondary-text">Live Europe PMC Lookup:</span>
            <input value={epmcQuery} onChange={(e) => setEpmcQuery(e.target.value)} placeholder="e.g. insulin resistance TCF7L2" className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text" />
            <button type="button" onClick={searchPmc} className="px-3 py-1.5 rounded bg-app-surface-high border border-app-border-active text-xs font-semibold text-cyan-accent">Search Europe PMC</button>
          </div>
          {epmcErr && <div className="text-xs text-caution-bright">{epmcErr}</div>}
          {epmcResults.length > 0 && (
            <div className="divide-y divide-app-border/40 text-xs max-h-48 overflow-y-auto">
              {epmcResults.map((r, i) => (
                <div key={i} className="py-1.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-app-text truncate">{r.title}</div>
                    <div className="text-[11px] text-app-text-muted">{r.journal} ({r.year || 'n.d.'}) {r.pmid ? `· PMID:${r.pmid}` : ''}</div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch('/api/admin/sources', {
                        method: 'POST',
                        body: JSON.stringify({
                          title: r.title,
                          journal_or_source: r.journal,
                          identifier_type: r.pmid ? 'PMID' : r.doi ? 'DOI' : 'URL',
                          identifier_value: r.pmid || r.doi || null,
                          publication_year: r.year,
                          url: r.url,
                          attribution: 'Europe PMC',
                        }),
                      });
                      await load();
                    }}
                    className="px-2.5 py-1 rounded bg-app-surface border border-app-border-active text-[11px] font-semibold text-app-text shrink-0"
                  >
                    Import Citation
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="space-y-2">
        {items.map((s) => (
          <div key={s.id} className="rounded-md bg-app-surface-low border border-app-border p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-app-text">{s.title}</div>
              <div className="text-[11px] text-app-text-muted">
                {s.journal_or_source} · {s.publication_year || 'Year N/A'} ·{' '}
                <span className="font-mono text-app-secondary-text">{s.identifier_type}: {s.identifier_value || '—'}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className={`font-semibold font-label ${s.verification_status === 'verified' ? 'text-normal-bright' : s.verification_status === 'disputed' ? 'text-caution-bright' : 'text-app-text-muted'}`}>
                {s.verification_status}
              </span>
              {canVerify && (
                <>
                  <button type="button" onClick={async () => { await apiFetch(`/api/admin/sources/${s.id}/verify`, { method: 'POST', body: JSON.stringify({ verification_status: 'verified' }) }); load(); }} className="px-2 py-1 rounded bg-normal/20 border border-normal-bright/60 text-[10px] font-semibold text-normal-bright">Verify</button>
                  <button type="button" onClick={async () => { await apiFetch(`/api/admin/sources/${s.id}/verify`, { method: 'POST', body: JSON.stringify({ verification_status: 'outdated' }) }); load(); }} className="px-2 py-1 rounded bg-app-surface border border-app-border text-[10px] font-semibold text-app-text-muted">Outdated</button>
                </>
              )}
              {s.url && (
                <a href={s.url} target="_blank" rel="noreferrer" className="text-cyan-accent" title="Open source URL">
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- 4.7 IMPORT MANAGEMENT ---------------- */
interface ImportJobSummary {
  id: string;
  filename: string;
  file_format: string;
  status: string;
  total_records: number;
  valid_records: number;
  duplicate_records: number;
  conflict_records: number;
  imported_count: number;
  skipped_count: number;
  created_by: string;
  created_at: string;
  source_metadata?: { notes?: string[] };
  preview_records?: Array<{
    official_name: string;
    icd10_code?: string;
    mondo_id?: string;
    category_id: string;
    missing_fields: string[];
    duplicate_reason: string | null;
    conflicts: string[];
    validation_error: string | null;
    source_location?: string | null;
  }>;
}

export function AdminImportsSection({ user }: { user: AdminUserSession }) {
  const [jobs, setJobs] = useState<ImportJobSummary[]>([]);
  const [adapters, setAdapters] = useState<Array<{ id: string; name: string; formats: string[]; license: string; commercialUse: string; completenessNote: string; liveConnectorSupported: boolean }>>([]);
  const [activeJob, setActiveJob] = useState<ImportJobSummary | null>(null);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const canManage = user.permissions.includes('imports:manage');
  const canApprove = user.permissions.includes('imports:approve');

  const load = async () => {
    const [j, a] = await Promise.all([
      apiFetch<{ items: ImportJobSummary[] }>('/api/admin/imports'),
      apiFetch<{ adapters: typeof adapters }>('/api/admin/imports/adapters'),
    ]);
    setJobs(j.items);
    setAdapters(a.adapters);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleUpload = async (file: File) => {
    setUploading(true);
    setMsg('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch<{ job: ImportJobSummary }>('/api/admin/imports/upload', {
        method: 'POST',
        body: fd,
      });
      setActiveJob(res.job);
      setMsg(`Parsed ${res.job.total_records} records from "${res.job.filename}" — review preview below before approving.`);
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const inspectJob = async (id: string) => {
    const res = await apiFetch<{ job: ImportJobSummary }>(`/api/admin/imports/${id}`);
    setActiveJob(res.job);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-headline text-xl font-bold text-app-text">Dataset Import Engine</h1>
        <p className="text-xs text-app-text-muted">
          Deterministic parser for JSON, CSV, XLSX, XML, PDF, and ZIP archives. Imported records are staged as unreviewed drafts and never silently overwrite existing diseases.
        </p>
      </div>

      {canManage && (
        <label className="rounded-md bg-app-surface-low border-2 border-dashed border-app-border-active p-6 flex flex-col items-center justify-center gap-2 cursor-pointer hover:bg-app-surface transition-colors">
          <Upload className="w-6 h-6 text-cyan-accent" />
          <div className="text-sm font-semibold text-app-text">
            {uploading ? 'Parsing dataset...' : 'Upload dataset file (JSON, CSV, XLSX, XML, PDF, ZIP)'}
          </div>
          <div className="text-[11px] text-app-text-muted">Max file size 20 MB · Preview & validation before publication</div>
          <input
            type="file"
            accept=".json,.csv,.xlsx,.xml,.pdf,.zip"
            className="hidden"
            disabled={uploading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUpload(f);
              e.target.value = '';
            }}
          />
        </label>
      )}

      {msg && (
        <div className="px-3 py-2 rounded bg-app-surface-high border border-app-border-active text-xs text-cyan-accent">
          {msg}
        </div>
      )}

      {/* Preview Panel */}
      {activeJob && (
        <div className="rounded-md bg-app-surface-low border border-app-border-active p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-sm font-semibold text-app-text">
                Preview: {activeJob.filename} ({activeJob.file_format.toUpperCase()})
              </h2>
              <div className="text-[11px] text-app-text-muted font-mono">
                Total: {activeJob.total_records} · Valid: {activeJob.valid_records} · Duplicates: {activeJob.duplicate_records} · Conflicts: {activeJob.conflict_records}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {activeJob.status === 'preview' && canApprove && (
                <>
                  <label className="flex items-center gap-1 text-[11px] text-app-text-muted">
                    <input type="checkbox" checked={skipDuplicates} onChange={(e) => setSkipDuplicates(e.target.checked)} />
                    Skip duplicates
                  </label>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/admin/imports/${activeJob.id}/approve`, {
                        method: 'POST',
                        body: JSON.stringify({ skipDuplicates }),
                      });
                      setMsg('Import approved: records created as Draft (Imported).');
                      await inspectJob(activeJob.id);
                      await load();
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-normal text-on-normal text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve as Drafts
                  </button>
                </>
              )}
              {activeJob.status === 'applied' && canApprove && (
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/admin/imports/${activeJob.id}/rollback`, { method: 'POST' });
                    setMsg('Import rolled back (soft-deleted imported drafts).');
                    await inspectJob(activeJob.id);
                    await load();
                  }}
                  className="px-3 py-1.5 rounded bg-pathology text-on-pathology text-xs font-semibold"
                >
                  Rollback Import
                </button>
              )}
            </div>
          </div>

          {activeJob.source_metadata?.notes?.map((n, i) => (
            <div key={i} className="p-2 rounded bg-caution/15 border border-caution-bright text-[11px] text-caution-bright flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{n}</span>
            </div>
          ))}

          <div className="overflow-x-auto max-h-64 overflow-y-auto border border-app-border/60 rounded">
            <table className="w-full text-left text-xs min-w-[700px]">
              <thead className="bg-app-surface-lowest sticky top-0 text-[11px] text-app-secondary-text">
                <tr>
                  <th className="py-2 px-3">Name</th>
                  <th className="py-2 px-3">Codes</th>
                  <th className="py-2 px-3">Category</th>
                  <th className="py-2 px-3">Status / Issues</th>
                  <th className="py-2 px-3">Location</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-app-border/40">
                {(activeJob.preview_records || []).slice(0, 50).map((rec, i) => (
                  <tr key={i}>
                    <td className="py-1.5 px-3 font-medium text-app-text">{rec.official_name || '(Empty)'}</td>
                    <td className="py-1.5 px-3 font-mono text-[11px] text-app-text-muted">{[rec.icd10_code, rec.mondo_id].filter(Boolean).join(' · ') || '—'}</td>
                    <td className="py-1.5 px-3 text-app-text-muted">{rec.category_id}</td>
                    <td className="py-1.5 px-3 text-[11px]">
                      {rec.validation_error ? (
                        <span className="text-pathology-bright">{rec.validation_error}</span>
                      ) : rec.conflicts.length > 0 ? (
                        <span className="text-caution-bright">Conflict: {rec.conflicts[0]}</span>
                      ) : rec.duplicate_reason ? (
                        <span className="text-caution-bright">Duplicate: {rec.duplicate_reason}</span>
                      ) : (
                        <span className="text-normal-bright">Ready ({rec.missing_fields.length} missing fields)</span>
                      )}
                    </td>
                    <td className="py-1.5 px-3 font-mono text-[10px] text-app-text-muted">{rec.source_location || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Import History */}
      <div className="rounded-md bg-app-surface-lowest border border-app-border overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[680px]">
          <thead className="bg-app-surface-low border-b border-app-border text-[11px] text-app-secondary-text">
            <tr>
              <th className="py-2.5 px-3">File</th>
              <th className="py-2.5 px-3">Format</th>
              <th className="py-2.5 px-3">Counts</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Inspect</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-app-border/40">
            {jobs.map((j) => (
              <tr key={j.id}>
                <td className="py-2 px-3 font-medium text-app-text">{j.filename}</td>
                <td className="py-2 px-3 font-mono uppercase text-[11px]">{j.file_format}</td>
                <td className="py-2 px-3 font-mono text-[11px] text-app-text-muted tabular-nums">
                  {j.imported_count}/{j.total_records} imported · {j.duplicate_records} dup
                </td>
                <td className="py-2 px-3 font-semibold text-app-secondary-text">{j.status}</td>
                <td className="py-2 px-3 text-right">
                  <button type="button" onClick={() => inspectJob(j.id)} className="text-cyan-accent hover:underline text-xs font-semibold">
                    Open
                  </button>
                </td>
              </tr>
            ))}
            {jobs.length === 0 && (
              <tr>
                <td colSpan={5} className="py-6 text-center text-app-text-muted">No datasets imported yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Open Source Adapter Registry */}
      <div className="space-y-2">
        <h2 className="font-headline text-sm font-semibold text-app-text">
          Open Scientific Source Adapters & Licensing
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {adapters.map((a) => (
            <div key={a.id} className="rounded-md bg-app-surface-low border border-app-border p-3 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-app-text">{a.name}</span>
                <span className="font-mono text-[10px] text-cyan-accent">{a.formats.join(', ')}</span>
              </div>
              <div className="text-[11px] text-app-text-muted">{a.completenessNote}</div>
              <div className="text-[10px] text-app-secondary-text">
                License: {a.license} · Commercial: {a.commercialUse}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- 4.8 USERS & PERMISSIONS ---------------- */
export function AdminUsersSection({ user }: { user: AdminUserSession }) {
  const [users, setUsers] = useState<Array<{ id: string; email: string; full_name: string; role: string; is_active: boolean }>>([]);
  const [matrix, setMatrix] = useState<Record<string, string[]>>({});
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('scientific_editor');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const canManage = user.permissions.includes('users:manage');

  const load = async () => {
    const res = await apiFetch<{ items: typeof users; roleMatrix: typeof matrix }>('/api/admin/users');
    setUsers(res.items);
    setMatrix(res.roleMatrix);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const createUser = async (e: FormEvent) => {
    e.preventDefault();
    setMsg('');
    try {
      await apiFetch('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({ email, full_name: fullName, role, password }),
      });
      setEmail(''); setFullName(''); setPassword('');
      setMsg('User created.');
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to create user');
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="font-headline text-xl font-bold text-app-text">Users & Role-Based Permissions</h1>
      {msg && <div className="px-3 py-2 rounded bg-app-surface-high border border-app-border-active text-xs text-cyan-accent">{msg}</div>}

      {canManage && (
        <form onSubmit={createUser} className="rounded-md bg-app-surface-low border border-app-border p-3.5 grid grid-cols-1 md:grid-cols-5 gap-2 text-xs">
          <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full name" className="px-2.5 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text" />
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@domain" className="px-2.5 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text" />
          <select value={role} onChange={(e) => setRole(e.target.value)} className="px-2 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text">
            {Object.keys(matrix).map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <input required minLength={8} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (8+ chars)" className="px-2.5 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text" />
          <button type="submit" className="px-3 py-1.5 rounded bg-electric-blue text-[#060E1F] font-semibold">Create User</button>
        </form>
      )}

      <div className="rounded-md bg-app-surface-lowest border border-app-border overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-app-surface-low border-b border-app-border text-[11px] text-app-secondary-text">
            <tr>
              <th className="py-2.5 px-3">User</th>
              <th className="py-2.5 px-3">Email</th>
              <th className="py-2.5 px-3">Role</th>
              <th className="py-2.5 px-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-app-border/40">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="py-2 px-3 font-medium text-app-text">{u.full_name}</td>
                <td className="py-2 px-3 text-app-text-muted">{u.email}</td>
                <td className="py-2 px-3 font-mono text-[11px] text-cyan-accent">{u.role}</td>
                <td className="py-2 px-3">{u.is_active ? 'Active' : 'Disabled'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {Object.entries(matrix).map(([r, perms]) => (
          <div key={r} className="rounded-md bg-app-surface-low border border-app-border p-3 text-xs space-y-1">
            <div className="font-mono font-semibold text-app-text">{r}</div>
            <div className="text-[11px] text-app-text-muted leading-relaxed">{perms.join(', ')}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- 4.9 AUDIT LOGS ---------------- */
export function AdminAuditSection() {
  const [logs, setLogs] = useState<Array<{ id: string; actor_email: string; actor_role: string; action: string; entity_type: string; changed_fields: string[]; summary: string; created_at: string }>>([]);

  useEffect(() => {
    apiFetch<{ items: typeof logs }>('/api/admin/audit?limit=100')
      .then((r) => setLogs(r.items))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-headline text-xl font-bold text-app-text">Append-Only Audit Logs</h1>
        <p className="text-xs text-app-text-muted">
          Protected at the SQLite database layer by triggers preventing modification or deletion.
        </p>
      </div>
      <div className="rounded-md bg-app-surface-lowest border border-app-border overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[760px]">
          <thead className="bg-app-surface-low border-b border-app-border text-[11px] text-app-secondary-text">
            <tr>
              <th className="py-2.5 px-3">Timestamp</th>
              <th className="py-2.5 px-3">Actor</th>
              <th className="py-2.5 px-3">Action</th>
              <th className="py-2.5 px-3">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-app-border/40">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="py-2 px-3 font-mono text-[11px] text-app-text-muted whitespace-nowrap tabular-nums">
                  {new Date(l.created_at).toLocaleString()}
                </td>
                <td className="py-2 px-3">
                  <div className="text-app-text">{l.actor_email}</div>
                  <div className="font-mono text-[10px] text-app-text-muted">{l.actor_role}</div>
                </td>
                <td className="py-2 px-3 font-mono text-[11px] text-cyan-accent">{l.action}</td>
                <td className="py-2 px-3 text-app-text-muted">
                  <div>{l.summary}</div>
                  {l.changed_fields.length > 0 && (
                    <div className="font-mono text-[10px] opacity-75">Fields: {l.changed_fields.join(', ')}</div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
