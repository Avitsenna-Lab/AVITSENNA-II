import { useCallback, useEffect, useState } from 'react';
import { Trash2, Upload, Plus, GitMerge, CheckCircle2, AlertCircle, Image as ImageIcon } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useI18n } from '../../i18n';
import type { AdminUserSession } from './AdminAuthGate';

/* ---------------- 1. 2D ANATOMY ASSETS & PROVENANCE ---------------- */
export function AdminAnatomySection({ user }: { user: AdminUserSession }) {
  const { t, statusLabel } = useI18n();
  const canWrite = user.permissions.includes('anatomy:write');
  const [assets, setAssets] = useState<
    Array<{
      id: string;
      title: string;
      title_uz: string | null;
      asset_kind: string;
      change_role: string;
      entity_id: string | null;
      disease_id: string | null;
      image_url: string;
      source_name: string;
      author_org: string;
      license: string;
      scientific_note_uz: string | null;
    }>
  >([]);
  const [title, setTitle] = useState('');
  const [titleUz, setTitleUz] = useState('');
  const [assetKind, setAssetKind] = useState('organ');
  const [changeRole, setChangeRole] = useState('reference');
  const [entityId, setEntityId] = useState('');
  const [diseaseId, setDiseaseId] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [authorOrg, setAuthorOrg] = useState('');
  const [license, setLicense] = useState('CC BY 4.0');
  const [noteUz, setNoteUz] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(() => {
    apiFetch<{ items: typeof assets }>('/api/anatomy/assets')
      .then((d) => setAssets(d.items))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const fd = new FormData();
    fd.append('title', title);
    fd.append('title_uz', titleUz);
    fd.append('asset_kind', assetKind);
    fd.append('change_role', changeRole);
    fd.append('entity_id', entityId);
    fd.append('disease_id', diseaseId);
    fd.append('source_name', sourceName);
    fd.append('author_org', authorOrg);
    fd.append('license', license);
    fd.append('scientific_note_uz', noteUz);
    if (file) fd.append('image', file);
    else fd.append('image_url', imageUrl);

    try {
      await apiFetch('/api/admin/anatomy/assets', { method: 'POST', body: fd });
      setMsg({ ok: true, text: t('admin.anat.savedMsg') });
      setTitle('');
      setTitleUz('');
      setSourceName('');
      setAuthorOrg('');
      setNoteUz('');
      setImageUrl('');
      setFile(null);
      load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : t('common.errorGeneric') });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/admin/anatomy/assets/${encodeURIComponent(id)}`, { method: 'DELETE' });
      load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : t('common.errorGeneric') });
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-headline text-xl font-bold text-app-text">{t('admin.anat.title')}</h1>
        <p className="text-xs text-app-text-muted">{t('admin.anat.subtitle')}</p>
      </div>

      {msg && (
        <div
          className={`rounded px-3 py-2 text-xs flex items-center gap-2 border ${
            msg.ok
              ? 'bg-normal/10 border-normal-bright/40 text-normal-bright'
              : 'bg-pathology/15 border-pathology-bright/40 text-pathology-bright'
          }`}
        >
          {msg.ok ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{msg.text}</span>
        </div>
      )}

      {canWrite && (
        <form
          onSubmit={handleSubmit}
          className="rounded-md bg-app-surface-low border border-app-border p-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs"
        >
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('admin.anat.titleEnPh')} className="px-3 py-2 rounded bg-app-surface-lowest border border-app-border text-app-text" />
          <input value={titleUz} onChange={(e) => setTitleUz(e.target.value)} placeholder={t('admin.anat.titleUzPh')} className="px-3 py-2 rounded bg-app-surface-lowest border border-app-border text-app-text" />
          <select value={assetKind} onChange={(e) => setAssetKind(e.target.value)} className="px-3 py-2 rounded bg-app-surface-lowest border border-app-border text-app-text">
            {['full_body', 'system', 'organ', 'tissue', 'cell', 'pathology'].map((k) => (
              <option key={k} value={k}>{statusLabel('asset', k)}</option>
            ))}
          </select>
          <select value={changeRole} onChange={(e) => setChangeRole(e.target.value)} className="px-3 py-2 rounded bg-app-surface-lowest border border-app-border text-app-text">
            {['reference', 'primary', 'secondary'].map((r) => (
              <option key={r} value={r}>{statusLabel('asset.role', r)}</option>
            ))}
          </select>
          <input value={entityId} onChange={(e) => setEntityId(e.target.value)} placeholder={t('admin.anat.entityIdPh')} className="px-3 py-2 rounded bg-app-surface-lowest border border-app-border text-app-text" />
          <input value={diseaseId} onChange={(e) => setDiseaseId(e.target.value)} placeholder={t('admin.anat.diseaseIdPh')} className="px-3 py-2 rounded bg-app-surface-lowest border border-app-border text-app-text" />
          <input required value={sourceName} onChange={(e) => setSourceName(e.target.value)} placeholder={t('admin.anat.sourcePh')} className="px-3 py-2 rounded bg-app-surface-lowest border border-app-border text-app-text" />
          <input required value={authorOrg} onChange={(e) => setAuthorOrg(e.target.value)} placeholder={t('admin.anat.authorPh')} className="px-3 py-2 rounded bg-app-surface-lowest border border-app-border text-app-text" />
          <input required value={license} onChange={(e) => setLicense(e.target.value)} placeholder={t('admin.anat.licensePh')} className="px-3 py-2 rounded bg-app-surface-lowest border border-app-border text-app-text" />
          <input value={noteUz} onChange={(e) => setNoteUz(e.target.value)} placeholder={t('admin.anat.notePh')} className="md:col-span-2 px-3 py-2 rounded bg-app-surface-lowest border border-app-border text-app-text" />
          <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder={t('admin.anat.urlPh')} className="px-3 py-2 rounded bg-app-surface-lowest border border-app-border text-app-text" />
          <label className="md:col-span-2 flex items-center gap-2 px-3 py-2 rounded bg-app-surface border border-dashed border-app-border cursor-pointer">
            <ImageIcon className="w-4 h-4 text-cyan-accent shrink-0" />
            <span className="truncate">{file ? file.name : t('admin.anat.chooseFile')}</span>
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files?.[0] || null)} className="sr-only" />
          </label>
          <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-electric-blue text-[#060E1F] font-semibold">
            <Upload className="w-4 h-4" />
            <span>{t('admin.anat.saveBtn')}</span>
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {assets.map((a) => (
          <div key={a.id} className="rounded-md bg-app-surface-low border border-app-border p-3 space-y-2 text-xs">
            <img src={a.image_url} alt={a.title_uz || a.title} className="w-full h-36 object-cover rounded border border-app-border" />
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-app-text truncate">{a.title_uz || a.title}</div>
                <div className="font-mono text-[10px] text-cyan-accent">
                  {statusLabel('asset', a.asset_kind)} · {statusLabel('asset.role', a.change_role)}
                </div>
              </div>
              {canWrite && (
                <button type="button" onClick={() => handleDelete(a.id)} className="text-pathology-bright p-1" aria-label={t('common.delete')}>
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="text-[11px] text-app-text-muted leading-snug">
              <div>{t('admin.anat.sourceLine', { source: a.source_name, org: a.author_org })}</div>
              <div>{t('admin.anat.licenseLine', { license: a.license })}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- 2. CLINICAL DATA MANAGEMENT & BATCH IMPORT ---------------- */
export function AdminClinicalSection({ user }: { user: AdminUserSession }) {
  const { t, statusLabel } = useI18n();
  const canWrite = user.permissions.includes('clinical:write');
  const [datasets, setDatasets] = useState<
    Array<{
      id: string;
      name: string;
      data_origin_type: string;
      source_name: string;
      license: string;
      imported_record_count: number;
      imported_observation_count: number;
    }>
  >([]);
  const [patients, setPatients] = useState<
    Array<{
      id: string;
      anonymized_patient_code: string;
      dataset_name: string;
      data_origin_type: string;
      birth_year: number | null;
      biological_sex: string | null;
      observation_count: number;
    }>
  >([]);
  const [patientTotal, setPatientTotal] = useState(0);
  const [selectedDsId, setSelectedDsId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [newDs, setNewDs] = useState({
    name: '',
    data_origin_type: 'synthetic',
    source_name: '',
    license: '',
    deidentification_status: 'synthetic_generated',
  });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(() => {
    apiFetch<{ items: typeof datasets }>('/api/clinical/datasets')
      .then((d) => {
        setDatasets(d.items);
        if (d.items[0] && !selectedDsId) setSelectedDsId(d.items[0].id);
      })
      .catch(() => {});
    if (canWrite) {
      apiFetch<{ items: typeof patients; total: number }>('/api/admin/clinical/patients?limit=25')
        .then((d) => {
          setPatients(d.items);
          setPatientTotal(d.total);
        })
        .catch(() => {});
    }
  }, [canWrite, selectedDsId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await apiFetch('/api/admin/clinical/datasets', {
        method: 'POST',
        body: JSON.stringify(newDs),
      });
      setNewDs({ name: '', data_origin_type: 'synthetic', source_name: '', license: '', deidentification_status: 'synthetic_generated' });
      setMsg({ ok: true, text: t('admin.clin.registeredMsg') });
      load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : t('common.errorGeneric') });
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDsId || !file) return;
    setMsg(null);
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiFetch<{
        imported_or_updated_patients: number;
        imported_observations: number;
        data_origin_type: string;
      }>(`/api/admin/clinical/datasets/${encodeURIComponent(selectedDsId)}/import-patients`, {
        method: 'POST',
        body: fd,
      });
      setMsg({
        ok: true,
        text: t('admin.clin.importedMsg', {
          patients: res.imported_or_updated_patients,
          obs: res.imported_observations,
          origin: statusLabel('origin', res.data_origin_type),
        }),
      });
      setFile(null);
      load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : t('common.errorGeneric') });
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-headline text-xl font-bold text-app-text">{t('admin.clin.title')}</h1>
        <p className="text-xs text-app-text-muted">{t('admin.clin.subtitle')}</p>
      </div>

      {msg && (
        <div
          className={`rounded px-3 py-2 text-xs border ${
            msg.ok
              ? 'bg-normal/10 border-normal-bright/40 text-normal-bright'
              : 'bg-pathology/15 border-pathology-bright/40 text-pathology-bright'
          }`}
        >
          {msg.text}
        </div>
      )}

      {canWrite && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={handleRegister} className="rounded-md bg-app-surface-low border border-app-border p-4 space-y-2.5 text-xs">
            <h2 className="font-semibold text-app-text">{t('admin.clin.registerTitle')}</h2>
            <input required value={newDs.name} onChange={(e) => setNewDs({ ...newDs, name: e.target.value })} placeholder={t('admin.clin.namePh')} className="w-full px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text" />
            <div className="grid grid-cols-2 gap-2">
              <select value={newDs.data_origin_type} onChange={(e) => setNewDs({ ...newDs, data_origin_type: e.target.value })} className="px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text">
                {['synthetic', 'real_deidentified', 'clinical_trial', 'biomarker_lab'].map((o) => (
                  <option key={o} value={o}>{statusLabel('origin', o)}</option>
                ))}
              </select>
              <input required value={newDs.source_name} onChange={(e) => setNewDs({ ...newDs, source_name: e.target.value })} placeholder={t('admin.clin.sourcePh')} className="px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input required value={newDs.license} onChange={(e) => setNewDs({ ...newDs, license: e.target.value })} placeholder={t('admin.clin.licensePh')} className="px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text" />
              <input required value={newDs.deidentification_status} onChange={(e) => setNewDs({ ...newDs, deidentification_status: e.target.value })} placeholder={t('admin.clin.deidPh')} className="px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text" />
            </div>
            <button type="submit" className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-app-surface border border-app-border-active text-cyan-accent font-semibold">
              <Plus className="w-3.5 h-3.5" />
              <span>{t('admin.clin.registerBtn')}</span>
            </button>
          </form>

          <form onSubmit={handleImport} className="rounded-md bg-app-surface-low border border-app-border p-4 space-y-2.5 text-xs">
            <h2 className="font-semibold text-app-text">{t('admin.clin.importTitle')}</h2>
            <select value={selectedDsId} onChange={(e) => setSelectedDsId(e.target.value)} className="w-full px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text">
              {datasets.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} [{statusLabel('origin', d.data_origin_type)}] ({d.imported_record_count})
                </option>
              ))}
            </select>
            <input type="file" accept=".csv,.json,.jsonl,.ndjson" onChange={(e) => setFile(e.target.files?.[0] || null)} className="w-full text-xs" />
            <p className="text-[11px] text-app-text-muted">{t('admin.clin.columnsHint')}</p>
            <button type="submit" disabled={!file} className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded bg-electric-blue text-[#060E1F] font-semibold disabled:opacity-40">
              <Upload className="w-3.5 h-3.5" />
              <span>{t('admin.clin.importBtn')}</span>
            </button>
          </form>
        </div>
      )}

      <div className="rounded-md bg-app-surface-low border border-app-border overflow-hidden">
        <div className="px-4 py-2.5 border-b border-app-border flex items-center justify-between text-xs">
          <span className="font-semibold text-app-text">{t('admin.clin.recentTitle')}</span>
          <span className="font-mono text-app-text-muted">
            {t('common.total')}: {patientTotal.toLocaleString()}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-app-surface text-app-text-muted border-b border-app-border">
              <tr>
                <th className="py-2 px-3">{t('admin.clin.colCode')}</th>
                <th className="py-2 px-3">{t('admin.clin.colDataset')}</th>
                <th className="py-2 px-3">{t('admin.clin.colOrigin')}</th>
                <th className="py-2 px-3">{t('admin.clin.colDemog')}</th>
                <th className="py-2 px-3 text-right">{t('admin.clin.colObs')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-app-border/50">
              {patients.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-4 px-3 text-center text-app-text-muted">
                    {t('admin.clin.noPatients')}
                  </td>
                </tr>
              ) : (
                patients.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 px-3 font-mono text-app-text">{p.anonymized_patient_code}</td>
                    <td className="py-2 px-3 text-app-text-muted">{p.dataset_name}</td>
                    <td className="py-2 px-3 font-mono text-cyan-accent">{statusLabel('origin', p.data_origin_type)}</td>
                    <td className="py-2 px-3 text-app-text-muted">{p.birth_year || '—'} / {p.biological_sex || '—'}</td>
                    <td className="py-2 px-3 text-right font-mono">{p.observation_count}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 3. SUPPORT & TIRIKCHILIK.UZ TRANSPARENCY ---------------- */
export function AdminSupportSection({ user }: { user: AdminUserSession }) {
  const { t } = useI18n();
  const canManage = user.permissions.includes('settings:manage');
  const [donationUrl, setDonationUrl] = useState('');
  const [donationVerified, setDonationVerified] = useState(false);
  const [donationNoteUz, setDonationNoteUz] = useState('');
  const [entry, setEntry] = useState({
    entry_type: 'income',
    amount: '',
    currency: 'UZS',
    category: 'Tirikchilik.uz',
    description_uz: '',
  });
  const [ledger, setLedger] = useState<
    Array<{ id: string; entry_type: string; amount: number; currency: string; category: string; description_uz: string; recorded_date: string }>
  >([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(() => {
    apiFetch<{
      donation: { url: string | null; verified: boolean; note_uz: string };
      ledger: typeof ledger;
    }>('/api/support/info')
      .then((d) => {
        setDonationUrl(d.donation.url || '');
        setDonationVerified(Boolean(d.donation.verified));
        setDonationNoteUz(d.donation.note_uz || '');
        setLedger(d.ledger || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await apiFetch('/api/admin/support/settings', {
        method: 'PUT',
        body: JSON.stringify({
          donation_url: donationUrl,
          donation_verified: donationVerified,
          donation_note_uz: donationNoteUz,
        }),
      });
      setMsg({ ok: true, text: t('admin.sup.savedMsg') });
      load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : t('common.errorGeneric') });
    }
  };

  const addLedgerEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await apiFetch('/api/admin/support/ledger', {
        method: 'POST',
        body: JSON.stringify({
          ...entry,
          amount: Number(entry.amount),
        }),
      });
      setEntry({ entry_type: 'income', amount: '', currency: 'UZS', category: 'Tirikchilik.uz', description_uz: '' });
      setMsg({ ok: true, text: t('admin.sup.addedMsg') });
      load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : t('common.errorGeneric') });
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-headline text-xl font-bold text-app-text">{t('admin.sup.title')}</h1>
        <p className="text-xs text-app-text-muted">{t('admin.sup.subtitle')}</p>
      </div>

      {msg && (
        <div
          className={`rounded px-3 py-2 text-xs border ${
            msg.ok
              ? 'bg-normal/10 border-normal-bright/40 text-normal-bright'
              : 'bg-pathology/15 border-pathology-bright/40 text-pathology-bright'
          }`}
        >
          {msg.text}
        </div>
      )}

      {canManage && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={saveSettings} className="rounded-md bg-app-surface-low border border-app-border p-4 space-y-2.5 text-xs">
            <h2 className="font-semibold text-app-text">{t('admin.sup.linkTitle')}</h2>
            <input value={donationUrl} onChange={(e) => setDonationUrl(e.target.value)} placeholder="https://tirikchilik.uz/..." className="w-full px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text" />
            <label className="flex items-center gap-2 text-app-text">
              <input type="checkbox" checked={donationVerified} onChange={(e) => setDonationVerified(e.target.checked)} />
              <span>{t('admin.sup.verifiedLabel')}</span>
            </label>
            <textarea rows={2} value={donationNoteUz} onChange={(e) => setDonationNoteUz(e.target.value)} placeholder={t('admin.sup.notePh')} className="w-full px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text" />
            <button type="submit" className="px-4 py-1.5 rounded bg-electric-blue text-[#060E1F] font-semibold">
              {t('admin.sup.saveBtn')}
            </button>
          </form>

          <form onSubmit={addLedgerEntry} className="rounded-md bg-app-surface-low border border-app-border p-4 space-y-2.5 text-xs">
            <h2 className="font-semibold text-app-text">{t('admin.sup.ledgerTitle')}</h2>
            <div className="grid grid-cols-3 gap-2">
              <select value={entry.entry_type} onChange={(e) => setEntry({ ...entry, entry_type: e.target.value })} className="px-2 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text">
                <option value="income">{t('admin.sup.income')}</option>
                <option value="expense">{t('admin.sup.expense')}</option>
              </select>
              <input required type="number" min="1" value={entry.amount} onChange={(e) => setEntry({ ...entry, amount: e.target.value })} placeholder={t('admin.sup.amountPh')} className="px-2 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text" />
              <input value={entry.currency} onChange={(e) => setEntry({ ...entry, currency: e.target.value })} placeholder="UZS" className="px-2 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text" />
            </div>
            <input required value={entry.category} onChange={(e) => setEntry({ ...entry, category: e.target.value })} placeholder={t('admin.sup.categoryPh')} className="w-full px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text" />
            <input required value={entry.description_uz} onChange={(e) => setEntry({ ...entry, description_uz: e.target.value })} placeholder={t('admin.sup.descPh')} className="w-full px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text" />
            <button type="submit" className="px-4 py-1.5 rounded bg-app-surface border border-app-border-active text-cyan-accent font-semibold">
              {t('admin.sup.addBtn')}
            </button>
          </form>
        </div>
      )}

      <div className="rounded-md bg-app-surface-low border border-app-border p-3 text-xs">
        <div className="font-semibold text-app-text mb-2">
          {t('admin.sup.recentTitle', { count: ledger.length })}
        </div>
        {ledger.length === 0 ? (
          <p className="text-app-text-muted">{t('admin.sup.noEntries')}</p>
        ) : (
          <ul className="divide-y divide-app-border/50">
            {ledger.slice(0, 10).map((l) => (
              <li key={l.id} className="py-1.5 flex items-center justify-between gap-2">
                <span>
                  <span className="font-mono text-app-text-muted mr-2">{l.recorded_date}</span>
                  <span className="text-app-text">{l.description_uz}</span>
                </span>
                <span className={`font-mono font-semibold ${l.entry_type === 'income' ? 'text-normal-bright' : 'text-pathology-bright'}`}>
                  {l.entry_type === 'income' ? '+' : '-'}{Number(l.amount).toLocaleString()} {l.currency}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ---------------- 4. DUPLICATE DISEASE MERGE BAR ---------------- */
export function AdminDiseaseMergeBar({
  diseases,
  onMerged,
}: {
  diseases: Array<{ id: string; official_name: string }>;
  onMerged: () => void;
}) {
  const { t } = useI18n();
  const [primaryId, setPrimaryId] = useState('');
  const [secondaryId, setSecondaryId] = useState('');
  const [msg, setMsg] = useState('');

  const handleMerge = async () => {
    if (!primaryId || !secondaryId || primaryId === secondaryId) {
      setMsg(t('admin.merge.selectTwo'));
      return;
    }
    try {
      const res = await apiFetch<{ merged_fields: string[] }>('/api/admin/diseases/merge', {
        method: 'POST',
        body: JSON.stringify({ primary_id: primaryId, secondary_id: secondaryId }),
      });
      setMsg(t('admin.merge.done', { count: res.merged_fields.length }));
      setSecondaryId('');
      onMerged();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : t('admin.merge.failed'));
    }
  };

  if (diseases.length < 2) return null;

  return (
    <div className="rounded-md bg-app-surface-low border border-app-border p-3 flex flex-wrap items-center gap-2 text-xs">
      <div className="inline-flex items-center gap-1.5 font-semibold text-cyan-accent mr-1">
        <GitMerge className="w-3.5 h-3.5" />
        <span>{t('admin.merge.title')}</span>
      </div>
      <select value={primaryId} onChange={(e) => setPrimaryId(e.target.value)} className="px-2 py-1 rounded bg-app-surface-lowest border border-app-border text-app-text">
        <option value="">{t('admin.merge.keep')}</option>
        {diseases.map((d) => (
          <option key={d.id} value={d.id}>{d.official_name} ({d.id})</option>
        ))}
      </select>
      <span className="text-app-text-muted">←</span>
      <select value={secondaryId} onChange={(e) => setSecondaryId(e.target.value)} className="px-2 py-1 rounded bg-app-surface-lowest border border-app-border text-app-text">
        <option value="">{t('admin.merge.archive')}</option>
        {diseases.map((d) => (
          <option key={d.id} value={d.id}>{d.official_name} ({d.id})</option>
        ))}
      </select>
      <button type="button" onClick={handleMerge} className="px-3 py-1 rounded bg-electric-blue text-[#060E1F] font-semibold">
        {t('admin.merge.btn')}
      </button>
      {msg && <span className="text-app-text-muted ml-1">{msg}</span>}
    </div>
  );
}

/* ---------------- 5. MONDO & ONTOLOGIES + 11 OPEN ADAPTERS ---------------- */
export function AdminOntologiesSection({ user }: { user: AdminUserSession }) {
  const { t } = useI18n();
  const canImport = user.permissions.includes('imports:manage');
  const canSearch = user.permissions.includes('sources:write');
  const [versions, setVersions] = useState<
    Array<{
      id: string;
      source_id: string;
      version: string;
      filename: string;
      file_sha256: string;
      terms_count: number;
      obsolete_count: number;
      edges_count: number;
      imported_at: string;
    }>
  >([]);
  const [totals, setTotals] = useState({ terms: 0, obsolete: 0, edges: 0 });
  const [ontologySource, setOntologySource] = useState('MONDO');
  const [versionInput, setVersionInput] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [termQ, setTermQ] = useState('');
  const [terms, setTerms] = useState<
    Array<{
      id: string;
      label: string;
      ontology_source: string;
      is_obsolete: boolean;
      replaced_by_id: string | null;
      synonyms_json: string[];
      xrefs_json: string[];
      parents: Array<{ predicate: string; object_id: string }>;
    }>
  >([]);

  const [adapters, setAdapters] = useState<
    Array<{ id: string; name: string; license: string; status?: string }>
  >([]);
  const [adapterId, setAdapterId] = useState('europe_pmc');
  const [adapterQ, setAdapterQ] = useState('diabetes');
  const [adapterResult, setAdapterResult] = useState<Record<string, unknown> | null>(null);
  const [adapterBusy, setAdapterBusy] = useState(false);

  const loadVersions = useCallback(() => {
    apiFetch<{ items: typeof versions; totals: typeof totals }>('/api/ontologies/versions')
      .then((d) => {
        setVersions(d.items);
        setTotals(d.totals);
      })
      .catch(() => {});
  }, []);

  const loadTerms = useCallback((q = '') => {
    apiFetch<{ items: typeof terms }>(`/api/ontologies/terms?limit=25&q=${encodeURIComponent(q)}`)
      .then((d) => setTerms(d.items))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadVersions();
    loadTerms('');
    apiFetch<{ items: typeof adapters }>('/api/adapters/registry')
      .then((d) => setAdapters(d.items))
      .catch(() => {});
  }, [loadVersions, loadTerms]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setMsg({ ok: false, text: t('admin.ont.selectFileErr') });
      return;
    }
    setUploading(true);
    setMsg(null);
    const fd = new FormData();
    fd.append('file', file);
    fd.append('ontology_source', ontologySource);
    if (versionInput.trim()) fd.append('version', versionInput.trim());
    try {
      const res = await apiFetch<{
        version: {
          version: string;
          terms_count: number;
          obsolete_count: number;
          edges_count: number;
        };
        duplicateDiseaseMatches: number;
      }>('/api/admin/ontologies/mondo/import', { method: 'POST', body: fd });
      setMsg({
        ok: true,
        text: t('admin.ont.importedMsg', {
          version: res.version.version,
          terms: res.version.terms_count,
          obsolete: res.version.obsolete_count,
          edges: res.version.edges_count,
          matches: res.duplicateDiseaseMatches,
        }),
      });
      setFile(null);
      loadVersions();
      loadTerms(termQ);
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : t('common.errorGeneric') });
    } finally {
      setUploading(false);
    }
  };

  const runAdapterSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdapterBusy(true);
    setAdapterResult(null);
    try {
      const res = await apiFetch<Record<string, unknown>>(
        `/api/admin/adapters/search?adapter=${encodeURIComponent(adapterId)}&q=${encodeURIComponent(adapterQ)}&limit=5`
      );
      setAdapterResult(res);
    } catch (err) {
      setAdapterResult({ error: err instanceof Error ? err.message : t('common.errorGeneric') });
    } finally {
      setAdapterBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-headline text-xl font-bold text-app-text">{t('admin.ont.title')}</h1>
        <p className="text-xs text-app-text-muted">{t('admin.ont.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="rounded bg-app-surface-low border border-app-border p-3">
          <div className="text-app-text-muted">{t('admin.ont.terms')}</div>
          <div className="font-mono text-lg font-bold text-app-text tabular-nums">{totals.terms}</div>
        </div>
        <div className="rounded bg-app-surface-low border border-app-border p-3">
          <div className="text-app-text-muted">{t('admin.ont.obsolete')}</div>
          <div className="font-mono text-lg font-bold text-caution-bright tabular-nums">{totals.obsolete}</div>
        </div>
        <div className="rounded bg-app-surface-low border border-app-border p-3">
          <div className="text-app-text-muted">{t('admin.ont.edges')}</div>
          <div className="font-mono text-lg font-bold text-cyan-accent tabular-nums">{totals.edges}</div>
        </div>
      </div>

      {msg && (
        <div
          className={`rounded px-3 py-2 text-xs flex items-center gap-2 border ${
            msg.ok
              ? 'bg-normal/10 border-normal-bright/40 text-normal-bright'
              : 'bg-pathology/15 border-pathology-bright/40 text-pathology-bright'
          }`}
        >
          {msg.ok ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{msg.text}</span>
        </div>
      )}

      {canImport && (
        <form
          onSubmit={handleUpload}
          className="rounded-md bg-app-surface-low border border-app-border p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end text-xs"
        >
          <div>
            <label className="block text-app-text-muted mb-1">{t('admin.ont.source')}</label>
            <select
              value={ontologySource}
              onChange={(e) => setOntologySource(e.target.value)}
              className="w-full px-3 py-2 rounded bg-app-surface-lowest border border-app-border text-app-text"
            >
              <option value="MONDO">MONDO</option>
              <option value="DOID">Disease Ontology (DOID)</option>
              <option value="HPO">Human Phenotype Ontology (HPO)</option>
            </select>
          </div>
          <div>
            <label className="block text-app-text-muted mb-1">{t('admin.ont.version')}</label>
            <input
              value={versionInput}
              onChange={(e) => setVersionInput(e.target.value)}
              placeholder="2026-12-01"
              className="w-full px-3 py-2 rounded bg-app-surface-lowest border border-app-border text-app-text"
            />
          </div>
          <div>
            <label className="block text-app-text-muted mb-1">{t('admin.ont.fileLabel')}</label>
            <input
              type="file"
              accept=".json,.tsv,.obo"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full text-[11px]"
            />
          </div>
          <button
            type="submit"
            disabled={uploading}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-electric-blue text-[#060E1F] font-semibold disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? t('admin.ont.importing') : t('admin.ont.importBtn')}</span>
          </button>
        </form>
      )}

      {/* VERSION HISTORY TABLE */}
      <div className="rounded-md bg-app-surface-low border border-app-border overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-app-surface text-app-text-muted border-b border-app-border">
            <tr>
              <th className="px-3 py-2">{t('admin.ont.colSource')}</th>
              <th className="px-3 py-2">{t('admin.ont.colVersion')}</th>
              <th className="px-3 py-2">{t('admin.ont.colFile')}</th>
              <th className="px-3 py-2">{t('admin.ont.colTerms')}</th>
              <th className="px-3 py-2">{t('admin.ont.colObsolete')}</th>
              <th className="px-3 py-2">{t('admin.ont.colEdges')}</th>
              <th className="px-3 py-2">SHA-256</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-app-border/50">
            {versions.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-4 text-app-text-muted">
                  {t('admin.ont.noVersions')}
                </td>
              </tr>
            ) : (
              versions.map((v) => (
                <tr key={v.id}>
                  <td className="px-3 py-2 font-mono text-cyan-accent">{v.source_id}</td>
                  <td className="px-3 py-2 font-mono">{v.version}</td>
                  <td className="px-3 py-2">{v.filename}</td>
                  <td className="px-3 py-2 font-mono tabular-nums">{v.terms_count}</td>
                  <td className="px-3 py-2 font-mono tabular-nums text-caution-bright">{v.obsolete_count}</td>
                  <td className="px-3 py-2 font-mono tabular-nums">{v.edges_count}</td>
                  <td className="px-3 py-2 font-mono text-[10px] text-app-text-muted">
                    {v.file_sha256.slice(0, 12)}…
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* TERM BROWSER */}
      <div className="rounded-md bg-app-surface-low border border-app-border p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-headline text-sm font-semibold text-app-text">
            {t('admin.ont.browserTitle')}
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadTerms(termQ);
            }}
            className="flex gap-2"
          >
            <input
              value={termQ}
              onChange={(e) => setTermQ(e.target.value)}
              placeholder={t('admin.ont.searchPh')}
              className="px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-app-text w-60"
            />
            <button type="submit" className="px-3 py-1.5 rounded bg-app-surface border border-app-border hover:border-app-border-active">
              {t('common.search')}
            </button>
          </form>
        </div>
        {terms.length === 0 ? (
          <p className="text-app-text-muted">{t('admin.ont.noTerms')}</p>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {terms.map((item) => (
              <div key={item.id} className="rounded bg-app-surface border border-app-border/60 p-2.5 flex flex-wrap justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-cyan-accent">{item.id}</span>
                    <span className={`font-semibold ${item.is_obsolete ? 'line-through text-caution-bright' : 'text-app-text'}`}>
                      {item.label}
                    </span>
                    {item.is_obsolete && (
                      <span className="font-mono text-[10px] text-caution-bright">
                        {t('admin.ont.obsoleteTag')} {item.replaced_by_id ? `→ ${item.replaced_by_id}` : ''}
                      </span>
                    )}
                  </div>
                  {item.synonyms_json.length > 0 && (
                    <div className="text-[11px] text-app-text-muted">
                      {t('admin.ont.synonyms', { list: item.synonyms_json.slice(0, 4).join(', ') })}
                    </div>
                  )}
                </div>
                {item.parents.length > 0 && (
                  <div className="font-mono text-[10px] text-app-secondary-text">
                    ↑ {item.parents.map((p) => p.object_id).join(', ')}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 11 OPEN SCIENTIFIC ADAPTERS LIVE SEARCH */}
      {canSearch && (
        <div className="rounded-md bg-app-surface-low border border-app-border p-4 space-y-3 text-xs">
          <div>
            <h2 className="font-headline text-sm font-semibold text-app-text">
              {t('admin.ont.adaptersTitle', { count: adapters.length || 11 })}
            </h2>
            <p className="text-app-text-muted">{t('admin.ont.adaptersSub')}</p>
          </div>
          <form onSubmit={runAdapterSearch} className="flex flex-wrap gap-2">
            <select
              value={adapterId}
              onChange={(e) => setAdapterId(e.target.value)}
              className="px-3 py-2 rounded bg-app-surface-lowest border border-app-border text-app-text"
            >
              {adapters.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.id})
                </option>
              ))}
            </select>
            <input
              value={adapterQ}
              onChange={(e) => setAdapterQ(e.target.value)}
              placeholder={t('admin.ont.queryPh')}
              className="px-3 py-2 rounded bg-app-surface-lowest border border-app-border text-app-text flex-1 min-w-[200px]"
            />
            <button
              type="submit"
              disabled={adapterBusy}
              className="px-4 py-2 rounded bg-electric-blue text-[#060E1F] font-semibold disabled:opacity-50"
            >
              {adapterBusy ? t('admin.ont.querying') : t('admin.ont.queryBtn')}
            </button>
          </form>
          {adapterResult && (
            <pre className="rounded bg-app-surface-lowest border border-app-border p-3 text-[11px] font-mono overflow-x-auto max-h-64 text-app-secondary-text">
              {JSON.stringify(adapterResult, null, 2)}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}
