import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  FlaskConical,
  Hash,
  Layers,
  Tag,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  FN_TAGS,
  LEVELS,
  TRACK_CIRCUITS,
  TRACK_SECTIONS,
  circuitsInLevel,
  circuitsInSection,
  circuitsWithTag,
  getTrackCircuit,
  getTrackSection,
  sectionTopTags,
  type LevelKey,
  type TrackCircuit,
  type TrackKey,
} from '../data/tracks';
import { useProfile } from '../lib/progress';

const LEVEL_STYLE: Record<LevelKey, { badge: string; bar: string }> = {
  beginner: { badge: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300', bar: '#34d399' },
  intermediate: { badge: 'border-sky-500/35 bg-sky-500/10 text-sky-300', bar: '#38bdf8' },
  advanced: { badge: 'border-orange-500/35 bg-orange-500/10 text-orange-300', bar: '#fb923c' },
};

const levelLabel = (l: LevelKey) => LEVELS.find((x) => x.key === l)?.label ?? l;

function TagChip({ tag, active, onClick }: { tag: string; active?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
        active
          ? 'border-brand/60 bg-brand/15 text-brand-soft'
          : 'border-line bg-ink/70 text-slate-400 hover:border-brand/50 hover:text-brand-soft'
      }`}
    >
      <Hash size={9} />
      {tag}
    </button>
  );
}

function CircuitRow({
  c,
  opened,
  onOpen,
  onTag,
  showSection,
}: {
  c: TrackCircuit;
  opened: boolean;
  onOpen: () => void;
  onTag: (t: string) => void;
  showSection?: boolean;
}) {
  const sec = getTrackSection(c.section);
  return (
    <article
      onClick={onOpen}
      className="group cursor-pointer rounded-xl border border-line/80 bg-ink/60 p-3.5 transition hover:border-brand/50 hover:bg-panel2/60"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {showSection && (
              <span
                className="rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider"
                style={{ color: sec.accent, borderColor: `${sec.accent}55`, background: `${sec.accent}14` }}
              >
                {sec.shortTitle}
              </span>
            )}
            <span className={`rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${LEVEL_STYLE[c.level].badge}`}>
              {levelLabel(c.level)}
            </span>
            {opened && (
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-300">
                <CheckCircle2 size={10} /> OPENED
              </span>
            )}
          </div>
          <h3 className="mt-1.5 font-display text-[15px] font-bold leading-snug text-white group-hover:text-brand-soft">{c.title}</h3>
        </div>
        <ChevronRight size={16} className="mt-1 flex-none text-slate-600 transition group-hover:translate-x-0.5 group-hover:text-brand" />
      </div>
      <p className="mt-1 text-xs leading-relaxed text-slate-400">{c.short}</p>
      <div className="mt-2 flex flex-wrap gap-1">
        {c.fnTags.map((t) => (
          <TagChip key={t} tag={t} onClick={() => onTag(t)} />
        ))}
      </div>
      <div className="mt-2 font-mono text-[10px] text-slate-500">{c.spec}</div>
    </article>
  );
}

export function Tracks({
  onOpenCircuit,
  onOpenStudio,
  onOpenExamples,
}: {
  onOpenCircuit: (c: TrackCircuit) => void;
  onOpenStudio: () => void;
  onOpenExamples: () => void;
}) {
  const profile = useProfile();
  const opened = useMemo(() => new Set(profile.trackOpened ?? []), [profile.trackOpened]);
  const [sectionKey, setSectionKey] = useState<TrackKey | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  const detail = detailId ? getTrackCircuit(detailId) : undefined;

  const goOverview = () => { setSectionKey(null); setTag(null); };
  const openTag = (t: string) => { setTag(t); setSectionKey(null); setDetailId(null); };
  const openSection = (k: TrackKey) => { setSectionKey(k); setTag(null); setDetailId(null); };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [sectionKey, tag]);

  useEffect(() => {
    if (!detail) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDetailId(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detail]);

  /* ------------------------------ tag page ------------------------------ */
  if (tag) {
    const info = FN_TAGS.find((t) => t.tag === tag);
    const list = circuitsWithTag(tag);
    return (
      <main className="mx-auto max-w-[1240px] px-4 pb-16 pt-5 sm:px-6 lg:px-8">
        <button type="button" onClick={goOverview} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white">
          <ArrowLeft size={15} /> All tracks
        </button>
        <header className="mt-4 rounded-3xl border border-line bg-[radial-gradient(circle_at_88%_10%,rgba(255,122,26,0.18),transparent_48%),linear-gradient(150deg,#111b2a,#0a111b)] p-5 sm:p-7">
          <span className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-brand"><Hash size={13} /> FUNCTION TAG · SHARED DETAIL PAGE</span>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            <span className="text-gradient-orange">#{tag}</span> <span className="text-slate-300">· {info?.label ?? tag}</span>
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-400">{info?.hint ?? `Circuits that use ${tag.replace(/-/g, ' ')}.`}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">Appears in</span>
            {(info?.sections ?? []).map((k) => {
              const sec = getTrackSection(k);
              return (
                <button key={k} type="button" onClick={() => openSection(k)} className="rounded-lg border px-2.5 py-1 font-mono text-[10px] font-bold transition hover:brightness-125" style={{ color: sec.accent, borderColor: `${sec.accent}55`, background: `${sec.accent}14` }}>
                  {sec.shortTitle}
                </button>
              );
            })}
            <span className="ml-auto font-mono text-[11px] text-slate-400">{list.length} circuit{list.length === 1 ? '' : 's'}</span>
          </div>
        </header>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {list.map((c) => (
            <CircuitRow key={c.id} c={c} opened={opened.has(c.id)} onOpen={() => setDetailId(c.id)} onTag={openTag} showSection />
          ))}
        </div>
        {detail && <CircuitModal c={detail} opened={opened.has(detail.id)} onClose={() => setDetailId(null)} onOpenCircuit={onOpenCircuit} onTag={openTag} onOpenSection={openSection} />}
      </main>
    );
  }

  /* ---------------------------- section page ---------------------------- */
  if (sectionKey) {
    const sec = getTrackSection(sectionKey);
    const all = circuitsInSection(sectionKey);
    const secOpened = all.filter((c) => opened.has(c.id)).length;
    const tags = sectionTopTags(sectionKey);
    return (
      <main className="mx-auto max-w-[1500px] px-4 pb-16 pt-5 sm:px-6 lg:px-8">
        <button type="button" onClick={goOverview} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white">
          <ArrowLeft size={15} /> All tracks
        </button>
        <header className="mt-4 overflow-hidden rounded-3xl border border-line bg-panel/80 p-5 sm:p-7" style={{ background: `radial-gradient(circle at 90% 0%, ${sec.accent}22, transparent 45%), linear-gradient(150deg,#111b2a,#0a111b)` }}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 max-w-3xl">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: sec.accent }}>{sec.eyebrow}</span>
              <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">{sec.title}</h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{sec.description}</p>
              <p className="mt-3 rounded-xl border border-line/80 bg-ink/50 px-3 py-2 text-xs leading-relaxed text-slate-400">
                <b className="text-slate-200">Cross-section link:</b> {sec.crossNote}
              </p>
            </div>
            <div className="flex flex-none items-center gap-3">
              <div className="rounded-2xl border border-line bg-ink/60 px-4 py-3 text-center">
                <b className="block font-mono text-2xl text-white">{secOpened}<span className="text-sm text-slate-500">/{all.length}</span></b>
                <span className="font-mono text-[9px] uppercase tracking-wider text-slate-500">circuits opened</span>
              </div>
              <button type="button" onClick={onOpenStudio} className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:border-brand/50">
                <Wrench size={14} /> Blank studio
              </button>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500"><Tag size={11} /> Function tags in this section</span>
            {tags.slice(0, 14).map((t) => <TagChip key={t.tag} tag={`${t.tag} · ${t.count}`} onClick={() => openTag(t.tag)} />)}
          </div>
        </header>

        <div className="mt-5 grid gap-4 xl:grid-cols-3">
          {LEVELS.map((lv) => {
            const items = circuitsInLevel(sectionKey, lv.key);
            const done = items.filter((c) => opened.has(c.id)).length;
            return (
              <section key={lv.key} className="flex flex-col rounded-2xl border border-line bg-panel/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className={`inline-block rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${LEVEL_STYLE[lv.key].badge}`}>{lv.label}</span>
                    <p className="mt-1 text-[11px] text-slate-500">{lv.hint}</p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">{done}/{items.length}</span>
                </div>
                <span className="mt-2 block h-1 overflow-hidden rounded-full bg-white/[0.06]"><i className="block h-full rounded-full" style={{ width: `${items.length ? (done / items.length) * 100 : 0}%`, background: LEVEL_STYLE[lv.key].bar }} /></span>

                <div className="mt-4 rounded-xl border border-line/70 bg-ink/40 p-3">
                  <span className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-slate-500">Topics to learn</span>
                  <ul className="mt-2 space-y-1.5">
                    {sec.levels[lv.key].topics.map((t) => (
                      <li key={t} className="flex gap-2 text-[11.5px] leading-snug text-slate-300">
                        <span className="mt-1.5 h-1 w-1 flex-none rounded-full" style={{ background: sec.accent }} />
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 flex flex-col gap-2.5">
                  <span className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-slate-500">Built-in circuits · {items.length}</span>
                  {items.map((c) => (
                    <CircuitRow key={c.id} c={c} opened={opened.has(c.id)} onOpen={() => setDetailId(c.id)} onTag={openTag} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        {detail && <CircuitModal c={detail} opened={opened.has(detail.id)} onClose={() => setDetailId(null)} onOpenCircuit={onOpenCircuit} onTag={openTag} onOpenSection={openSection} />}
      </main>
    );
  }

  /* ------------------------------ overview ------------------------------ */
  const totalOpened = TRACK_CIRCUITS.filter((c) => opened.has(c.id)).length;
  const totalTopics = TRACK_SECTIONS.reduce((n, s) => n + LEVELS.reduce((m, l) => m + s.levels[l.key].topics.length, 0), 0);
  return (
    <main className="mx-auto max-w-[1500px] px-4 pb-16 pt-5 sm:px-6 lg:px-8">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-brand">LEARNING TRACKS · BUILT-IN CURRICULUM</span>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">Seven sections. Three levels. One function-tag index.</h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-400">
            Every section runs from Beginner to Intermediate to Advanced. Circuits are tagged by function, not category — so the same part or circuit links to the same detail page from every section it belongs to.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onOpenExamples} className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-brand/50"><BookOpen size={14} /> Motor control examples</button>
          <button type="button" onClick={onOpenStudio} className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-bold text-[#1a0d02] hover:bg-brand-soft"><Wrench size={14} /> Open Circuit Studio</button>
        </div>
      </header>

      <section className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { icon: <Layers size={17} />, value: String(TRACK_SECTIONS.length), label: 'Sections', sub: 'Beginner → Advanced' },
          { icon: <Zap size={17} />, value: String(TRACK_CIRCUITS.length), label: 'Built-in circuits', sub: `${totalTopics} topics covered` },
          { icon: <Hash size={17} />, value: String(FN_TAGS.length), label: 'Function tags', sub: 'Shared detail pages' },
          { icon: <CheckCircle2 size={17} />, value: `${totalOpened}/${TRACK_CIRCUITS.length}`, label: 'Opened in studio', sub: `${profile.trackOpened?.length ? Math.round((totalOpened / TRACK_CIRCUITS.length) * 100) : 0}% of tracks` },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-line bg-panel/80 p-4">
            <span className="inline-grid h-9 w-9 place-items-center rounded-xl border border-brand/30 bg-brand/10 text-brand-soft">{s.icon}</span>
            <b className="mt-3 block font-display text-2xl font-bold leading-none text-white">{s.value}</b>
            <span className="mt-1 block text-xs font-semibold text-slate-300">{s.label}</span>
            <small className="mt-0.5 block truncate text-[10px] text-slate-500">{s.sub}</small>
          </div>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {TRACK_SECTIONS.map((sec, idx) => {
          const items = circuitsInSection(sec.key);
          const done = items.filter((c) => opened.has(c.id)).length;
          return (
            <section key={sec.key} className="flex flex-col overflow-hidden rounded-3xl border border-line bg-panel/80 shadow-card">
              <button type="button" onClick={() => openSection(sec.key)} className="group block w-full p-5 text-left" style={{ background: `radial-gradient(circle at 92% 0%, ${sec.accent}20, transparent 48%)` }}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: sec.accent }}>{sec.eyebrow}</span>
                    <h2 className="mt-1 font-display text-xl font-bold text-white group-hover:text-brand-soft sm:text-2xl">{idx + 1}. {sec.title}</h2>
                  </div>
                  <span className="grid h-10 w-10 flex-none place-items-center rounded-xl border font-mono text-sm font-extrabold" style={{ color: sec.accent, borderColor: `${sec.accent}55`, background: `${sec.accent}14` }}>
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{sec.description}</p>
              </button>

              <div className="grid flex-1 grid-cols-3 gap-2 border-t border-line px-5 py-4">
                {LEVELS.map((lv) => {
                  const li = items.filter((c) => c.level === lv.key);
                  return (
                    <button key={lv.key} type="button" onClick={() => openSection(sec.key)} className="rounded-xl border border-line/70 bg-ink/50 p-2.5 text-left transition hover:border-brand/40">
                      <span className="block font-mono text-[9px] font-bold uppercase tracking-wider" style={{ color: LEVEL_STYLE[lv.key].bar }}>{lv.label}</span>
                      <b className="mt-0.5 block font-mono text-lg leading-none text-white">{li.length}</b>
                      <span className="mt-1 block text-[10px] leading-snug text-slate-500">{sec.levels[lv.key].topics[0]}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 border-t border-line bg-ink/40 px-5 py-3">
                {sectionTopTags(sec.key).slice(0, 5).map((t) => <TagChip key={t.tag} tag={t.tag} onClick={() => openTag(t.tag)} />)}
                <button type="button" onClick={() => openSection(sec.key)} className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-brand hover:text-brand-soft">
                  {done}/{items.length} opened · View section <ArrowRight size={13} />
                </button>
              </div>
            </section>
          );
        })}
      </div>

      <section className="mt-6 rounded-3xl border border-line bg-panel/80 p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-brand"><Hash size={13} /> COMPONENT-FUNCTION TAG INDEX</span>
            <h2 className="mt-1 font-display text-xl font-bold text-white sm:text-2xl">Browse by function, not by category</h2>
            <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-400">
              Analog electronics and sensors overlap at #amplifier and #filter. Combinational/sequential logic and PLC overlap at #logic-gate, #latch and #counter. Measurement runs through every section as #adc, #daq and #pid. Click a tag to see every circuit that uses it.
            </p>
          </div>
          <span className="font-mono text-[11px] text-slate-500">{FN_TAGS.length} tags · {TRACK_CIRCUITS.length} circuits</span>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {FN_TAGS.map((t) => (
            <button key={t.tag} type="button" onClick={() => openTag(t.tag)} className="group flex items-start gap-3 rounded-xl border border-line/70 bg-ink/50 p-3 text-left transition hover:border-brand/50">
              <span className="grid h-8 w-8 flex-none place-items-center rounded-lg border border-line bg-panel text-brand-soft"><Hash size={14} /></span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <b className="truncate font-mono text-xs text-slate-100 group-hover:text-brand-soft">{t.tag}</b>
                  <small className="flex-none font-mono text-[10px] text-slate-500">{t.count}</small>
                </span>
                <span className="mt-0.5 block text-[11px] leading-snug text-slate-400">{t.hint}</span>
                <span className="mt-1.5 flex flex-wrap gap-1">
                  {t.sections.map((k) => {
                    const s = getTrackSection(k);
                    return <i key={k} className="not-italic rounded border px-1.5 py-px font-mono text-[9px] font-semibold" style={{ color: s.accent, borderColor: `${s.accent}44` }}>{s.shortTitle}</i>;
                  })}
                </span>
              </span>
            </button>
          ))}
        </div>
      </section>

      {detail && <CircuitModal c={detail} opened={opened.has(detail.id)} onClose={() => setDetailId(null)} onOpenCircuit={onOpenCircuit} onTag={openTag} onOpenSection={openSection} />}
    </main>
  );
}

function CircuitModal({
  c,
  opened,
  onClose,
  onOpenCircuit,
  onTag,
  onOpenSection,
}: {
  c: TrackCircuit;
  opened: boolean;
  onClose: () => void;
  onOpenCircuit: (c: TrackCircuit) => void;
  onTag: (t: string) => void;
  onOpenSection: (k: TrackKey) => void;
}) {
  const sec = getTrackSection(c.section);
  const related = TRACK_CIRCUITS.filter((o) => o.id !== c.id && o.fnTags.some((t) => c.fnTags.includes(t))).slice(0, 4);
  return (
    <div className="fixed inset-0 z-[95] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={`${c.title} details`} onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl border border-line bg-[#0b131f] shadow-2xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-[#0b131f]/95 px-5 py-3 backdrop-blur">
          <div className="flex min-w-0 items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: sec.accent }}>
            <FlaskConical size={14} /> <span className="truncate">{sec.title}</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close circuit details" className="grid h-8 w-8 flex-none place-items-center rounded-lg border border-line text-slate-400 hover:border-brand/50 hover:text-white"><X size={16} /></button>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" onClick={() => { onClose(); onOpenSection(c.section); }} className="rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider" style={{ color: sec.accent, borderColor: `${sec.accent}55`, background: `${sec.accent}14` }}>
              {sec.shortTitle}
            </button>
            <span className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${LEVEL_STYLE[c.level].badge}`}>{levelLabel(c.level)}</span>
            <span className="rounded-md border border-line bg-ink px-2 py-0.5 font-mono text-[10px] text-slate-400">{c.id.toUpperCase()}</span>
            {opened && <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300"><CheckCircle2 size={11} /> OPENED IN STUDIO</span>}
          </div>

          <h2 className="mt-3 font-display text-2xl font-bold leading-tight text-white sm:text-3xl">{c.title}</h2>
          <p className="mt-1 font-mono text-xs text-brand-soft">{c.spec}</p>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">{c.principle}</p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <section className="rounded-2xl border border-line bg-panel/70 p-4">
              <h3 className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">What to watch</h3>
              <ul className="mt-2 space-y-2">
                {c.watch.map((w) => (
                  <li key={w} className="flex gap-2 text-xs leading-relaxed text-slate-300">
                    <span className="mt-1.5 h-1.5 w-1.5 flex-none rounded-full bg-brand" />
                    {w}
                  </li>
                ))}
              </ul>
            </section>
            <section className="rounded-2xl border border-line bg-panel/70 p-4">
              <h3 className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Topics covered</h3>
              <ul className="mt-2 space-y-1.5">
                {c.topics.map((t) => (
                  <li key={t} className="flex gap-2 text-xs leading-snug text-slate-300">
                    <span className="mt-1.5 h-1 w-1 flex-none rounded-full" style={{ background: sec.accent }} />
                    {t}
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="mt-4">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Function tags · click to see all circuits with the same function</span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {c.fnTags.map((t) => <TagChip key={t} tag={t} onClick={() => { onClose(); onTag(t); }} />)}
            </div>
          </div>

          {related.length > 0 && (
            <div className="mt-4">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Related across sections</span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {related.map((r) => {
                  const rs = getTrackSection(r.section);
                  return (
                    <span key={r.id} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-ink/60 px-2.5 py-1.5 text-[11px] text-slate-300">
                      <i className="not-italic font-mono text-[9px] font-bold" style={{ color: rs.accent }}>{rs.shortTitle}</i>
                      {r.title}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" onClick={() => onOpenCircuit(c)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-[#1a0d02] transition hover:bg-brand-soft">
              <Wrench size={15} /> Open in Circuit Studio <ArrowRight size={15} />
            </button>
            <button type="button" onClick={onClose} className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-slate-300 hover:border-slate-600 hover:text-white">Close</button>
          </div>
        </div>
      </div>
    </div>
  );
}
