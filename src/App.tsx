import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { BookOpen, ChevronRight, FolderOpen, Gauge, Home, Layers, LogIn, Menu, Plus, Wrench, X, Zap } from 'lucide-react';
import { Landing } from './components/Landing';
import { Dashboard } from './components/Dashboard';
import { Examples } from './components/Examples';
import { Tracks } from './components/Tracks';
import { TRACK_CIRCUITS, type TrackCircuit } from './data/tracks';
import { MyProjects } from './components/MyProjects';
import { Workbench, type EditorLoad } from './workbench/Workbench';
import { CIRCUITS, type Circuit } from './data/circuits';
import { useCloudUser } from './lib/cloud';
import { addSimSeconds, getProfile, mergeProfileName, recordOpen, recordTrackOpen, syncProfileFromCloud, useProfile } from './lib/progress';
import { syncProjectsFromCloud, useProjects, type SavedProject } from './lib/projects';
import type { ScreenKey } from './lib/nav';

const NAV_ITEMS: { id: ScreenKey; label: string; icon: typeof Home }[] = [
  { id: 'overview', label: 'Home', icon: Home },
  { id: 'dashboard', label: 'Dashboard', icon: Gauge },
  { id: 'editor', label: 'Circuit Studio', icon: Wrench },
  { id: 'tracks', label: 'Learning Tracks', icon: Layers },
  { id: 'examples', label: 'Examples', icon: BookOpen },
  { id: 'projects', label: 'My Projects', icon: FolderOpen },
];

let loadSeq = 0;
const nextLoadId = () => `load-${++loadSeq}`;

export default function App() {
  const [screen, setScreen] = useState<ScreenKey>('overview');
  const [prevScreen, setPrevScreen] = useState<ScreenKey>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [editorLoad, setEditorLoad] = useState<EditorLoad>({ id: nextLoadId(), kind: 'blank' });
  const contentRef = useRef<HTMLDivElement | null>(null);
  const cloud = useCloudUser();
  const profile = useProfile();
  const projects = useProjects();

  useEffect(() => {
    if (cloud.user && !cloud.blocked) {
      void syncProfileFromCloud();
      void syncProjectsFromCloud();
      if (cloud.user.name) mergeProfileName(cloud.user.name);
    }
  }, [cloud.user, cloud.blocked]);

  useEffect(() => {
    if (screen !== 'editor') return;
    const timer = window.setInterval(() => addSimSeconds(5), 5000);
    return () => window.clearInterval(timer);
  }, [screen]);

  useEffect(() => {
    if (prevScreen === screen) return;
    setPrevScreen(screen);
    const el = contentRef.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.fromTo(el, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out', clearProps: 'transform,opacity' });
  }, [screen, prevScreen]);

  const navigate = (next: ScreenKey) => {
    setScreen(next);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEditorBlank = () => {
    setEditorLoad({ id: nextLoadId(), kind: 'blank' });
    navigate('editor');
  };

  const openExample = (circuit: Circuit) => {
    recordOpen(circuit.id, circuit.title);
    setEditorLoad({ id: nextLoadId(), kind: 'example', title: circuit.title, exampleKind: circuit.kind, note: circuit.short });
    navigate('editor');
  };

  const openTrackCircuit = (circuit: TrackCircuit) => {
    recordTrackOpen(circuit.id, circuit.title);
    setEditorLoad({ id: nextLoadId(), kind: 'example', title: circuit.title, exampleKind: circuit.kind, note: circuit.short });
    navigate('editor');
  };

  const openProject = (p: SavedProject) => {
    setEditorLoad({ id: nextLoadId(), kind: 'project', project: p.project, settings: p.settings, name: p.name, projectId: p.id });
    navigate('editor');
  };

  const onNavClick = (id: ScreenKey) => {
    if (id === 'editor') {
      // The editor opens blank unless an example or project was chosen.
      openEditorBlank();
      return;
    }
    navigate(id);
  };

  const crumb = (() => {
    if (screen === 'overview') return 'Home';
    if (screen === 'dashboard') return 'Dashboard';
    if (screen === 'editor') return 'Circuit Studio';
    if (screen === 'tracks') return 'Learning Tracks';
    if (screen === 'examples') return 'Examples';
    return 'My Projects';
  })();

  const isEditor = screen === 'editor';

  return (
    <div className={`app ${isEditor ? 'app-editor' : ''}`}>
      {!isEditor && (
        <>
          <div className={`sidebar-overlay ${sidebarOpen ? 'show' : ''}`} onClick={() => setSidebarOpen(false)} />
          <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Main navigation">
            <div className="brand flex items-center gap-2.5 px-4 pb-3 pt-4">
              <span className="brand-mark grid h-10 w-10 flex-none place-items-center rounded-xl bg-gradient-to-br from-[#ffb066] to-[#ff5a1f] text-[#1a0d02] shadow-[0_8px_20px_-8px_rgba(255,122,26,0.85)]"><Zap size={21} strokeWidth={2.6} fill="currentColor" /></span>
              <div>
                <div className="brand-name font-display text-[17px] font-bold leading-none tracking-tight text-white">VOLTLAB <span className="text-brand">SIM</span></div>
                <div className="brand-sub mt-1 text-[9px] font-semibold uppercase tracking-[0.1em] text-slate-500">Motor control studio</div>
              </div>
              <button type="button" className="icon-btn sidebar-close ml-auto h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-panel2 hover:text-white" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><X size={18} /></button>
            </div>

            <nav className="px-2.5 pb-2" aria-label="Workspace">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = screen === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`nav-overview ${active ? 'active' : ''} my-0.5 flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2.5 text-left text-xs font-semibold transition ${active ? 'border-brand/35 bg-brand/[0.12] text-brand-soft' : 'border-transparent text-slate-400 hover:bg-panel2 hover:text-white'}`}
                    onClick={() => onNavClick(item.id)}
                  >
                    <Icon size={15} />
                    <span className="flex-1">{item.label}</span>
                    {item.id === 'tracks' && <span className="rounded-md bg-panel2 px-1.5 py-0.5 font-mono text-[8px] font-bold text-slate-500">{TRACK_CIRCUITS.length}</span>}
                    {item.id === 'examples' && <span className="rounded-md bg-panel2 px-1.5 py-0.5 font-mono text-[8px] font-bold text-slate-500">{CIRCUITS.length}</span>}
                    {item.id === 'projects' && <span className="rounded-md bg-panel2 px-1.5 py-0.5 font-mono text-[8px] font-bold text-slate-500">{projects.length}</span>}
                  </button>
                );
              })}
            </nav>

            <div className="side-scroll flex-1 overflow-y-auto px-2.5 pb-3">
              <div className="mb-3 rounded-xl border border-line bg-panel/70 p-3">
                <span className="flex items-center gap-1.5 font-mono text-[8.5px] font-bold tracking-[0.1em] text-brand"><Wrench size={12} /> START IN THE EDITOR</span>
                <p className="mb-2 mt-1.5 text-[10.5px] leading-relaxed text-slate-400">Circuit Studio opens empty. Add parts from the library inside it, or load an example.</p>
                <div className="flex flex-col gap-1.5">
                  <button type="button" onClick={openEditorBlank} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand px-2.5 py-2 text-[10.5px] font-bold text-[#1a0d02] hover:bg-brand-soft"><Plus size={13} /> Blank project</button>
                  <button type="button" onClick={() => navigate('examples')} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-line px-2.5 py-2 text-[10.5px] font-semibold text-slate-300 hover:border-brand/45 hover:text-white"><BookOpen size={13} /> Open an example</button>
                </div>
              </div>

              {projects.length > 0 && (
                <div className="mb-3">
                  <div className="flex items-center justify-between px-1.5 pb-1 pt-1">
                    <span className="font-mono text-[8.5px] font-extrabold tracking-[0.1em] text-slate-500">RECENT PROJECTS</span>
                    <button type="button" onClick={() => navigate('projects')} className="text-[9px] font-semibold text-brand hover:text-brand-soft">View all</button>
                  </div>
                  {projects.slice(0, 4).map((p) => (
                    <button key={p.id} type="button" onClick={() => openProject(p)} className="my-px flex w-full items-center gap-2 rounded-lg border border-transparent px-1.5 py-1.5 text-left text-[11px] text-slate-400 transition hover:bg-panel2 hover:text-white">
                      <Wrench size={12} className="flex-none text-brand/70" />
                      <span className="flex-1 truncate">{p.name}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="rounded-xl border border-line bg-panel/50 p-3">
                <span className="font-mono text-[8.5px] font-bold tracking-[0.1em] text-slate-500">EDITOR TIPS</span>
                <ul className="mt-2 space-y-1.5 text-[10px] leading-relaxed text-slate-400">
                  <li><b className="text-slate-300">Properties:</b> tap any part to edit its values.</li>
                  <li><b className="text-slate-300">Wires:</b> tap terminal A, then terminal B.</li>
                  <li><b className="text-slate-300">Zoom:</b> wheel or pinch, 20% to 440%.</li>
                  <li><b className="text-slate-300">Instruments:</b> add a meter from the library and wire its probe terminals.</li>
                </ul>
              </div>
            </div>

            <div className="mx-2.5 mb-3 rounded-xl border border-line bg-panel/70 px-3 py-2.5">
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span className="font-mono">{profile.completed.length + (profile.trackOpened?.length ?? 0)}/{CIRCUITS.length + TRACK_CIRCUITS.length} circuits opened</span>
                <span className="font-mono text-brand">{getProfile().xp} XP</span>
              </div>
              <span className="mt-2 block h-1 overflow-hidden rounded-full bg-white/[0.06]"><i className="block h-full rounded-full bg-brand" style={{ width: `${((profile.completed.length + (profile.trackOpened?.length ?? 0)) / (CIRCUITS.length + TRACK_CIRCUITS.length)) * 100}%` }} /></span>
            </div>
          </aside>
        </>
      )}

      <div className={`main ${isEditor ? '!ml-0' : ''}`}>
        {!isEditor && (
          <header className="topbar sticky top-0 z-40 flex h-[58px] items-center justify-between gap-3 border-b border-line bg-ink/85 px-4 backdrop-blur-xl sm:px-6">
            <div className="topbar-left flex min-w-0 items-center gap-2">
              <button type="button" className="menu-btn icon-btn h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-panel2 hover:text-white" onClick={() => setSidebarOpen(true)} aria-label="Open menu"><Menu size={19} /></button>
              <nav className="crumbs flex min-w-0 items-center gap-1.5 overflow-hidden whitespace-nowrap text-[11.5px] text-slate-500" aria-label="Breadcrumb">
                <span>Workspace</span>
                <ChevronRight size={13} />
                <b className="truncate font-semibold text-slate-200">{crumb}</b>
              </nav>
            </div>
            <div className="topbar-right flex flex-none items-center gap-2">
              <span className="engine-pill hidden items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/[0.07] px-2.5 py-1 font-mono text-[8.5px] font-bold tracking-[0.08em] text-emerald-300 sm:inline-flex"><i className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> SIM ENGINE ONLINE</span>
              {cloud.available && !cloud.user ? (
                <a href="/auth/freebuff/signin?returnTo=/" className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-[11px] font-bold text-[#1a0d02] hover:bg-brand-soft"><LogIn size={13} /> Sign in</a>
              ) : (
                <button type="button" onClick={() => navigate('dashboard')} className="flex items-center gap-2 rounded-xl border border-line bg-panel py-1.5 pl-1.5 pr-2.5 text-left transition hover:border-brand/45" title="Open my dashboard">
                  {cloud.user?.picture ? (
                    <img src={cloud.user.picture} alt="" className="h-7 w-7 rounded-lg border border-brand/40 object-cover" />
                  ) : (
                    <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand/15 font-mono text-[11px] font-bold text-brand-soft">{(cloud.user?.name || 'E').slice(0, 1).toUpperCase()}</span>
                  )}
                  <span className="hidden leading-tight sm:block">
                    <span className="block max-w-[110px] truncate text-[11px] font-semibold text-slate-200">{cloud.user?.name || 'Engineer'}</span>
                    <span className="block font-mono text-[8px] uppercase tracking-wider text-slate-500">My workspace</span>
                  </span>
                </button>
              )}
            </div>
          </header>
        )}

        <div ref={contentRef}>
          {screen === 'overview' && (
            <Landing onOpenEditor={openEditorBlank} onOpenExamples={() => navigate('examples')} onOpenProjects={() => navigate('projects')} />
          )}
          {screen === 'dashboard' && (
            <Dashboard cloud={cloud} onOpenEditor={openEditorBlank} onOpenProject={openProject} onOpenExamples={() => navigate('examples')} onOpenProjects={() => navigate('projects')} />
          )}
          {screen === 'tracks' && <Tracks onOpenCircuit={openTrackCircuit} onOpenStudio={openEditorBlank} onOpenExamples={() => navigate('examples')} />}
          {screen === 'examples' && <Examples onOpenExample={openExample} />}
          {screen === 'projects' && <MyProjects onOpenProject={openProject} onNewProject={openEditorBlank} onOpenExamples={() => navigate('examples')} />}
          {screen === 'editor' && (
            <Workbench
              key={editorLoad.id}
              loadRequest={editorLoad}
              onBack={() => navigate('dashboard')}
              onOpenExamples={() => navigate('examples')}
              onOpenProjects={() => navigate('projects')}
            />
          )}
        </div>
      </div>
    </div>
  );
}
