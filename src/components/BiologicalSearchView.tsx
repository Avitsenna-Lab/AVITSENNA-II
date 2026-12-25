import { useEffect, useMemo, useRef, useState } from 'react';
import { Network, Info, ExternalLink, ArrowUpRight } from 'lucide-react';
import { Locale } from '../types';
import { useI18n } from '../i18n';
import { ProgressiveGlossaryBox } from './ProgressiveGlossaryBox';

interface BiologicalSearchViewProps {
  locale: Locale;
  seedId: string;
  onSelectSeed: (id: string) => void;
  onOpenDisease: (diseaseId: string) => void;
  onOpenEvidenceForNode: (nodeTitle: string) => void;
}

interface GraphNode {
  key: string;
  id: string;
  kind: 'entity' | 'disease';
  subtype: string;
  name: string;
  name_uz: string;
  code: string | null;
  description: string;
  verification_status: string;
  metric?: string | null;
  depth: number;
}

interface GraphEdge {
  id: string;
  source_kind: 'entity' | 'disease';
  source_id: string;
  target_kind: 'entity' | 'disease';
  target_id: string;
  relationship_type: string;
  effect_mode: 'direct' | 'indirect';
  evidence_class: string;
  confidence_score: number | null;
  evidence_note: string | null;
  source_title: string | null;
  journal_or_source: string | null;
  identifier_type: string | null;
  identifier_value: string | null;
  publication_year: number | null;
  evidence_quality: string | null;
  limitations: string | null;
}

interface SeedOption {
  id: string;
  kind: 'entity' | 'disease';
  name: string;
  name_uz: string | null;
  subtype: string;
  external_id: string | null;
}

interface ConnectorLine {
  id: string;
  d: string;
  active: boolean;
  tone: 'cyan' | 'normal' | 'caution' | 'pathology';
}

const SEED_ALIAS: Record<string, string> = {
  'glucose-hyper': 'bm-glucose',
  'fatigue-dyspnea': 'asthma',
  'egfr-decline': 'ckd',
};

export function BiologicalSearchView({
  locale,
  seedId,
  onSelectSeed,
  onOpenDisease,
  onOpenEvidenceForNode,
}: BiologicalSearchViewProps) {
  const { t, pick, statusLabel } = useI18n();
  const [effectMode, setEffectMode] = useState<'all' | 'direct' | 'indirect'>('all');
  const [includeContradictory, setIncludeContradictory] = useState(true);
  const [depth, setDepth] = useState(4);
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [edges, setEdges] = useState<GraphEdge[]>([]);
  const [seeds, setSeeds] = useState<SeedOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedKey, setSelectedKey] = useState<string>('');

  const canvasRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [lines, setLines] = useState<ConnectorLine[]>([]);

  const resolvedSeed = SEED_ALIAS[seedId] || seedId || 'bm-glucose';

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError('');
    const params = new URLSearchParams({
      seed: resolvedSeed,
      depth: String(depth),
      effectMode,
      contradictory: String(includeContradictory),
    });

    fetch(`/api/biology/graph?${params}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Failed to load biological graph'))))
      .then((res: { seed: string; nodes: GraphNode[]; edges: GraphEdge[]; seeds: SeedOption[] }) => {
        setNodes(res.nodes);
        setEdges(res.edges);
        setSeeds(res.seeds);
        setSelectedKey((prev) =>
          res.nodes.some((n) => n.key === prev) ? prev : res.seed
        );
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message);
      })
      .finally(() => setLoading(false));

    return () => ctrl.abort();
  }, [resolvedSeed, depth, effectMode, includeContradictory]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.key === selectedKey) || nodes[0] || null,
    [nodes, selectedKey]
  );

  // Connected edges & neighbor keys for highlighting
  const { connectedKeys, nodeEdges } = useMemo(() => {
    const keys = new Set<string>();
    const activeEdges: GraphEdge[] = [];
    if (!selectedNode) return { connectedKeys: keys, nodeEdges: activeEdges };
    keys.add(selectedNode.key);
    for (const e of edges) {
      const sKey = `${e.source_kind}:${e.source_id}`;
      const tKey = `${e.target_kind}:${e.target_id}`;
      if (sKey === selectedNode.key || tKey === selectedNode.key) {
        keys.add(sKey);
        keys.add(tKey);
        activeEdges.push(e);
      }
    }
    return { connectedKeys: keys, nodeEdges: activeEdges };
  }, [selectedNode, edges]);

  // Bucket BFS depths into 4 clean visual columns (0 | 1 | 2 | 3+)
  const columns = useMemo(() => {
    const buckets: Record<1 | 2 | 3 | 4, GraphNode[]> = { 1: [], 2: [], 3: [], 4: [] };
    for (const n of nodes) {
      const col = n.depth <= 0 ? 1 : n.depth === 1 ? 2 : n.depth === 2 ? 3 : 4;
      buckets[col].push(n);
    }
    return buckets;
  }, [nodes]);

  const getNodeTone = (n: GraphNode): 'cyan' | 'normal' | 'caution' | 'pathology' => {
    if (n.kind === 'disease') return 'pathology';
    if (n.subtype === 'biomarker' || n.depth === 0) return 'cyan';
    if (n.subtype === 'gene' || n.subtype === 'protein' || n.subtype === 'molecular_pathway') return 'caution';
    return 'normal';
  };

  useEffect(() => {
    const compute = () => {
      const container = canvasRef.current;
      if (!container) return;
      const cRect = container.getBoundingClientRect();
      const next: ConnectorLine[] = [];

      for (const edge of edges) {
        const sKey = `${edge.source_kind}:${edge.source_id}`;
        const tKey = `${edge.target_kind}:${edge.target_id}`;
        const elA = nodeRefs.current[sKey];
        const elB = nodeRefs.current[tKey];
        if (!elA || !elB) continue;

        const rA = elA.getBoundingClientRect();
        const rB = elB.getBoundingClientRect();
        const leftToRight = rA.left <= rB.left;
        const from = leftToRight ? rA : rB;
        const to = leftToRight ? rB : rA;

        if (Math.abs(from.left - to.left) < 20) continue; // skip same column curves

        const x1 = from.right - cRect.left;
        const y1 = from.top - cRect.top + from.height / 2;
        const x2 = to.left - cRect.left;
        const y2 = to.top - cRect.top + to.height / 2;
        const dx = (x2 - x1) * 0.45;
        const isActive = connectedKeys.has(sKey) && connectedKeys.has(tKey) && (sKey === selectedNode?.key || tKey === selectedNode?.key);

        next.push({
          id: edge.id,
          d: `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`,
          active: isActive,
          tone: edge.evidence_class === 'contradictory' ? 'caution' : edge.target_kind === 'disease' ? 'pathology' : 'cyan',
        });
      }
      setLines(next);
    };

    const raf = window.requestAnimationFrame(compute);
    window.addEventListener('resize', compute);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', compute);
    };
  }, [nodes, edges, connectedKeys, selectedNode]);

  const colHeaders = [
    { col: 1 as const, uz: '1. Kirish tuguni', en: '1. Entry Node', ru: '1. Стартовый узел' },
    { col: 2 as const, uz: '2. Birlamchi bog‘lanish', en: '2. Primary Links', ru: '2. Первичные связи' },
    { col: 3 as const, uz: '3. To‘qima / Organ / Mexanizm', en: '3. Mechanism & Organ', ru: '3. Механизм и орган' },
    { col: 4 as const, uz: '4. Kengaytirilgan ta’sirlar', en: '4. Downstream Network', ru: '4. Вторичная сеть' },
  ];

  const getToneBorder = (tone: 'cyan' | 'normal' | 'caution' | 'pathology', isSelected: boolean) => {
    if (isSelected) return 'border-2 border-cyan-accent bg-app-surface-high';
    if (tone === 'normal') return 'border border-normal-bright/70 bg-app-surface-low';
    if (tone === 'caution') return 'border border-caution-bright/70 bg-app-surface-low';
    if (tone === 'pathology') return 'border border-pathology-bright/80 bg-app-surface-low';
    return 'border border-app-border-active bg-app-surface-high';
  };

  const getStroke = (tone: ConnectorLine['tone'], active: boolean) => {
    if (!active) return 'rgba(139, 145, 160, 0.22)';
    if (tone === 'caution') return '#F59E0B';
    if (tone === 'pathology') return '#FF4D5E';
    return '#00D2FD';
  };

  return (
    <div className="flex-1 grid grid-cols-1 lg:grid-cols-[260px_1fr_340px] gap-4 p-4 max-w-[1920px] w-full mx-auto">
      {/* LEFT SIDEBAR: LIVE SEED & FILTERS */}
      <aside className="rounded-md bg-app-surface-low border border-app-border p-3.5 flex flex-col gap-4">
        <div>
          <h2 className="font-headline text-[15px] font-semibold text-app-text mb-2">
            {locale === 'uz' ? "Boshlang'ich tugun" : 'Starting Node'}
          </h2>
          <select
            value={resolvedSeed}
            onChange={(e) => onSelectSeed(e.target.value)}
            aria-label={locale === 'uz' ? "Boshlang'ich tugunni tanlang" : 'Select starting node'}
            className="w-full px-2.5 py-2 rounded bg-app-surface-high border border-app-border-active text-xs text-app-text focus:outline-none"
          >
            {seeds.map((s) => (
              <option key={`${s.kind}:${s.id}`} value={s.id}>
                [{statusLabel('entity', s.subtype)}] {locale === 'uz' && s.name_uz ? s.name_uz : s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <h3 className="font-headline text-[13px] font-semibold text-app-secondary-text mb-2">
            {pick({ uz: 'Ta’sir turi', en: 'Effect Mode', ru: 'Тип связи' })}
          </h3>
          <div className="grid grid-cols-3 gap-1 p-1 rounded bg-app-surface-lowest border border-app-border">
            {(
              [
                { id: 'all', label: t('common.all') },
                { id: 'direct', label: t('bio.filterDirect') },
                { id: 'indirect', label: t('bio.filterIndirect') },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setEffectMode(opt.id)}
                className={`py-1 rounded-sm text-[11px] font-semibold font-label ${
                  effectMode === opt.id ? 'bg-electric-blue text-[#060E1F]' : 'text-app-text-muted hover:text-app-text'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-caution-bright cursor-pointer">
          <input
            type="checkbox"
            checked={includeContradictory}
            onChange={(e) => setIncludeContradictory(e.target.checked)}
            className="rounded border-app-border bg-app-surface text-electric-blue"
          />
          <span>{pick({ uz: 'Qarama-qarshi dalillarni ko‘rsatish', en: 'Show contradictory evidence', ru: 'Показывать противоречивые данные' })}</span>
        </label>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <h3 className="font-headline text-[13px] font-semibold text-app-secondary-text">
              {t('bio.depthLabel')}
            </h3>
            <span className="font-mono text-xs text-app-text tabular-nums">{depth}</span>
          </div>
          <input
            type="range"
            min={1}
            max={7}
            value={depth}
            onChange={(e) => setDepth(Number(e.target.value))}
            aria-label={t('bio.depthLabel')}
            className="w-full accent-electric-blue"
          />
        </div>

        <div className="mt-auto pt-3 border-t border-app-border/60 text-xs text-app-text-muted flex items-center gap-2">
          <Network className="w-4 h-4 text-cyan-accent shrink-0" />
          <span className="font-mono tabular-nums">
            {t('bio.nodeCount', { count: nodes.length })} · {t('bio.edgeCount', { count: edges.length })}
          </span>
        </div>
      </aside>

      {/* CENTER: LIVE SQLITE GRAPH CANVAS */}
      <main className="rounded-md bg-app-surface-lowest border border-app-border p-4 flex flex-col gap-4 min-w-0">
        <header className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-app-border/60">
          <div>
            <h1 className="font-headline text-[18px] font-semibold text-app-text">
              {locale === 'uz' ? "Biologik bog'liqliklar daraxti" : 'Biological Knowledge Graph'}
            </h1>
            <p className="text-xs text-app-text-muted">
              {locale === 'uz'
                ? "Ma'lumotlar bazasidan jonli BFS o‘tishi — har bir tugun ilmiy manbaga bog‘langan"
                : 'Live database traversal across biological entities, diseases, and evidence links'}
            </p>
          </div>
          <div className="px-3 py-1.5 rounded bg-caution text-on-caution font-label text-xs font-semibold flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>{locale === 'uz' ? "Yagona tashxis emas" : 'Candidate pathways — not a diagnosis'}</span>
          </div>
        </header>

        {error && (
          <div className="p-3 rounded bg-pathology/15 border border-pathology-bright text-xs text-pathology-bright">
            {error}
          </div>
        )}

        {loading && nodes.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-xs text-app-text-muted">
            {locale === 'uz' ? 'Biologik graf yuklanmoqda...' : 'Traversing biological graph...'}
          </div>
        ) : (
          <div ref={canvasRef} className="relative flex-1 py-2 overflow-x-auto">
            <svg aria-hidden="true" className="hidden md:block pointer-events-none absolute inset-0 w-full h-full z-0">
              {lines.map((line) => (
                <path
                  key={line.id}
                  d={line.d}
                  fill="none"
                  stroke={getStroke(line.tone, line.active)}
                  strokeWidth={line.active ? 2 : 1.1}
                />
              ))}
            </svg>

            <div className="relative z-10 grid grid-cols-1 md:grid-cols-4 gap-4 items-start min-w-[680px]">
              {colHeaders.map((ch) => {
                const colNodes = columns[ch.col];
                return (
                  <div key={ch.col} className="flex flex-col gap-2.5">
                    <div className="font-label text-xs font-semibold text-app-secondary-text">
                      {pick({ uz: ch.uz, en: ch.en, ru: ch.ru })}
                    </div>
                    {colNodes.length === 0 ? (
                      <div className="p-3 rounded-md border border-dashed border-app-border/60 text-[11px] text-app-text-muted">
                        {pick({ uz: 'Bu chuqurlikda tugun yo‘q', en: 'No nodes at this depth', ru: 'На этой глубине узлов нет' })}
                      </div>
                    ) : (
                      colNodes.slice(0, 12).map((n) => {
                        const isSelected = selectedNode?.key === n.key;
                        const isDimmed = selectedNode ? !connectedKeys.has(n.key) : false;
                        const tone = getNodeTone(n);
                        return (
                          <button
                            key={n.key}
                            ref={(el) => {
                              nodeRefs.current[n.key] = el;
                            }}
                            type="button"
                            onClick={() => setSelectedKey(n.key)}
                            className={`text-left p-2.5 rounded-md flex flex-col gap-1 transition-all ${getToneBorder(tone, isSelected)} ${isDimmed ? 'opacity-45 hover:opacity-90' : 'opacity-100'}`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                              <span className="text-app-secondary-text uppercase">{statusLabel('entity', n.subtype)}</span>
                              {n.code && <span className="text-app-text-muted truncate">{n.code}</span>}
                            </div>
                            <div className="font-headline text-[13px] font-semibold text-app-text leading-snug">
                              {locale === 'uz' && n.name_uz ? n.name_uz : n.name}
                            </div>
                            {n.metric && (
                              <div className="font-mono text-xs text-pathology-bright tabular-nums">{n.metric}</div>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                );
              })}
            </div>
            <div className="mt-4">
              <ProgressiveGlossaryBox
                termIds={['correlation', 'hypothesis', 'provenance']}
                summaryUz="Grafdagi har bir bog‘lanish to‘g‘ridan-to‘g‘ri yoki bilvosita ta’sir turi hamda dalil darajasi bilan ko‘rsatiladi."
                summaryEn="Each link in the graph separates direct vs indirect effects and indicates its evidence classification."
                summaryRu="Каждая связь в графе различает прямое и косвенное влияние и указывает уровень доказательности."
              />
            </div>
          </div>
        )}
      </main>

      {/* RIGHT SIDEBAR: EVIDENCE & RELATIONSHIPS */}
      <aside className="rounded-md bg-app-surface-low border border-app-border p-4 flex flex-col gap-3.5">
        {selectedNode ? (
          <>
            <header className="pb-2.5 border-b border-app-border/60">
              <div className="font-mono text-[10px] uppercase text-cyan-accent">{statusLabel('entity', selectedNode.subtype)}</div>
              <h2 className="font-headline text-[15px] font-semibold text-app-text">
                {locale === 'uz' && selectedNode.name_uz ? selectedNode.name_uz : selectedNode.name}
              </h2>
              {selectedNode.description && (
                <p className="text-xs text-app-text-muted mt-1 leading-relaxed">{selectedNode.description}</p>
              )}
            </header>

            <div className="space-y-2 overflow-y-auto max-h-[380px] pr-0.5">
              <div className="text-[11px] font-semibold font-label text-app-secondary-text">
                {pick({ uz: 'Bog‘langan dalillar', en: 'Linked Evidence', ru: 'Связанные доказательства' })} ({nodeEdges.length})
              </div>
              {nodeEdges.map((edge) => {
                const isContra = edge.evidence_class === 'contradictory';
                return (
                  <div
                    key={edge.id}
                    className={`p-2.5 rounded border text-xs space-y-1 ${
                      isContra
                        ? 'bg-caution/15 border-caution-bright'
                        : 'bg-app-surface border-app-border/60'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className={isContra ? 'text-caution-bright' : 'text-cyan-accent'}>
                        {statusLabel('rel', edge.relationship_type)} · {statusLabel('rel', edge.effect_mode)}
                      </span>
                      <span className="text-app-text-muted">{statusLabel('ev', edge.evidence_class)}</span>
                    </div>
                    {edge.evidence_note && (
                      <p className="text-app-text leading-relaxed">{edge.evidence_note}</p>
                    )}
                    {edge.journal_or_source && (
                      <div className="text-[11px] text-app-secondary-text">
                        {edge.journal_or_source} ({edge.publication_year || t('common.dateMissing')})
                        {edge.identifier_value ? ` · ${edge.identifier_type}:${edge.identifier_value}` : ''}
                      </div>
                    )}
                    {edge.limitations && (
                      <div className="text-[10px] text-app-text-muted">{edge.limitations}</div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-auto pt-3 border-t border-app-border/60 flex flex-col gap-2">
              {selectedNode.kind === 'disease' && (
                <button
                  type="button"
                  onClick={() => onOpenDisease(selectedNode.id)}
                  className="w-full py-2 px-3 rounded bg-electric-blue text-[#060E1F] font-label text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <span>{locale === 'uz' ? 'Kasallik profilini ochish' : 'Open Disease Profile'}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenEvidenceForNode(selectedNode.name)}
                className="w-full py-2 px-3 rounded bg-app-surface-high border border-app-border text-app-text hover:border-app-border-active font-label text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <span>{locale === 'uz' ? 'Dalillar markazida ochish' : 'Open in Evidence Hub'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          </>
        ) : (
          <div className="text-xs text-app-text-muted">{locale === 'uz' ? 'Tugunni tanlang' : 'Select a graph node'}</div>
        )}
      </aside>
    </div>
  );
}
