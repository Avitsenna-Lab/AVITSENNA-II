import { useEffect, useState } from 'react';
import {
  Brain,
  HeartPulse,
  Wind,
  Activity,
  Droplets,
  FlaskConical,
  Dumbbell,
  Bone,
  Shield,
  Layers,
  Dna,
  ZoomIn,
  ZoomOut,
  Rotate3d,
  Focus,
  Accessibility,
  ArrowRight,
  Bookmark,
  X,
} from 'lucide-react';
import {
  AnatomyLayer,
  Locale,
  ViewAngle,
} from '../types';
import {
  ORGANS,
  ORGAN_SYSTEMS,
  SLICE_ORGAN_IDS,
} from '../data/biomedicalData';
import { ASSETS } from '../data/assets';
import { SafeImage } from './SafeImage';

interface AnatomyViewProps {
  locale: Locale;
  selectedOrganId: string;
  onSelectOrgan: (id: string) => void;
  onOpenDisease: (diseaseId: string) => void;
  onOpenSearch: () => void;
  bookmarks: string[];
  onToggleBookmark: (label: string) => void;
}

const SYSTEM_ICON_MAP = {
  Brain,
  HeartPulse,
  Wind,
  Activity,
  Droplets,
  FlaskConical,
  Dumbbell,
  Bone,
  Shield,
  Layers,
  Dna,
};

export function AnatomyView({
  locale,
  selectedOrganId,
  onSelectOrgan,
  onOpenDisease,
  onOpenSearch,
  bookmarks,
  onToggleBookmark,
}: AnatomyViewProps) {
  const organ = ORGANS[selectedOrganId] || ORGANS.pancreas;
  const [activeSystemId, setActiveSystemId] = useState(organ.systemId);
  const [layers, setLayers] = useState<AnatomyLayer[]>(['organs']);
  const [viewMode, setViewMode] = useState<'2D' | 'GRID'>('2D');
  const [angle, setAngle] = useState<ViewAngle>('front');
  const [comparison, setComparison] = useState<'normal' | 'pathology'>('normal');
  const [zoom, setZoom] = useState(1);
  const [isolated, setIsolated] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [activeHierarchyLevel, setActiveHierarchyLevel] = useState(3);
  const [cellularModalOpen, setCellularModalOpen] = useState(false);
  const [anatomyAssets, setAnatomyAssets] = useState<
    Array<{
      id: string;
      entity_id: string | null;
      disease_id: string | null;
      title: string;
      title_uz: string | null;
      asset_kind: string;
      change_role: string;
      image_url: string;
      source_name: string;
      author_org: string;
      license: string;
      scientific_note_uz: string | null;
      scientific_note_en: string | null;
    }>
  >([]);

  useEffect(() => {
    setActiveSystemId(organ.systemId);
  }, [organ.systemId]);

  useEffect(() => {
    fetch('/api/anatomy/assets')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Failed'))))
      .then((d: { items: typeof anatomyAssets }) => setAnatomyAssets(d.items))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!autoRotate) return;
    const id = window.setInterval(() => {
      setRotationDeg((prev) => (prev + 2) % 360);
    }, 50);
    return () => window.clearInterval(id);
  }, [autoRotate]);

  const toggleLayer = (layer: AnatomyLayer) => {
    setLayers((prev) =>
      prev.includes(layer)
        ? prev.length > 1
          ? prev.filter((l) => l !== layer)
          : prev
        : [...prev, layer]
    );
  };

  const handleAngleChange = (next: ViewAngle) => {
    setAutoRotate(false);
    setAngle(next);
    if (next === 'front') setRotationDeg(0);
    if (next === 'right') setRotationDeg(22);
    if (next === 'left') setRotationDeg(-22);
    if (next === 'back') setRotationDeg(180);
  };

  const handleSystemClick = (systemId: string, primaryOrganId: string) => {
    setActiveSystemId(systemId);
    onSelectOrgan(primaryOrganId);
    setActiveHierarchyLevel(3);
  };

  const statusTone =
    organ.status === 'pathology'
      ? 'bg-pathology text-on-pathology'
      : organ.status === 'caution'
        ? 'bg-caution text-on-caution'
        : 'bg-normal text-on-normal';

  const bookmarkKey = `${organ.name[locale]} (${organ.latinName})`;
  const isBookmarked = bookmarks.includes(bookmarkKey);

  const transformStyle = {
    transform: `scale(${isolated ? Math.max(zoom, 1.35) : zoom}) perspective(1200px) rotateY(${
      angle === 'back' ? 0 : Math.sin((rotationDeg * Math.PI) / 180) * 18
    }deg)`,
    transformOrigin: isolated ? `${organ.pinX}% ${organ.pinY}%` : 'center center',
    filter:
      angle === 'back'
        ? 'brightness(0.88) hue-rotate(-10deg) contrast(1.06)'
        : isolated
          ? 'contrast(1.08)'
          : undefined,
  };

  const activeHierarchyItem =
    organ.hierarchy.find((h) => h.level === activeHierarchyLevel) || organ.hierarchy[2];

  return (
    <div className="flex-1 grid grid-cols-1 lg:grid-cols-[240px_1fr_360px] gap-4 p-4 max-w-[1920px] w-full mx-auto">
      {/* LEFT SIDEBAR: 11 ORGAN SYSTEMS */}
      <aside className="rounded-md bg-app-surface-low border border-app-border p-3 flex flex-col gap-3">
        <div className="flex items-center justify-between pb-2 border-b border-app-border/60">
          <h2 className="font-headline text-[15px] font-semibold text-app-text">
            {locale === 'uz' ? 'Organ tizimlari' : 'Organ Systems'}
          </h2>
          <span className="font-mono text-xs text-app-secondary-text tabular-nums">
            {locale === 'uz' ? '11 tizim' : '11 systems'}
          </span>
        </div>

        <nav
          aria-label={locale === 'uz' ? 'Organ tizimlari' : 'Organ systems'}
          className="flex flex-col gap-1"
        >
          {ORGAN_SYSTEMS.map((sys) => {
            const Icon =
              SYSTEM_ICON_MAP[sys.icon as keyof typeof SYSTEM_ICON_MAP] || Brain;
            const active = activeSystemId === sys.id;
            return (
              <button
                key={sys.id}
                type="button"
                aria-current={active ? 'true' : undefined}
                onClick={() => handleSystemClick(sys.id, sys.primaryOrganId)}
                className={`flex items-center gap-2.5 px-2.5 py-2 rounded text-left transition-colors duration-150 ${
                  active
                    ? 'bg-app-surface-high border border-app-border-active text-app-text font-semibold text-[13px]'
                    : 'border border-transparent text-app-text-muted hover:bg-app-surface hover:text-app-text text-xs'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-cyan-accent' : sys.accentClass
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{sys.name[locale]}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-auto pt-3 border-t border-app-border/60 flex flex-col gap-2">
          <span className="font-label text-xs font-semibold text-app-text-muted">
            {locale === 'uz' ? 'Anatomik qatlamlar' : 'Anatomical Layers'}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'organs', uz: 'Organlar', en: 'Organs' },
                { id: 'vessels', uz: 'Tomirlar', en: 'Vessels' },
                { id: 'nerves', uz: 'Nervlar', en: 'Nerves' },
              ] as const
            ).map((layer) => {
              const active = layers.includes(layer.id);
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => toggleLayer(layer.id)}
                  className={`px-2.5 py-1 rounded-sm text-xs font-semibold font-label transition-colors ${
                    active
                      ? 'bg-electric-blue text-[#060E1F]'
                      : 'bg-app-surface border border-app-border text-app-text-muted hover:text-app-text'
                  }`}
                >
                  {layer[locale]}
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* CENTER: ANATOMICAL HIERARCHY + FULL-BODY 3D VIEWPORT */}
      <main className="flex flex-col gap-3 min-w-0">
        {/* 6-LEVEL ANATOMICAL HIERARCHY BREADCRUMB */}
        <nav
          aria-label={locale === 'uz' ? 'Anatomik iyerarxiya' : 'Anatomical hierarchy'}
          className="rounded-md bg-app-surface-low border border-app-border px-4 py-2 flex flex-wrap items-center gap-1.5"
        >
          {organ.hierarchy.map((step, idx) => {
            const active = activeHierarchyLevel === step.level;
            return (
              <div key={step.level} className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveHierarchyLevel(step.level);
                    if (step.level >= 5) setCellularModalOpen(true);
                  }}
                  className={`text-xs font-semibold font-label transition-colors rounded-sm px-2 py-0.5 ${
                    active
                      ? 'bg-app-surface-high border border-app-border-active text-app-text'
                      : idx < 2
                        ? 'text-app-secondary-text hover:underline'
                        : 'text-app-text-muted hover:text-app-text'
                  }`}
                >
                  {step.label[locale]}
                </button>
                {idx < organ.hierarchy.length - 1 && (
                  <span className="text-app-text-muted text-xs" aria-hidden="true">
                    →
                  </span>
                )}
              </div>
            );
          })}
          <span className="ml-auto hidden sm:inline font-mono text-[11px] text-app-secondary-text tabular-nums">
            {activeHierarchyItem.scale}
          </span>
        </nav>

        {/* INTERACTIVE 2D ANATOMY ATLAS VIEWPORT */}
        <section className="relative flex-1 min-h-[560px] rounded-md bg-app-surface-lowest border border-app-border overflow-hidden grid grid-cols-[auto_1fr] p-4 gap-4">
          {/* Coordinate Grid Overlay */}
          {viewMode === 'GRID' && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-25"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #00D2FD 1px, transparent 1px), linear-gradient(to bottom, #00D2FD 1px, transparent 1px)',
                backgroundSize: '40px 40px',
              }}
            />
          )}

          {/* LEFT VIEWPORT CONTROLS */}
          <div className="flex flex-col gap-2 z-10">
            <button
              type="button"
              onClick={() => setViewMode('2D')}
              className={`w-10 h-10 rounded text-xs font-semibold font-label transition-colors ${
                viewMode === '2D'
                  ? 'bg-electric-blue text-[#060E1F]'
                  : 'bg-app-surface-low border border-app-border text-app-text hover:border-app-border-active'
              }`}
              title={locale === 'uz' ? '2D Anatomiya Atlasi' : '2D Anatomy Atlas'}
            >
              2D
            </button>
            <button
              type="button"
              onClick={() => setViewMode('GRID')}
              className={`w-10 h-10 rounded text-[10px] font-semibold font-label transition-colors ${
                viewMode === 'GRID'
                  ? 'bg-electric-blue text-[#060E1F]'
                  : 'bg-app-surface-low border border-app-border text-app-text hover:border-app-border-active'
              }`}
              title={locale === 'uz' ? 'Koordinata panjarasi' : 'Coordinate grid'}
            >
              Grid
            </button>
            <div className="h-px bg-app-border/60 my-1" />
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setIsolated(false);
                setAngle('front');
                setRotationDeg(0);
                setAutoRotate(false);
              }}
              aria-label={locale === 'uz' ? "Old ko'rinish" : 'Reset front view'}
              title={locale === 'uz' ? "Old ko'rinish" : 'Reset front view'}
              className={`w-10 h-10 rounded flex items-center justify-center transition-colors ${
                angle === 'front' && !isolated
                  ? 'bg-app-surface-low border border-app-border-active text-cyan-accent'
                  : 'bg-app-surface-low border border-app-border text-app-text-muted hover:border-app-border-active'
              }`}
            >
              <Accessibility className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              aria-label={locale === 'uz' ? '360 aylantirish' : '360 Rotate'}
              title={locale === 'uz' ? '360 aylantirish' : '360 Rotate'}
              className={`w-10 h-10 rounded flex items-center justify-center transition-colors ${
                autoRotate
                  ? 'bg-app-surface-high border border-app-border-active text-cyan-accent'
                  : 'bg-app-surface-low border border-app-border text-app-text-muted hover:border-app-border-active'
              }`}
            >
              <Rotate3d className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.9, +(z + 0.15).toFixed(2)))}
              aria-label={locale === 'uz' ? 'Yaqinlashtirish' : 'Zoom in'}
              title={locale === 'uz' ? 'Yaqinlashtirish' : 'Zoom in'}
              className="w-10 h-10 rounded bg-app-surface-low border border-app-border text-app-text-muted hover:border-app-border-active hover:text-app-text flex items-center justify-center transition-colors"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.85, +(z - 0.15).toFixed(2)))}
              aria-label={locale === 'uz' ? 'Uzoqlashtirish' : 'Zoom out'}
              title={locale === 'uz' ? 'Uzoqlashtirish' : 'Zoom out'}
              className="w-10 h-10 rounded bg-app-surface-low border border-app-border text-app-text-muted hover:border-app-border-active hover:text-app-text flex items-center justify-center transition-colors"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setIsolated((v) => !v)}
              aria-label={locale === 'uz' ? 'Organ izolyatsiyasi' : 'Isolate organ'}
              title={locale === 'uz' ? 'Organ izolyatsiyasi' : 'Isolate organ'}
              className={`w-10 h-10 rounded flex items-center justify-center transition-colors ${
                isolated
                  ? 'bg-app-surface-high border border-app-border-active text-cyan-accent'
                  : 'bg-app-surface-low border border-app-border text-app-text-muted hover:border-app-border-active'
              }`}
            >
              <Focus className="w-4 h-4" />
            </button>
          </div>

          {/* ANATOMICAL MODEL STAGE */}
          <div className="relative flex flex-col items-center justify-between min-w-0">
            {/* TOP VIEW SELECTOR BAR */}
            <div className="w-full flex flex-wrap items-center justify-between gap-2 z-10">
              <div className="inline-flex rounded bg-app-surface-low border border-app-border p-1 gap-1">
                {(
                  [
                    { id: 'front', uz: 'Old', en: 'Front' },
                    { id: 'back', uz: 'Orqa', en: 'Back' },
                    { id: 'left', uz: 'Chap', en: 'Left' },
                    { id: 'right', uz: "O'ng", en: 'Right' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleAngleChange(item.id)}
                    className={`px-2.5 py-1 rounded-sm text-xs font-semibold font-label transition-colors whitespace-nowrap ${
                      angle === item.id
                        ? 'bg-electric-blue text-[#060E1F]'
                        : 'text-app-text-muted hover:text-app-text'
                    }`}
                  >
                    {item[locale]}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded bg-app-surface-low border border-app-border p-1 gap-1">
                <button
                  type="button"
                  onClick={() => setComparison('normal')}
                  className={`px-2.5 py-1 rounded-sm text-xs font-semibold font-label transition-colors whitespace-nowrap ${
                    comparison === 'normal'
                      ? 'bg-normal text-on-normal'
                      : 'text-app-text-muted hover:text-app-text'
                  }`}
                >
                  {locale === 'uz' ? 'Normal holat' : 'Normal State'}
                </button>
                <button
                  type="button"
                  onClick={() => setComparison('pathology')}
                  className={`px-2.5 py-1 rounded-sm text-xs font-semibold font-label transition-colors whitespace-nowrap ${
                    comparison === 'pathology'
                      ? 'bg-pathology text-on-pathology'
                      : 'text-app-text-muted hover:text-app-text'
                  }`}
                >
                  {locale === 'uz' ? 'Patologik taqqoslash' : 'Pathology Compare'}
                </button>
              </div>
            </div>

            {/* FULL BODY RENDER WITH INTERACTIVE PINS & LAYERS */}
            <div className="relative my-2 flex items-center justify-center w-full flex-1 overflow-hidden rounded-md">
              <div
                className="relative inline-flex items-center justify-center transition-transform duration-200 ease-out"
                style={transformStyle}
              >
                <SafeImage
                  src={
                    comparison === 'pathology'
                      ? ASSETS.anatomyFullBodyPathology
                      : ASSETS.anatomyFullBody
                  }
                  alt={
                    locale === 'uz'
                      ? "Inson tanasining to'liq 3D anatomik modeli"
                      : 'Full-body 3D human anatomical model'
                  }
                  className="max-h-[430px] w-auto object-contain rounded-md border border-app-border/40 bg-[#060E1F]"
                />

                {/* Optional SVG Vascular Layer Overlay */}
                {layers.includes('vessels') && (
                  <svg
                    viewBox="0 0 100 133"
                    className="pointer-events-none absolute inset-0 w-full h-full opacity-75"
                    aria-hidden="true"
                  >
                    <path
                      d="M50 18 L50 62 M50 32 L34 45 L28 65 M50 32 L66 45 L72 65 M50 62 L43 95 L41 118 M50 62 L57 95 L59 118"
                      stroke="#FF4D5E"
                      strokeWidth="0.9"
                      fill="none"
                      strokeLinecap="round"
                    />
                    <path
                      d="M51.5 19 L51.5 62 M51.5 34 L36 47 M51.5 34 L64 47 M51.5 62 L45 96 M51.5 62 L55 96"
                      stroke="#2E86FF"
                      strokeWidth="0.6"
                      fill="none"
                      strokeLinecap="round"
                      strokeDasharray="2 1.2"
                    />
                  </svg>
                )}

                {/* Optional SVG Nerve Layer Overlay */}
                {layers.includes('nerves') && (
                  <svg
                    viewBox="0 0 100 133"
                    className="pointer-events-none absolute inset-0 w-full h-full opacity-75"
                    aria-hidden="true"
                  >
                    <path
                      d="M50 10 L50 58 M50 26 L31 44 L25 68 M50 26 L69 44 L75 68 M50 58 L41 96 L40 120 M50 58 L59 96 L60 120"
                      stroke="#F59E0B"
                      strokeWidth="0.7"
                      fill="none"
                      strokeLinecap="round"
                      strokeDasharray="1.5 1.5"
                    />
                  </svg>
                )}

                {/* Interactive Organ Pins */}
                {layers.includes('organs') &&
                  SLICE_ORGAN_IDS.map((id) => {
                    const item = ORGANS[id];
                    const isSelected = item.id === organ.id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          onSelectOrgan(id);
                          setActiveHierarchyLevel(3);
                        }}
                        aria-label={item.name[locale]}
                        style={{
                          left: `${item.pinX}%`,
                          top: `${item.pinY}%`,
                        }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform duration-150 ${
                          isSelected
                            ? 'w-4 h-4 bg-cyan-accent ring-4 ring-cyan-accent/30 scale-110 z-20'
                            : 'w-2.5 h-2.5 bg-white/80 hover:bg-cyan-accent hover:scale-125 border border-[#060E1F] z-10'
                        }`}
                      />
                    );
                  })}
              </div>

              {/* ORGAN PIN CALLOUT */}
              <div className="absolute top-1/2 right-2 sm:right-4 -translate-y-1/2 rounded bg-app-surface-low/95 backdrop-blur-md border border-app-border-active px-3 py-2 flex items-center gap-2.5 shadow-lg max-w-[230px] z-20">
                <div className="w-2.5 h-2.5 rounded-full bg-cyan-accent shrink-0" />
                <div className="min-w-0">
                  <div className="font-headline text-[13px] font-semibold text-app-text truncate">
                    {organ.id === 'pancreas'
                      ? locale === 'uz'
                        ? "Pankreas (Me'da osti bezi)"
                        : 'Pancreas'
                      : organ.name[locale]}
                  </div>
                  <div className="text-[11px] text-app-secondary-text truncate">
                    {comparison === 'pathology'
                      ? locale === 'uz'
                        ? 'Patologik taqqoslash rejimi'
                        : 'Pathology comparison active'
                      : organ.calloutSubtitle[locale]}
                  </div>
                </div>
              </div>
            </div>

            {/* BOTTOM 3D SLICES BAR */}
            <div className="w-full pt-2.5 border-t border-app-border/60 flex items-center justify-between gap-3">
              <span className="font-headline text-[13px] font-semibold text-app-text shrink-0 whitespace-nowrap">
                {locale === 'uz' ? '3D kesimlar:' : '3D Slices:'}
              </span>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {SLICE_ORGAN_IDS.map((id) => {
                  const item = ORGANS[id];
                  const active = organ.id === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        onSelectOrgan(id);
                        setActiveHierarchyLevel(3);
                      }}
                      className={`px-3 py-1 rounded text-xs font-semibold font-label whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'bg-app-surface-high border border-app-border-active text-app-text'
                          : 'bg-app-surface-low border border-app-border text-app-text-muted hover:text-app-text'
                      }`}
                    >
                      {item.name[locale]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* RIGHT CONTEXTUAL PANEL: ORGAN EXPLORER */}
      <aside className="rounded-md bg-app-surface-low border border-app-border p-4 flex flex-col gap-3.5">
        <header className="flex items-start justify-between gap-2 pb-2.5 border-b border-app-border/60">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-headline text-[18px] font-semibold text-app-text truncate">
                {organ.name[locale]}
              </h1>
              <button
                type="button"
                onClick={() => onToggleBookmark(bookmarkKey)}
                aria-label={locale === 'uz' ? "Xatcho'pga saqlash" : 'Bookmark organ'}
                className={`p-1 rounded transition-colors ${
                  isBookmarked
                    ? 'text-cyan-accent'
                    : 'text-app-text-muted hover:text-app-text'
                }`}
              >
                <Bookmark
                  className="w-3.5 h-3.5"
                  fill={isBookmarked ? 'currentColor' : 'none'}
                />
              </button>
            </div>
            <p className="text-xs text-app-text-muted">{organ.subtitle[locale]}</p>
          </div>
          <span
            role="status"
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold font-label shrink-0 ${statusTone}`}
          >
            {organ.statusLabel[locale]}
          </span>
        </header>

        <SafeImage
          src={organ.image}
          alt={organ.name[locale]}
          className="w-full h-36 object-cover rounded border border-app-border"
        />

        <div className="flex flex-col gap-3">
          <div>
            <h3 className="font-headline text-[13px] font-semibold text-app-secondary-text mb-1">
              {locale === 'uz'
                ? 'Anatomik joylashuvi va tuzilishi'
                : 'Anatomical Location & Structure'}
            </h3>
            <p className="text-xs leading-relaxed text-app-text-muted">
              {organ.location[locale]}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 rounded bg-app-surface border border-app-border/60">
              <div className="font-label text-[11px] font-semibold text-app-secondary-text mb-0.5">
                {locale === 'uz' ? "Qon bilan ta'minlash" : 'Blood Supply'}
              </div>
              <div className="text-xs text-app-text">{organ.bloodSupply}</div>
            </div>
            <div className="p-2.5 rounded bg-app-surface border border-app-border/60">
              <div className="font-label text-[11px] font-semibold text-app-secondary-text mb-0.5">
                {locale === 'uz' ? 'Innervatsiya' : 'Innervation'}
              </div>
              <div className="text-xs text-app-text">{organ.innervation}</div>
            </div>
          </div>

          <div>
            <h3 className="font-headline text-[13px] font-semibold text-app-secondary-text mb-1">
              {locale === 'uz'
                ? "To'qima va hujayra tarkibi"
                : 'Tissue & Cellular Composition'}
            </h3>
            <p className="text-xs leading-relaxed text-app-text-muted">
              {organ.tissueComposition[locale]}
            </p>
          </div>

          <div>
            <h3 className="font-headline text-[13px] font-semibold text-app-secondary-text mb-1.5">
              {locale === 'uz'
                ? "Asosiy biomarkerlar va bog'liq kasalliklar"
                : 'Key Biomarkers & Related Conditions'}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {organ.biomarkers.map((bm) => (
                <button
                  key={bm}
                  type="button"
                  onClick={onOpenSearch}
                  className="px-2.5 py-1 rounded-full bg-app-surface border border-app-border font-mono text-[11px] text-app-text hover:border-app-border-active transition-colors"
                >
                  {bm}
                </button>
              ))}
              <button
                type="button"
                onClick={() => onOpenDisease(organ.relatedDiseaseId)}
                className="px-2.5 py-1 rounded-full bg-pathology text-on-pathology font-label text-[11px] font-semibold hover:opacity-90 transition-opacity"
              >
                {organ.relatedDiseaseLabel[locale]}
              </button>
            </div>
          </div>
          {anatomyAssets.length > 0 && (
            <div className="p-2.5 rounded bg-app-surface border border-app-border/60 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-cyan-accent">
                <span>{locale === 'uz' ? '2D Tasvir manbalari va litsenziya' : '2D Asset Provenance'}</span>
                <span className="font-mono text-app-text-muted">{anatomyAssets.length}</span>
              </div>
              {(() => {
                const matched =
                  anatomyAssets.find((a) => a.entity_id === organ.id) ||
                  anatomyAssets.find((a) =>
                    comparison === 'pathology' ? a.asset_kind === 'pathology' : a.asset_kind === 'full_body'
                  ) ||
                  anatomyAssets[0];
                return (
                  <div className="text-[11px] text-app-text-muted space-y-0.5 leading-snug">
                    <div className="text-app-text font-medium">
                      {locale === 'uz' && matched.title_uz ? matched.title_uz : matched.title}
                    </div>
                    <div>
                      <span className="text-app-secondary-text">{locale === 'uz' ? 'Manba' : 'Source'}:</span>{' '}
                      {matched.source_name} ({matched.author_org})
                    </div>
                    <div>
                      <span className="text-app-secondary-text">{locale === 'uz' ? 'Litsenziya' : 'License'}:</span>{' '}
                      {matched.license} ·{' '}
                      <span className="font-mono text-cyan-accent">{matched.change_role}</span>
                    </div>
                    {(matched.scientific_note_uz || matched.scientific_note_en) && (
                      <div className="text-[10px]">
                        {locale === 'uz'
                          ? matched.scientific_note_uz || matched.scientific_note_en
                          : matched.scientific_note_en || matched.scientific_note_uz}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        <footer className="mt-auto pt-3 border-t border-app-border/60 flex items-center justify-between gap-2">
          <span className="text-[11px] text-app-text-muted truncate">
            {locale === 'uz' ? '2D Atlas' : '2D Atlas'} · {organ.source}
          </span>
          <button
            type="button"
            onClick={() => setCellularModalOpen(true)}
            className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded bg-electric-blue text-[#060E1F] text-xs font-semibold font-label hover:bg-dark-primary-container transition-colors whitespace-nowrap"
          >
            {locale === 'uz' ? 'Hujayra darajasi' : 'Cellular Level'}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </footer>
      </aside>

      {/* CELLULAR & MOLECULAR DETAIL MODAL */}
      {cellularModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCellularModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-md bg-app-surface-low border border-app-border-active p-5 shadow-2xl flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-app-border/60 pb-3">
              <div>
                <h2 className="font-headline text-lg font-semibold text-app-text">
                  {organ.name[locale]} —{' '}
                  {locale === 'uz' ? 'Hujayra va molekulyar daraja' : 'Cellular & Molecular Scale'}
                </h2>
                <p className="text-xs text-app-secondary-text">
                  {organ.hierarchy[organ.hierarchy.length - 2]?.label[locale]} →{' '}
                  {organ.hierarchy[organ.hierarchy.length - 1]?.label[locale]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCellularModalOpen(false)}
                aria-label={locale === 'uz' ? 'Yopish' : 'Close'}
                className="p-1.5 rounded bg-app-surface border border-app-border text-app-text hover:border-app-border-active"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <SafeImage
                src={ASSETS.cellularInsulin}
                alt="Cellular insulin receptor view"
                className="w-full h-40 object-cover rounded border border-app-border"
              />
              <SafeImage
                src={ASSETS.molecularDna}
                alt="Molecular DNA visualization"
                className="w-full h-40 object-cover rounded border border-app-border"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {organ.cellularFacts.map((fact) => (
                <div
                  key={fact.keyProtein}
                  className="p-3 rounded bg-app-surface border border-app-border/60 flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-headline text-xs font-semibold text-app-text">
                      {fact.title[locale]}
                    </span>
                    <span className="font-mono text-[11px] text-cyan-accent">
                      {fact.keyProtein}
                    </span>
                  </div>
                  <p className="text-xs text-app-text-muted leading-relaxed">
                    {fact.body[locale]}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-app-border/60">
              <button
                type="button"
                onClick={() => {
                  setCellularModalOpen(false);
                  onOpenSearch();
                }}
                className="px-3.5 py-1.5 rounded bg-app-surface border border-app-border text-xs font-semibold text-app-text hover:border-app-border-active"
              >
                {locale === 'uz' ? 'Biologik daraxtda ochish' : 'Open Pathway Graph'}
              </button>
              <button
                type="button"
                onClick={() => setCellularModalOpen(false)}
                className="px-3.5 py-1.5 rounded bg-electric-blue text-[#060E1F] text-xs font-semibold"
              >
                {locale === 'uz' ? 'Yopish' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
