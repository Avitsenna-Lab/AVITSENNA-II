import { useEffect, useMemo, useRef, useState } from 'react';
import { Network, Info, ExternalLink } from 'lucide-react';
import { Locale, PathwayNode, PathwayRelationType } from '../types';
import { SEARCH_SCENARIOS } from '../data/biomedicalData';

interface BiologicalSearchViewProps {
  locale: Locale;
  scenarioId: string;
  onSelectScenario: (id: string) => void;
  onOpenEvidenceForNode: (nodeTitle: string) => void;
}

interface ConnectorLine {
  id: string;
  d: string;
  active: boolean;
  tone: 'cyan' | 'normal' | 'caution' | 'pathology' | 'blue';
}

export function BiologicalSearchView({
  locale,
  scenarioId,
  onSelectScenario,
  onOpenEvidenceForNode,
}: BiologicalSearchViewProps) {
  const scenario =
    SEARCH_SCENARIOS.find((s) => s.id === scenarioId) || SEARCH_SCENARIOS[0];

  const [enabledRelations, setEnabledRelations] = useState<PathwayRelationType[]>([
    'causal',
    'cellular',
    'alternative',
    'contradictory',
  ]);
  const [depth, setDepth] = useState(5);
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    scenario.nodes[1]?.id || scenario.nodes[0]?.id
  );

  const canvasRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [lines, setLines] = useState<ConnectorLine[]>([]);

  useEffect(() => {
    const defaultNode = scenario.nodes[1] || scenario.nodes[0];
    if (defaultNode) setSelectedNodeId(defaultNode.id);
  }, [scenario.id]);

  const toggleRelation = (rel: PathwayRelationType) => {
    setEnabledRelations((prev) =>
      prev.includes(rel)
        ? prev.length > 1
          ? prev.filter((r) => r !== rel)
          : prev
        : [...prev, rel]
    );
  };

  const visibleNodes = useMemo(
    () =>
      scenario.nodes.filter(
        (n) =>
          n.depth <= depth &&
          (n.column === 1 || enabledRelations.includes(n.relation))
      ),
    [scenario.nodes, depth, enabledRelations]
  );

  const selectedNode: PathwayNode =
    visibleNodes.find((n) => n.id === selectedNodeId) ||
    visibleNodes[0] ||
    scenario.nodes[0];

  // Collect upstream & downstream IDs connected to the selected node
  const connectedIds = useMemo(() => {
    const set = new Set<string>([selectedNode.id]);
    // Upstream
    const walkUp = (id: string) => {
      const node = visibleNodes.find((n) => n.id === id);
      node?.parentIds.forEach((pid) => {
        if (!set.has(pid)) {
          set.add(pid);
          walkUp(pid);
        }
      });
    };
    // Downstream
    const walkDown = (id: string) => {
      visibleNodes
        .filter((n) => n.parentIds.includes(id))
        .forEach((child) => {
          if (!set.has(child.id)) {
            set.add(child.id);
            walkDown(child.id);
          }
        });
    };
    walkUp(selectedNode.id);
    walkDown(selectedNode.id);
    return set;
  }, [selectedNode.id, visibleNodes]);

  // Compute SVG Bézier connectors between parent and child cards
  useEffect(() => {
    const compute = () => {
      const container = canvasRef.current;
      if (!container) return;
      const cRect = container.getBoundingClientRect();
      const next: ConnectorLine[] = [];

      visibleNodes.forEach((child) => {
        const childEl = nodeRefs.current[child.id];
        if (!childEl) return;
        const chRect = childEl.getBoundingClientRect();
        const x2 = chRect.left - cRect.left;
        const y2 = chRect.top - cRect.top + chRect.height / 2;

        child.parentIds.forEach((pid) => {
          const parentEl = nodeRefs.current[pid];
          if (!parentEl) return;
          const pRect = parentEl.getBoundingClientRect();
          const x1 = pRect.right - cRect.left;
          const y1 = pRect.top - cRect.top + pRect.height / 2;
          if (x2 <= x1 + 4) return;
          const dx = (x2 - x1) * 0.5;
          next.push({
            id: `${pid}-${child.id}`,
            d: `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`,
            active: connectedIds.has(pid) && connectedIds.has(child.id),
            tone: child.tone,
          });
        });
      });
      setLines(next);
    };

    const raf = window.requestAnimationFrame(compute);
    window.addEventListener('resize', compute);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', compute);
    };
  }, [visibleNodes, connectedIds]);

  const colHeaders = [
    { col: 1 as const, uz: '1. Kirish tuguni', en: '1. Entry Node' },
    { col: 2 as const, uz: '2. Mexanizm va Hujayra', en: '2. Mechanism & Cell' },
    { col: 3 as const, uz: "3. To'qima va Organ", en: '3. Tissue & Organ' },
    { col: 4 as const, uz: '4. Ehtimoliy holatlar', en: '4. Candidate States' },
  ];

  const getToneBorder = (tone: PathwayNode['tone'], isSelected: boolean) => {
    if (isSelected) return 'border-2 border-cyan-accent bg-app-surface-high';
    if (tone === 'normal') return 'border border-normal-bright/80 bg-app-surface-low';
    if (tone === 'caution') return 'border border-caution-bright/80 bg-app-surface-low';
    if (tone === 'pathology') return 'border border-pathology-bright/80 bg-app-surface-low';
    if (tone === 'cyan') return 'border border-app-border-active bg-app-surface-high';
    return 'border border-app-border bg-app-surface-low';
  };

  const getToneLabelColor = (tone: PathwayNode['tone']) => {
    if (tone === 'normal') return 'text-normal-bright';
    if (tone === 'caution') return 'text-caution-bright';
    if (tone === 'pathology') return 'text-pathology-bright';
    if (tone === 'cyan') return 'text-cyan-accent';
    return 'text-app-secondary-text';
  };

  const getStrokeColor = (tone: PathwayNode['tone'], active: boolean) => {
    if (!active) return 'rgba(139, 145, 160, 0.25)';
    if (tone === 'normal') return '#22C55E';
    if (tone === 'caution') return '#F59E0B';
    if (tone === 'pathology') return '#FF4D5E';
    return '#00D2FD';
  };

  return (
    <div className="flex-1 grid grid-cols-1 lg:grid-cols-[260px_1fr_340px] gap-4 p-4 max-w-[1920px] w-full mx-auto">
      {/* LEFT SIDEBAR: SEARCH FILTERS & HISTORY */}
      <aside className="rounded-md bg-app-surface-low border border-app-border p-3.5 flex flex-col gap-4">
        <div>
          <h2 className="font-headline text-[15px] font-semibold text-app-text mb-2">
            {locale === 'uz' ? "Boshlang'ich tugun" : 'Starting Node'}
          </h2>
          <div className="p-2.5 rounded bg-app-surface-high border border-app-border-active flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-label text-[13px] font-semibold text-app-text truncate">
                {scenario.rootNodeLabel[locale]}
              </div>
              <div className="font-mono text-xs text-pathology-bright tabular-nums truncate">
                {scenario.rootMetric}
              </div>
            </div>
            <Network className="w-5 h-5 text-cyan-accent shrink-0" aria-hidden="true" />
          </div>
        </div>

        <div>
          <h3 className="font-headline text-[13px] font-semibold text-app-secondary-text mb-2">
            {locale === 'uz' ? "Bog'liqlik turlari" : 'Relationship Types'}
          </h3>
          <div className="flex flex-col gap-2">
            {(
              [
                {
                  id: 'causal',
                  uz: 'Sababiy mexanizm',
                  en: 'Causal mechanism',
                  accent: 'text-app-text',
                },
                {
                  id: 'cellular',
                  uz: "Hujayra va to'qima ta'siri",
                  en: 'Cell & tissue impact',
                  accent: 'text-app-text',
                },
                {
                  id: 'alternative',
                  uz: "Muqobil yo'llar",
                  en: 'Alternative pathways',
                  accent: 'text-app-text',
                },
                {
                  id: 'contradictory',
                  uz: 'Qarama-qarshi dalillar',
                  en: 'Contradictory evidence',
                  accent: 'text-caution-bright',
                },
              ] as const
            ).map((rel) => (
              <label
                key={rel.id}
                className={`flex items-center gap-2 text-xs cursor-pointer ${rel.accent}`}
              >
                <input
                  type="checkbox"
                  checked={enabledRelations.includes(rel.id)}
                  onChange={() => toggleRelation(rel.id)}
                  className="rounded border-app-border bg-app-surface text-electric-blue focus:ring-cyan-accent"
                />
                <span>{rel[locale]}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <h3 className="font-headline text-[13px] font-semibold text-app-secondary-text">
              {locale === 'uz' ? 'Grafik chuqurligi' : 'Graph Depth'}
            </h3>
            <span className="font-mono text-xs text-app-text tabular-nums">
              {depth} {locale === 'uz' ? 'daraja' : 'levels'}
            </span>
          </div>
          <input
            type="range"
            min={2}
            max={7}
            value={depth}
            onChange={(e) => setDepth(Number(e.target.value))}
            aria-label={locale === 'uz' ? 'Grafik chuqurligi' : 'Graph depth'}
            className="w-full accent-electric-blue"
          />
        </div>

        <div className="mt-auto pt-3 border-t border-app-border/60">
          <h3 className="font-headline text-[13px] font-semibold text-app-text-muted mb-2">
            {locale === 'uz' ? 'Qidiruv tarixi' : 'Search History'}
          </h3>
          <div className="flex flex-col gap-1.5">
            {SEARCH_SCENARIOS.map((sc) => {
              const active = sc.id === scenario.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onSelectScenario(sc.id)}
                  className={`text-left px-2.5 py-2 rounded text-xs transition-colors ${
                    active
                      ? 'bg-app-surface-high border border-app-border-active text-app-text font-semibold'
                      : 'bg-app-surface border border-app-border/60 text-app-text-muted hover:border-app-border-active hover:text-app-text'
                  }`}
                >
                  {sc.queryLabel[locale]}
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* CENTER: INTERACTIVE BIOLOGICAL PATHWAY GRAPH */}
      <main className="rounded-md bg-app-surface-lowest border border-app-border p-4 flex flex-col gap-4 min-w-0">
        <header className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-app-border/60">
          <div>
            <h1 className="font-headline text-[18px] font-semibold text-app-text">
              {locale === 'uz'
                ? "Biologik bog'liqliklar daraxti"
                : 'Biological Pathway Tree'}
            </h1>
            <p className="text-xs text-app-text-muted">
              {locale === 'uz'
                ? "Kirish → Mexanizm → Hujayra → To'qima → Organ → Kasalliklar → Ikkilamchi ta'sirlar"
                : 'Input → Mechanism → Cell → Tissue → Organ → Diseases → Secondary Effects'}
            </p>
          </div>
          <div className="px-3 py-1.5 rounded bg-caution text-on-caution font-label text-xs font-semibold flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {locale === 'uz'
                ? "Yagona tashxis emas — bir nechta ehtimoliy yo'llar"
                : 'Not a single diagnosis — multiple candidate pathways'}
            </span>
          </div>
        </header>

        {/* MULTI-BRANCH PATHWAY TREE */}
        <div ref={canvasRef} className="relative flex-1 py-2">
          {/* Dynamic SVG Connectors */}
          <svg
            aria-hidden="true"
            className="hidden md:block pointer-events-none absolute inset-0 w-full h-full z-0"
          >
            {lines.map((line) => (
              <path
                key={line.id}
                d={line.d}
                fill="none"
                stroke={getStrokeColor(line.tone, line.active)}
                strokeWidth={line.active ? 2 : 1.25}
                className="transition-colors duration-200"
              />
            ))}
          </svg>

          <div className="relative z-10 grid grid-cols-1 md:grid-cols-4 gap-5 items-start">
            {colHeaders.map(({ col, uz, en }) => {
              const colNodes = visibleNodes.filter((n) => n.column === col);
              return (
                <div key={col} className="flex flex-col gap-3">
                  <div className="font-label text-xs font-semibold text-app-secondary-text">
                    {locale === 'uz' ? uz : en}
                  </div>
                  {colNodes.length === 0 ? (
                    <div className="p-3 rounded-md border border-dashed border-app-border/60 text-[11px] text-app-text-muted">
                      {locale === 'uz'
                        ? 'Filtrlangan tugunlar yoʻq'
                        : 'No nodes at current filter'}
                    </div>
                  ) : (
                    colNodes.map((node) => {
                      const isSelected = node.id === selectedNode.id;
                      const isDimmed = !connectedIds.has(node.id);
                      return (
                        <button
                          key={node.id}
                          ref={(el) => {
                            nodeRefs.current[node.id] = el;
                          }}
                          type="button"
                          onClick={() => setSelectedNodeId(node.id)}
                          className={`text-left p-3 rounded-md flex flex-col gap-1.5 transition-all duration-150 ${getToneBorder(
                            node.tone,
                            isSelected
                          )} ${isDimmed ? 'opacity-50 hover:opacity-90' : 'opacity-100'}`}
                        >
                          <div className="flex items-center justify-between gap-2 w-full">
                            <span
                              className={`font-label text-[11px] font-semibold ${getToneLabelColor(
                                node.tone
                              )}`}
                            >
                              {node.badge[locale]}
                            </span>
                            {node.confidence !== undefined && (
                              <span className="font-mono text-[11px] text-app-text-muted tabular-nums">
                                {node.confidence}%
                              </span>
                            )}
                          </div>
                          <div className="font-headline text-[14px] font-semibold text-app-text leading-snug">
                            {node.title[locale]}
                          </div>
                          {node.metric ? (
                            <div className="font-mono text-[13px] font-medium text-pathology-bright tabular-nums">
                              {node.metric}
                            </div>
                          ) : (
                            <p className="text-xs text-app-text-muted leading-relaxed">
                              {node.description[locale]}
                            </p>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </main>

      {/* RIGHT SIDEBAR: EVIDENCE & CONTRADICTORY DATA */}
      <aside className="rounded-md bg-app-surface-low border border-app-border p-4 flex flex-col gap-3.5">
        <header className="pb-2.5 border-b border-app-border/60">
          <h2 className="font-headline text-[15px] font-semibold text-app-text">
            {locale === 'uz'
              ? 'Ilmiy dalillar va manbalar'
              : 'Evidence & Sources'}
          </h2>
          <p className="text-xs text-app-text-muted mt-0.5">
            {locale === 'uz' ? 'Tanlangan tugun' : 'Selected node'}:{' '}
            <span className="text-app-text font-medium">
              {selectedNode.title[locale]}
            </span>
          </p>
        </header>

        <div className="p-3 rounded bg-normal/15 border border-normal-bright flex flex-col gap-1.5">
          <div className="font-label text-xs font-semibold text-normal-bright">
            {selectedNode.evidence.confirmed.title[locale]}
          </div>
          <p className="text-xs text-app-text leading-relaxed">
            <span className="font-semibold">
              {selectedNode.evidence.confirmed.journal} (
              {selectedNode.evidence.confirmed.year})
            </span>{' '}
            — {selectedNode.evidence.confirmed.summary[locale]}
          </p>
        </div>

        <div className="p-3 rounded bg-caution/15 border border-caution-bright flex flex-col gap-1.5">
          <div className="font-label text-xs font-semibold text-caution-bright">
            {selectedNode.evidence.contradictory.title[locale]}
          </div>
          <p className="text-xs text-app-text leading-relaxed">
            {selectedNode.evidence.contradictory.summary[locale]}{' '}
            <span className="font-mono text-[11px] text-caution-bright">
              ({selectedNode.evidence.contradictory.pmid})
            </span>
          </p>
        </div>

        <div className="mt-auto pt-3 border-t border-app-border/60 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onOpenEvidenceForNode(selectedNode.title[locale])}
            className="w-full py-2 px-3 rounded bg-app-surface-high border border-app-border text-app-text hover:border-app-border-active font-label text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
          >
            <span>
              {locale === 'uz'
                ? 'Dalillar markazida ochish'
                : 'Open in Evidence Hub'}
            </span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>
    </div>
  );
}
