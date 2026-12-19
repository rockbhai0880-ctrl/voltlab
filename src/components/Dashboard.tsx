import { useMemo } from 'react';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend } from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { Award, BookOpen, CheckCircle2, Clock, Flame, FolderOpen, LogIn, LogOut, ShieldCheck, Sparkles, Star, Wrench, Zap } from 'lucide-react';
import { CIRCUITS, GROUPS, type GroupKey } from '../data/circuits';
import { levelFor, levelProgress, useProfile } from '../lib/progress';
import { useProjects, type SavedProject } from '../lib/projects';
import type { CloudState } from '../lib/cloud';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);
const GROUP_ACCENT: Record<GroupKey, string> = { A: '#2dd4bf', B: '#fb923c', C: '#a78bfa', D: '#38bdf8', E: '#f472b6', F: '#facc15' };

function fmtTime(sec: number) {
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}
function relTime(at: number) {
  const m = Math.floor(Math.max(0, Date.now() - at) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export function Dashboard({
  cloud,
  onOpenEditor,
  onOpenProject,
  onOpenExamples,
  onOpenProjects,
}: {
  cloud: CloudState;
  onOpenEditor: () => void;
  onOpenProject: (p: SavedProject) => void;
  onOpenExamples: () => void;
  onOpenProjects: () => void;
}) {
  const profile = useProfile();
  const projects = useProjects();
  const total = CIRCUITS.length;
  const done = profile.completed.length;
  const pct = Math.round((done / total) * 100);
  const level = levelFor(profile.xp);
  const xpInLevel = levelProgress(profile.xp);
  const displayName = cloud.user?.name?.split(' ')[0] || profile.name || 'Engineer';

  const groupStats = useMemo(() => GROUPS.map((g) => {
    const items = CIRCUITS.filter((c) => c.group === g.key);
    const completed = items.filter((c) => profile.completed.includes(c.id)).length;
    return { ...g, total: items.length, completed, pct: Math.round((completed / items.length) * 100) };
  }), [profile.completed]);

  const doughnutData = {
    labels: ['Completed', 'Remaining'],
    datasets: [{ data: [done, Math.max(0, total - done)], backgroundColor: ['#ff7a1a', 'rgba(148,163,184,0.14)'], borderWidth: 0, cutout: '78%' }],
  };
  const barData = {
    labels: groupStats.map((g) => g.key),
    datasets: [{ label: 'Completed', data: groupStats.map((g) => g.completed), backgroundColor: groupStats.map((g) => GROUP_ACCENT[g.key]), borderRadius: 6, barPercentage: 0.6 }],
  };
  const barOptions = {
    responsive: true, maintainAspectRatio: false, animation: false as const,
    plugins: { legend: { display: false }, tooltip: { backgroundColor: '#0b131f', borderColor: '#1c2a3d', borderWidth: 1 } },
    scales: {
      x: { ticks: { color: '#94a3b8', font: { size: 11, weight: 700 as const } }, grid: { display: false } },
      y: { beginAtZero: true, suggestedMax: 5, ticks: { color: '#64748b', font: { size: 10 }, stepSize: 1 }, grid: { color: 'rgba(148,163,184,0.08)' } },
    },
  };
  const activity = profile.activity.slice(0, 8);

  return (
    <main className="mx-auto max-w-[1500px] px-4 pb-16 pt-5 sm:px-6 lg:px-8">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-brand">DASHBOARD · MY WORKSPACE</span>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">Welcome back, {displayName}.</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">Progress, saved projects and recent activity. Data stays on this device and syncs to your owner account when signed in.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onOpenExamples} className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-brand/50"><BookOpen size={14} /> Examples</button>
          <button type="button" onClick={onOpenEditor} className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-bold text-[#1a0d02] hover:bg-brand-soft"><Wrench size={14} /> New project</button>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <section className="relative overflow-hidden rounded-3xl border border-line bg-[radial-gradient(circle_at_85%_10%,rgba(255,122,26,0.2),transparent_45%),linear-gradient(150deg,#111b2a,#0a111b)] p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-brand"><Zap size={13} /> EXAMPLES COMPLETED</span>
            <span className="rounded-full border border-brand/35 bg-brand/10 px-2.5 py-1 font-mono text-[10px] font-bold text-brand-soft">Level {level} · {xpInLevel}/300 XP</span>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-6">
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-3xl font-bold leading-tight text-white sm:text-4xl"><span className="text-gradient-orange">{done}</span> of {total} examples opened</h2>
              <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/[0.06]"><div className="h-full rounded-full bg-gradient-to-r from-[#ffb066] via-[#ff7a1a] to-[#ff5a1f] transition-all duration-700" style={{ width: `${pct}%` }} /></div>
              <p className="mt-2 text-xs text-slate-400">{pct}% complete · {projects.length} saved project{projects.length === 1 ? '' : 's'}.</p>
            </div>
            <div className="relative h-32 w-32 flex-none">
              <Doughnut data={doughnutData} options={{ responsive: true, maintainAspectRatio: false, animation: false, cutout: '78%', plugins: { legend: { display: false }, tooltip: { enabled: false } } }} />
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center"><div><b className="font-mono text-2xl text-white">{pct}%</b><span className="block text-[9px] uppercase tracking-wider text-slate-500">opened</span></div></div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-2 gap-3">
          <StatCard icon={<Flame size={17} />} value={String(profile.streak || 1)} label="Day streak" sub={profile.streak > 1 ? 'Personal best pace' : 'Start today'} tone="orange" />
          <StatCard icon={<Clock size={17} />} value={fmtTime(profile.seconds)} label="Time in editor" sub="Live simulation time" tone="sky" />
          <StatCard icon={<Star size={17} />} value={profile.xp.toLocaleString()} label="Total XP" sub={`Level ${level} · Electrician`} tone="amber" />
          <StatCard icon={<FolderOpen size={17} />} value={String(projects.length)} label="Saved projects" sub={projects[0] ? `Last: ${projects[0].name}` : 'No saved projects yet'} tone="emerald" />
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <section className="rounded-2xl border border-line bg-panel/80 p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div><h2 className="font-display text-lg font-semibold text-white">Learning progress</h2><p className="text-xs text-slate-400">Examples opened by learning group</p></div>
              <button type="button" onClick={onOpenExamples} className="text-xs font-semibold text-brand hover:text-brand-soft">Open examples</button>
            </div>
            <div className="grid gap-5 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
              <div className="h-44"><Bar data={barData} options={barOptions} /></div>
              <div className="flex flex-col gap-2.5">
                {groupStats.map((g) => (
                  <div key={g.key} className="flex items-center gap-3">
                    <span className="grid h-8 w-8 flex-none place-items-center rounded-lg border font-mono text-xs font-bold" style={{ color: GROUP_ACCENT[g.key], borderColor: `${GROUP_ACCENT[g.key]}44`, background: `${GROUP_ACCENT[g.key]}14` }}>{g.key}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-xs"><b className="truncate text-slate-200">{g.title}</b><span className="font-mono text-[10px] text-slate-400">{g.completed}/{g.total}</span></div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.06]"><div className="h-full rounded-full" style={{ width: `${g.pct}%`, background: GROUP_ACCENT[g.key] }} /></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-panel/80 p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white"><FolderOpen size={16} className="text-brand" /> Recent projects</h2>
              <button type="button" onClick={onOpenProjects} className="text-xs font-semibold text-brand hover:text-brand-soft">All projects</button>
            </div>
            {projects.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-line px-4 py-4">
                <p className="text-xs leading-relaxed text-slate-400">No saved projects yet. Open the blank editor or pick an example, then press Save project.</p>
                <button type="button" onClick={onOpenEditor} className="inline-flex items-center gap-1.5 rounded-lg border border-brand/40 bg-brand/10 px-3 py-2 text-xs font-bold text-brand-soft hover:bg-brand/20"><Wrench size={13} /> Open editor</button>
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {projects.slice(0, 4).map((p) => (
                  <button key={p.id} type="button" onClick={() => onOpenProject(p)} className="flex items-center gap-3 rounded-xl border border-line/70 bg-ink/50 px-3 py-2.5 text-left transition hover:border-brand/45">
                    <span className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-brand/15 text-brand"><Wrench size={14} /></span>
                    <span className="min-w-0 flex-1"><b className="block truncate text-xs text-slate-100">{p.name}</b><small className="block truncate text-[10px] text-slate-500">{p.project.components.length} parts · {p.project.wires.length} wires · {relTime(p.updatedAt)}</small></span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-4">
          <section className="rounded-2xl border border-line bg-panel/80 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white"><Sparkles size={16} className="text-brand" /> Recent activity</h2>
              <span className="font-mono text-[10px] text-slate-500">{profile.activity.length} events</span>
            </div>
            {activity.length === 0 ? (
              <p className="text-xs leading-relaxed text-slate-400">No activity yet. Open an example or save a project and your progress will appear here.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {activity.map((a) => (
                  <li key={a.id} className="flex items-start gap-3">
                    <span className="mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-full border border-brand/35 bg-brand/10 text-brand-soft">
                      {a.kind === 'complete' ? <CheckCircle2 size={13} /> : a.kind === 'project' ? <FolderOpen size={13} /> : <Zap size={13} />}
                    </span>
                    <div className="min-w-0 flex-1"><p className="text-xs leading-snug text-slate-200">{a.text}</p><span className="font-mono text-[10px] text-slate-500">{relTime(a.at)}</span></div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-line bg-panel/80 p-5">
            <h2 className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-white"><ShieldCheck size={16} className="text-brand" /> Owner account</h2>
            {cloud.loading ? (
              <p className="text-xs text-slate-400">Checking account…</p>
            ) : cloud.available ? (
              cloud.user ? (
                <div>
                  <div className="flex items-center gap-3">
                    {cloud.user.picture ? <img src={cloud.user.picture} alt="" className="h-11 w-11 rounded-full border border-brand/40 object-cover" /> : <span className="grid h-11 w-11 place-items-center rounded-full border border-brand/40 bg-brand/15 font-display text-base font-bold text-brand-soft">{(cloud.user.name || cloud.user.email || 'U').slice(0, 1).toUpperCase()}</span>}
                    <div className="min-w-0"><b className="block truncate text-sm text-white">{cloud.user.name || 'Owner'}</b><span className="block truncate text-xs text-slate-400">{cloud.user.email || cloud.user.sub}</span></div>
                  </div>
                  {cloud.blocked ? (
                    <p className="mt-3 rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-200">{cloud.blocked}</p>
                  ) : (
                    <p className="mt-3 flex items-center gap-1.5 text-xs text-emerald-300"><Award size={13} /> Owner workspace · progress and saved projects sync across your devices.</p>
                  )}
                  <form method="post" action="/auth/freebuff/signout" className="mt-3">
                    <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-slate-300 hover:border-brand/50 hover:text-white"><LogOut size={13} /> Sign out</button>
                  </form>
                </div>
              ) : (
                <div>
                  <p className="text-xs leading-relaxed text-slate-400">Sign in with Freebuff to claim this workspace. The first account that signs in becomes the owner; other accounts are blocked. Your progress and projects then sync across devices.</p>
                  <a href="/auth/freebuff/signin?returnTo=/" className="mt-3 inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-[#1a0d02] transition hover:bg-brand-soft"><LogIn size={14} /> Sign in with Freebuff</a>
                </div>
              )
            ) : (
              <div>
                <p className="text-xs leading-relaxed text-slate-400">Local mode: progress and projects are stored in this browser. Sign in and cloud sync are available on the published site.</p>
                <p className="mt-3 rounded-xl border border-line bg-ink/60 px-3 py-2 text-[11px] text-slate-400">Profile: <b className="text-slate-200">{profile.name}</b> · {done} opened · {profile.xp} XP</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

function StatCard({ icon, value, label, sub, tone }: { icon: React.ReactNode; value: string; label: string; sub: string; tone: 'orange' | 'sky' | 'amber' | 'emerald' }) {
  const tones: Record<string, string> = {
    orange: 'border-orange-500/25 bg-orange-500/[0.07] text-orange-300',
    sky: 'border-sky-500/25 bg-sky-500/[0.07] text-sky-300',
    amber: 'border-amber-500/25 bg-amber-500/[0.07] text-amber-300',
    emerald: 'border-emerald-500/25 bg-emerald-500/[0.07] text-emerald-300',
  };
  return (
    <div className="rounded-2xl border border-line bg-panel/80 p-4">
      <span className={`inline-grid h-9 w-9 place-items-center rounded-xl border ${tones[tone]}`}>{icon}</span>
      <b className="mt-3 block font-display text-2xl font-bold leading-none text-white">{value}</b>
      <span className="mt-1 block text-xs font-semibold text-slate-300">{label}</span>
      <small className="mt-0.5 block truncate text-[10px] text-slate-500">{sub}</small>
    </div>
  );
}
