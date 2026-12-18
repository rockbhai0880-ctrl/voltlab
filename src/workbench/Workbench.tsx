import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react';
import {
  BookOpen,
  Box,
  Cable,
  Camera,
  CircuitBoard,
  Copy,
  Download,
  FolderOpen,
  Gauge,
  Grid3X3,
  Maximize2,
  Minimize2,
  Monitor,
  PencilLine,
  Play,
  Redo2,
  RotateCcw,
  RotateCw,
  Search,
  ShieldCheck,
  Smartphone,
  Square,
  Trash2,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BOX_SPEC,
  DEFAULT_SETTINGS,
  LIBRARY,
  WIRE_COLORS,
  defaultRuntime,
  emptyProject,
  exampleProject,
  findFreeSpot,
  itemFor,
  makeComponent,
  nextLabel,
  solve,
  starterProject,
  terminalDefs,
  voltageBetween,
  type AuxType,
  type Kit,
  type ModeKey,
  type TemplateKey,
  type ViewKey,
  type WBComp,
  type WBProject,
  type WBRuntime,
  type WBSettings,
  type WBSolved,
  type WBTerminal,
  type WireColorKey,
} from './model';
import { WorkbenchCanvas } from './Canvas';
import { ClampMeter, LogicAnalyzer, Multimeter, Oscilloscope, meterReading, type MeterMode } from './Instruments';
import { nearestTerm, schTerms, termPosFor } from './schematic';
import { runDrc } from './drc';
import { ensureAudio, playSound, setSoundEnabled, type SoundName } from './sound';
import { cloudSet } from '../lib/progress';
import { listProjects, saveProject } from '../lib/projects';
import './workbench.css';

export type EditorLoad =
  | { id: string; kind: 'blank' }
  | { id: string; kind: 'example'; title: string; exampleKind: string; note?: string }
  | { id: string; kind: 'project'; project: WBProject; settings: WBSettings; name: string; projectId?: string };

const DRAFT_KEY = 'voltlab.editor.draft';
const SOUND_KEY = 'voltlab.workbench.sound';

type SideTab = 'props' | 'drc' | 'faults' | 'log';
type LogKind = 'info' | 'ok' | 'warn' | 'bad' | 'wire';
type FaultKind = 'overload' | 'short' | 'overvoltage' | 'phaseLoss' | 'fuse';

interface WBLog {
  id: number;
  sim: number;
  kind: LogKind;
  text: string;
}

type DragState =
  | { kind: 'pan'; sx: number; sy: number; px: number; py: number }
  | { kind: 'comp'; id: string; dx: number; dy: number; moved: boolean }
  | { kind: 'wire-bend'; id: string; wx: number; wy: number; bend0: number; vertical: boolean; armed: boolean }
  | { kind: 'wire-end'; id: string; end: 'from' | 'to' }
  | null;

/** Removes detached schematic symbols/terminals of a deleted component. */
function stripSchFor(project: WBProject, compId: string): WBProject {
  if (!project.sch) return project;
  const terms = project.sch.terms ? Object.fromEntries(Object.entries(project.sch.terms).filter(([k]) => !k.startsWith(`${compId}:`))) : undefined;
  const parts = project.sch.parts ? Object.fromEntries(Object.entries(project.sch.parts).filter(([k]) => !k.startsWith(`${compId}:`))) : undefined;
  return { ...project, sch: { terms, parts } };
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const snap = (v: number) => Math.round(v / 10) * 10;

const VIEW_DIMS = { landscape: { w: 1200, h: 760 }, portrait: { w: 760, h: 1200 } } as const;
const shortName = (label: string) => label.split(/[·\s]/)[0] || label;

function clockLabel(sim: number) {
  return `+${sim.toFixed(1)}s`;
}

function isValidProject(value: unknown): value is WBProject {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<WBProject>;
  return typeof v.name === 'string' && Array.isArray(v.components) && Array.isArray(v.wires);
}

const VALID_KITS: Kit[] = ['supply', 'mcb', 'contactor', 'overload', 'pushbutton', 'lamp', 'motor', 'fuse', 'multimeter', 'oscilloscope', 'clampmeter', 'logicanalyzer'];
const INSTRUMENT_KITS: Kit[] = ['multimeter', 'oscilloscope', 'clampmeter', 'logicanalyzer'];
const isInstrument = (kit: Kit) => INSTRUMENT_KITS.includes(kit);

function sanitizeProject(raw: WBProject): WBProject {
  const components: WBComp[] = raw.components
    .filter((c) => c && typeof c.id === 'string' && VALID_KITS.includes(c.kit))
    .map((c) => ({
      ...c,
      label: typeof c.label === 'string' ? c.label : c.id,
      variant: typeof c.variant === 'string' ? c.variant : '',
      x: Number.isFinite(c.x) ? c.x : 500,
      y: Number.isFinite(c.y) ? c.y : 350,
      rotation: Number.isFinite(c.rotation) ? c.rotation : 0,
      props: c.props && typeof c.props === 'object' ? c.props : {},
    }));
  const ids = new Set(components.map((c) => c.id));
  const wires = raw.wires
    .filter((w) => w && ids.has(w.from?.comp) && ids.has(w.to?.comp))
    .map((w, i) => ({
      ...w,
      number: Number.isFinite(w.number) ? w.number : i + 1,
      color: (Object.keys(WIRE_COLORS) as WireColorKey[]).includes(w.color) ? w.color : 'red',
    }));
  const template = ['dol', 'jog', 'dol-lamp', 'custom'].includes(raw.template) ? raw.template : 'custom';
  const sch = raw.sch && typeof raw.sch === 'object'
    ? {
        terms: raw.sch.terms && typeof raw.sch.terms === 'object' ? raw.sch.terms : undefined,
        parts: raw.sch.parts && typeof raw.sch.parts === 'object' ? raw.sch.parts : undefined,
      }
    : undefined;
  const machine = ['tank', 'conveyor', 'crane', 'lift'].includes(String(raw.machine)) ? raw.machine : undefined;
  let out: WBProject = { name: raw.name || 'Untitled circuit', template, components, wires, sch, machine, note: typeof raw.note === 'string' ? raw.note : undefined };
  // Upgrade old saved starter circuits to the reference two-column schematic layout.
  const starterIds = ['sup', 'q1', 'km1', 'f1', 'm1', 'fu2', 'sb1', 'sb2'];
  if (!raw.sch && starterIds.every((id) => components.some((c) => c.id === id))) {
    const hasSeal = raw.wires.some((w) => {
      const a = w.from; const b = w.to;
      return a && b && ((a.comp === 'km1' && a.term === '14' && b.comp === 'km1' && b.term === 'A1') || (b.comp === 'km1' && b.term === '14' && a.comp === 'km1' && a.term === 'A1'));
    });
    const tpl: TemplateKey = components.some((c) => c.id === 'hl1') ? 'dol-lamp' : hasSeal ? 'dol' : 'jog';
    const ref = starterProject(tpl);
    const upgraded = components.map((c) => {
      const r = ref.components.find((x) => x.id === c.id);
      if (!r) return c;
      return { ...c, label: r.label, tag: c.tag ?? r.tag, x: r.x, y: r.y, rotation: 0 };
    });
    out = { ...out, components: upgraded, sch: ref.sch };
  }
  return out;
}

function pruneWires(p: WBProject): WBProject {
  return {
    ...p,
    wires: p.wires.filter((w) => {
      const a = p.components.find((c) => c.id === w.from.comp);
      const b = p.components.find((c) => c.id === w.to.comp);
      if (!a || !b) return false;
      return terminalDefs(a).some((t) => t.term === w.from.term) && terminalDefs(b).some((t) => t.term === w.to.term);
    }),
  };
}

/** The editor starts blank unless the user chose an example or a saved project. */
function initialFromLoad(load: EditorLoad): { project: WBProject; settings: WBSettings; savedId?: string } {
  if (load.kind === 'example') {
    return { project: exampleProject(load.title, load.exampleKind, load.note), settings: DEFAULT_SETTINGS };
  }
  if (load.kind === 'project') {
    return {
      project: sanitizeProject(load.project),
      settings: {
        supplyV: clamp(Number(load.settings?.supplyV) || 415, 360, 450),
        loadPct: clamp(Number(load.settings?.loadPct) || 1, 0, 2.5),
      },
      savedId: load.projectId,
    };
  }
  return { project: emptyProject(), settings: DEFAULT_SETTINGS };
}

/** Finds the circuit terminals wired to an instrument part. First wire = red / positive probe. */
function probesFromWires(project: WBProject, compId: string): WBTerminal[] {
  const comp = project.components.find((c) => c.id === compId);
  if (!comp) return [];
  const out: WBTerminal[] = [];
  for (const t of terminalDefs(comp)) {
    const wire = project.wires.find(
      (w) => (w.from.comp === compId && w.from.term === t.term) || (w.to.comp === compId && w.to.term === t.term),
    );
    if (!wire) continue;
    const other = wire.from.comp === compId && wire.from.term === t.term ? wire.to : wire.from;
    const otherComp = project.components.find((c) => c.id === other.comp);
    if (otherComp && !INSTRUMENT_KITS.includes(otherComp.kit)) out.push(other);
  }
  return out;
}

function initialSound(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}

/* ------------------------------- prop options ------------------------------ */

interface ContactorOption { value: string; label: string; ratedA: number; aux: AuxType }
const CONTACTOR_OPTIONS: ContactorOption[] = [
  { value: '9A|1NO', label: '9 A · 13–14 only', ratedA: 9, aux: '1NO' },
  { value: '12A|none', label: '12 A · no auxiliary', ratedA: 12, aux: 'none' },
  { value: '12A|1NO1NC', label: '12 A · 13–14 + 21–22', ratedA: 12, aux: '1NO1NC' },
  { value: '18A|1NO1NC', label: '18 A · 13–14 + 21–22', ratedA: 18, aux: '1NO1NC' },
  { value: '25A|2NO2NC', label: '25 A · 2 NO + 2 NC', ratedA: 25, aux: '2NO2NC' },
  { value: '32A|1NO1NC', label: '32 A · 13–14 + 21–22', ratedA: 32, aux: '1NO1NC' },
];
const MCB_RATINGS = [10, 16, 20, 25, 32];
const OL_OPTIONS = [
  { value: '4-6.3', label: '4–6.3 A thermal range', min: 4, max: 6.3 },
  { value: '5.5-8', label: '5.5–8 A thermal range', min: 5.5, max: 8 },
];
const PB_OPTIONS = [
  { value: 'start', label: 'Start · NO contact 3–4' },
  { value: 'stop', label: 'Stop · NC contact 1–2' },
  { value: 'estop', label: 'E-stop · latching NC 1–2' },
];
const LAMP_OPTIONS = [
  { value: 'green', label: 'Green · run / healthy' },
  { value: 'red', label: 'Red · stop / danger' },
  { value: 'amber', label: 'Amber · warning / ready' },
  { value: 'blue', label: 'Blue · information' },
];
const MOTOR_OPTIONS = [
  { value: '1.5kW', label: '1.5 kW · 3.4 A', kw: 1.5, fla: 3.4, ratedA: 3.4 },
  { value: '3kW', label: '3 kW · 6.8 A', kw: 3, fla: 6.8, ratedA: 6.8 },
];
const FUSE_OPTIONS = [2, 6, 16];

/* ================================== main ================================== */

export function Workbench({
  loadRequest,
  onOpenExamples,
  onOpenProjects,
}: {
  loadRequest: EditorLoad;
  onOpenExamples?: () => void;
  onOpenProjects?: () => void;
}) {
  const [boot] = useState(() => initialFromLoad(loadRequest));
  const [project, setProject] = useState<WBProject>(boot.project);
  const [settings, setSettings] = useState<WBSettings>(boot.settings);
  const [savedProjectId, setSavedProjectId] = useState<string | undefined>(boot.savedId);
  const projectRef = useRef(project);
  const settingsRef = useRef(settings);

  const [view, setView] = useState<ViewKey>('schematic');
  const [mode, setMode] = useState<ModeKey>('edit');
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [simSpeed, setSimSpeed] = useState(1);
  const simSpeedRef = useRef(1);
  const [instrumentId, setInstrumentId] = useState<string | null>(null);
  const [libQuery, setLibQuery] = useState('');
  const [mobileLibOpen, setMobileLibOpen] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 1020);
  const [libCat, setLibCat] = useState('power');
  const [sideTab, setSideTab] = useState<SideTab>('props');
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedWire, setSelectedWire] = useState<string | null>(null);
  const [wireColor, setWireColor] = useState<WireColorKey>('red');
  const [wireStart, setWireStart] = useState<WBTerminal | null>(null);
  const [wireDrop, setWireDrop] = useState<WBTerminal | null>(null);
  const [hoverTerm, setHoverTerm] = useState<WBTerminal | null>(null);
  const [hoverWorld, setHoverWorld] = useState<{ x: number; y: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [gridOn, setGridOn] = useState(true);
  const [soundOn, setSoundOn] = useState(initialSound);
  const [isFs, setIsFs] = useState(false);
  const [savedAt, setSavedAt] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [meterMode, setMeterMode] = useState<MeterMode>('V');
  const [probes, setProbes] = useState<WBTerminal[]>([]);
  const [probePick, setProbePick] = useState(false);
  const [cameraState, setCameraState] = useState<'off' | 'starting' | 'on' | 'error'>('off');
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ dist: number; zoom: number; pan: { x: number; y: number }; midView: { x: number; y: number } } | null>(null);

  const [runtime, setRuntimeState] = useState<WBRuntime>(() => defaultRuntime());
  const runtimeRef = useRef(runtime);
  const updateRuntime = useCallback((fn: (r: WBRuntime) => WBRuntime) => {
    const next = fn(runtimeRef.current);
    runtimeRef.current = next;
    setRuntimeState(next);
    return next;
  }, []);

  const [clock, setClock] = useState(0);
  const clockRef = useRef(0);
  const [logs, setLogs] = useState<WBLog[]>([
    { id: 0, sim: 0, kind: 'info', text: boot.project.components.length > 0 ? `Loaded ${boot.project.name}: ${boot.project.components.length} parts, ${boot.project.wires.length} wires.` : 'Blank sheet ready. Add parts from the library to start a new circuit.' },
  ]);
  const logId = useRef(1);
  const addLog = useCallback((kind: LogKind, text: string) => {
    setLogs((prev) => [{ id: logId.current++, sim: clockRef.current, kind, text }, ...prev].slice(0, 160));
  }, []);

  const pastRef = useRef<WBProject[]>([]);
  const futureRef = useRef<WBProject[]>([]);
  const historyArmed = useRef(false);
  const [, setHistVer] = useState(0);
  const bumpHist = () => setHistVer((v) => v + 1);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const cameraStartingRef = useRef(false);
  const viewRef = useRef(view);
  const dragRef = useRef<DragState>(null);
  const lastTickRef = useRef(performance.now());
  const timersRef = useRef<Record<string, number>>({});
  const warnRef = useRef<Record<string, boolean>>({});
  const prevSolvedRef = useRef<WBSolved | null>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const setProjectBoth = useCallback((next: WBProject) => {
    projectRef.current = next;
    setProject(next);
  }, []);
  const setSettingsBoth = useCallback((next: WBSettings) => {
    settingsRef.current = next;
    setSettings(next);
  }, []);

  const commit = useCallback((fn: (p: WBProject) => WBProject) => {
    const prev = projectRef.current;
    const next = fn(prev);
    if (next === prev) return;
    pastRef.current = [...pastRef.current.slice(-59), prev];
    futureRef.current = [];
    setProjectBoth(next);
    bumpHist();
  }, [setProjectBoth]);

  const live = useCallback((fn: (p: WBProject) => WBProject) => {
    setProjectBoth(fn(projectRef.current));
  }, [setProjectBoth]);

  const undo = useCallback(() => {
    const prev = pastRef.current.pop();
    if (!prev) return;
    futureRef.current.push(projectRef.current);
    setProjectBoth(prev);
    bumpHist();
    setWireStart(null);
    addLog('info', 'Undo — previous circuit state restored.');
    playSound('click');
  }, [addLog, setProjectBoth]);

  const redo = useCallback(() => {
    const next = futureRef.current.pop();
    if (!next) return;
    pastRef.current.push(projectRef.current);
    setProjectBoth(next);
    bumpHist();
    setWireStart(null);
    addLog('info', 'Redo — change applied again.');
    playSound('click');
  }, [addLog, setProjectBoth]);

  const solved = useMemo(
    () => solve(project, runtime, settings, prevSolvedRef.current?.coils),
    // prevSolvedRef supplies the relay-memory hint; runtime/project changes trigger a fresh solve.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project, runtime, settings],
  );
  const liveSolvedRef = useRef<WBSolved | null>(null);
  liveSolvedRef.current = solved;
  const drcIssues = useMemo(() => runDrc(project, solved, runtime), [project, solved, runtime]);
  const drcErrors = drcIssues.filter((i) => i.severity === 'error').length;
  const drcWarnings = drcIssues.filter((i) => i.severity === 'warning').length;

  /* --------------------------- sound preference --------------------------- */

  useEffect(() => {
    setSoundEnabled(soundOn);
    try {
      localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off');
    } catch {
      /* ignore storage errors */
    }
  }, [soundOn]);

  /* ------------------------------- autosave ------------------------------- */

  // Draft autosave keeps work safe during a session. A new editor visit still starts blank.
  useEffect(() => {
    const handle = window.setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ version: 1, project, settings }));
        setSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      } catch {
        /* private mode or storage full */
      }
    }, 450);
    return () => window.clearTimeout(handle);
  }, [project, settings]);

  useEffect(() => {
    const onFs = () => setIsFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  /* ------------------------------ camera / AR ----------------------------- */

  const stopCamera = useCallback(() => {
    cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
    cameraStreamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraState('off');
  }, []);

  const startCamera = useCallback(async () => {
    if (cameraStartingRef.current) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState('error');
      return;
    }
    cameraStartingRef.current = true;
    setCameraState('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (viewRef.current !== 'ar') {
        stream.getTracks().forEach((t) => t.stop());
        setCameraState('off');
        return;
      }
      cameraStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setCameraState('on');
    } catch {
      setCameraState('error');
    } finally {
      cameraStartingRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (view !== 'ar') stopCamera();
  }, [view, stopCamera]);
  useEffect(() => () => {
    cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
  }, []);

  /* ------------------------------- simulator ------------------------------ */

  useEffect(() => {
    lastTickRef.current = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.15, Math.max(0, (now - lastTickRef.current) / 1000)) * simSpeedRef.current;
      lastTickRef.current = now;
      clockRef.current += dt;
      setClock(clockRef.current);

      const proj = projectRef.current;
      const rt = runtimeRef.current;
      const st = settingsRef.current;
      const sol = solve(proj, rt, st, liveSolvedRef.current?.coils);

      // 1. Short circuit: tripping is instantaneous.
      if (sol.shortCircuit) {
        const closedMcbs = proj.components.filter((c) => c.kit === 'mcb' && !rt.mcbOpen[c.id]);
        if (closedMcbs.length > 0) {
          const patch: Record<string, boolean> = {};
          closedMcbs.forEach((c) => { patch[c.id] = true; });
          updateRuntime((r) => ({ ...r, mcbOpen: { ...r.mcbOpen, ...patch } }));
          addLog('bad', `Short circuit L–N (≈ 6.0 kA prospective). MCB ${closedMcbs.map((c) => shortName(c.label)).join(', ')} tripped instantly.`);
          playSound('trip');
        }
      }

      const totalI = Object.values(sol.motors).reduce((sum, m) => sum + (m.on ? m.current : 0), 0);

      // 2. Thermal overload: inverse-time style delay of 1.6 s.
      for (const c of proj.components) {
        if (c.kit !== 'overload') continue;
        const key = `ol:${c.id}`;
        const set = c.props.overloadSet ?? c.props.overloadMax ?? 8;
        if (!rt.overloadTripped[c.id] && totalI > set * 1.01) {
          timersRef.current[key] = (timersRef.current[key] ?? 0) + dt;
          if (timersRef.current[key] >= 1.6) {
            timersRef.current[key] = 0;
            updateRuntime((r) => ({ ...r, overloadTripped: { ...r.overloadTripped, [c.id]: true } }));
            addLog('bad', `Overload ${shortName(c.label)} tripped: ${totalI.toFixed(1)} A > ${set.toFixed(1)} A setting. Contact 95–96 opens the coil circuit.`);
            playSound('trip');
          }
        } else {
          timersRef.current[key] = 0;
        }
      }

      // 3. Contactor thermal / magnetic limit.
      for (const c of proj.components) {
        if (c.kit !== 'contactor') continue;
        const key = `km:${c.id}`;
        const rated = c.props.ratedA ?? 12;
        if (!rt.contactorTripped[c.id] && totalI > rated * 1.01) {
          timersRef.current[key] = (timersRef.current[key] ?? 0) + dt;
          if (timersRef.current[key] >= 2.2) {
            timersRef.current[key] = 0;
            updateRuntime((r) => ({ ...r, contactorTripped: { ...r.contactorTripped, [c.id]: true } }));
            addLog('bad', `Contactor ${shortName(c.label)} overheated: ${totalI.toFixed(1)} A > ${rated} A frame rating. Main contacts open.`);
            playSound('trip');
          }
        } else {
          timersRef.current[key] = 0;
        }
      }

      // 4. MCB thermal trip at 3 s above its rating.
      for (const c of proj.components) {
        if (c.kit !== 'mcb') continue;
        const key = `mcb:${c.id}`;
        const rated = c.props.ratedA ?? 16;
        if (!rt.mcbOpen[c.id] && totalI > rated * 1.01) {
          timersRef.current[key] = (timersRef.current[key] ?? 0) + dt;
          if (timersRef.current[key] >= 3) {
            timersRef.current[key] = 0;
            updateRuntime((r) => ({ ...r, mcbOpen: { ...r.mcbOpen, [c.id]: true } }));
            addLog('bad', `MCB ${shortName(c.label)} tripped on overcurrent: ${totalI.toFixed(1)} A > ${rated} A.`);
            playSound('trip');
          }
        } else {
          timersRef.current[key] = 0;
        }
      }

      // 5. Supply quality warnings.
      if (rt.overvoltage && !warnRef.current.overvoltage) {
        warnRef.current.overvoltage = true;
        addLog('warn', `Overvoltage: line voltage is ${sol.lineV.toFixed(0)} V (+15%). Insulation and coils are stressed.`);
      }
      if (!rt.overvoltage) warnRef.current.overvoltage = false;
      if (rt.phaseLoss && !warnRef.current.phaseLoss) {
        warnRef.current.phaseLoss = true;
        addLog('warn', 'Phase loss: L3 is missing. A running motor single-phases at reduced voltage and higher current.');
      }
      if (!rt.phaseLoss) warnRef.current.phaseLoss = false;
    }, 50);
    return () => window.clearInterval(timer);
  }, [addLog, updateRuntime]);

  /* --------------------------- transition logging ------------------------- */

  useEffect(() => {
    const prev = prevSolvedRef.current;
    prevSolvedRef.current = solved;
    if (!prev) return;
    const coilV = solved.phaseV.toFixed(0);
    for (const c of project.components) {
      if (c.kit === 'contactor') {
        const now = !!solved.coils[c.id];
        const before = !!prev.coils[c.id];
        if (now && !before) {
          addLog('ok', `${shortName(c.label)} coil energised at ${coilV} V — main contacts close${c.props.aux && c.props.aux !== 'none' ? ' and 13–14 seals in' : ''}.`);
          playSound('energize');
        } else if (!now && before) {
          addLog('info', `${shortName(c.label)} coil de-energised — main contacts open.`);
          playSound('release');
        }
      } else if (c.kit === 'motor') {
        const now = solved.motors[c.id];
        const before = prev.motors[c.id];
        if (now?.on && !before?.on) {
          if (now.phases < 3) addLog('warn', `${shortName(c.label)} starts with phase loss: ${now.voltage.toFixed(0)} V · ${now.current.toFixed(1)} A · ${Math.round(now.rpm)} rpm.`);
          else addLog('ok', `${shortName(c.label)} starts: ${now.voltage.toFixed(0)} V · ${now.current.toFixed(1)} A · ${Math.round(now.rpm)} rpm.`);
          playSound('ok');
        } else if (!now?.on && before?.on) {
          addLog('info', `${shortName(c.label)} stopped.`);
          playSound('release');
        }
      } else if (c.kit === 'lamp') {
        const now = !!solved.lamps[c.id];
        const before = !!prev.lamps[c.id];
        if (now !== before) addLog('info', `${c.label} ${now ? 'lights up' : 'goes out'}.`);
      }
    }
  }, [solved, project.components, addLog]);

  /* --------------------------- scrolling / probing ------------------------ */

  const clientToView = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: clientX, y: clientY };
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: clientX, y: clientY };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const p = pt.matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  }, []);

  const clientToWorld = useCallback((clientX: number, clientY: number) => {
    const v = clientToView(clientX, clientY);
    return { x: (v.x - pan.x) / zoom, y: (v.y - pan.y) / zoom };
  }, [clientToView, pan, zoom]);

  const viewNow = (o: 'landscape' | 'portrait' = orientation) => VIEW_DIMS[o];

  const zoomAt = useCallback((factor: number, vx?: number, vy?: number) => {
    const dims = VIEW_DIMS[orientation];
    const cx = vx ?? dims.w / 2;
    const cy = vy ?? dims.h / 2;
    setZoom((z) => {
      const next = clamp(Math.round(z * factor * 100) / 100, 0.2, 4.4);
      const ratio = next / z;
      setPan((p) => ({ x: cx - (cx - p.x) * ratio, y: cy - (cy - p.y) * ratio }));
      return next;
    });
  }, [orientation]);

  const setZoomTo = useCallback((value: number) => {
    const dims = VIEW_DIMS[orientation];
    setZoom((z) => {
      const next = clamp(value, 0.2, 4.4);
      const ratio = next / z;
      setPan((p) => ({ x: dims.w / 2 - (dims.w / 2 - p.x) * ratio, y: dims.h / 2 - (dims.h / 2 - p.y) * ratio }));
      return next;
    });
  }, [orientation]);

  const fitFor = useCallback((proj: WBProject, orient: 'landscape' | 'portrait' = orientation) => {
    const dims = VIEW_DIMS[orient];
    if (proj.components.length === 0) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const c of proj.components) {
      const spec = BOX_SPEC[c.kit];
      minX = Math.min(minX, c.x - spec.w / 2);
      maxX = Math.max(maxX, c.x + spec.w / 2);
      minY = Math.min(minY, c.y - spec.h / 2);
      maxY = Math.max(maxY, c.y + spec.h / 2);
    }
    if (view === 'schematic') {
      for (const c of proj.components) {
        for (const t of schTerms(proj, c)) {
          minX = Math.min(minX, t.x - 18);
          maxX = Math.max(maxX, t.x + 18);
          minY = Math.min(minY, t.y - 14);
          maxY = Math.max(maxY, t.y + 14);
        }
      }
    }
    const pad = 46;
    const bw = maxX - minX + pad * 2;
    const bh = maxY - minY + pad * 2;
    const z = clamp(Math.round(Math.min(dims.w / bw, dims.h / bh) * 100) / 100, 0.2, 4.4);
    setZoom(z);
    setPan({ x: (dims.w - bw * z) / 2 - (minX - pad) * z, y: (dims.h - bh * z) / 2 - (minY - pad) * z });
  }, [orientation, view]);

  const resetView = () => {
    fitFor(projectRef.current, orientation);
    notify('View fitted to circuit');
  };

  const changeOrientation = (next: 'landscape' | 'portrait') => {
    setOrientation(next);
    fitFor(projectRef.current, next);
    playSound('click');
  };

  useEffect(() => {
    if (boot.project.components.length > 0) fitFor(boot.project, 'landscape');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleWheel = (e: ReactWheelEvent) => {
    e.preventDefault();
    const v = clientToView(e.clientX, e.clientY);
    zoomAt(e.deltaY < 0 ? 1.09 : 0.92, v.x, v.y);
  };

  /* ------------------------------- actions -------------------------------- */

  const resetRuntimeOnly = useCallback((message: string) => {
    prevSolvedRef.current = null;
    updateRuntime(() => defaultRuntime());
    timersRef.current = {};
    warnRef.current = {};
    clockRef.current = 0;
    setClock(0);
    addLog('info', message);
    playSound('click');
  }, [addLog, updateRuntime]);

  const resetAll = useCallback(() => {
    const hadFault = runtimeRef.current.shortFault
      || runtimeRef.current.overvoltage
      || runtimeRef.current.phaseLoss
      || Object.values(runtimeRef.current.overloadTripped).some(Boolean)
      || Object.values(runtimeRef.current.contactorTripped).some(Boolean)
      || Object.values(runtimeRef.current.mcbOpen).some(Boolean)
      || Object.values(runtimeRef.current.fusesBlown).some(Boolean);
    resetRuntimeOnly(hadFault ? 'Panel reset: MCB, overload, fuse and E-stop restored. Faults cleared.' : 'Panel reset: all outputs reset.');
    if (hadFault) notify('Faults cleared · panel ready');
  }, [notify, resetRuntimeOnly]);

  const pressFor = useCallback((compId: string, ms: number) => {
    updateRuntime((r) => ({ ...r, pressed: { ...r.pressed, [compId]: true } }));
    if (ms > 0) {
      window.setTimeout(() => {
        updateRuntime((r) => ({ ...r, pressed: { ...r.pressed, [compId]: false } }));
      }, ms);
    }
  }, [updateRuntime]);

  const injectFault = (kind: FaultKind) => {
    ensureAudio();
    const proj = projectRef.current;
    if (kind === 'overload') {
      const ols = proj.components.filter((c) => c.kit === 'overload');
      if (ols.length === 0) { notify('Add an overload relay first'); return; }
      const patch: Record<string, boolean> = {};
      ols.forEach((c) => { patch[c.id] = true; });
      updateRuntime((r) => ({ ...r, overloadTripped: { ...r.overloadTripped, ...patch } }));
      addLog('bad', `Fault injected: overload ${shortName(ols[0].label)} tripped on manual test. 95–96 opens the coil circuit.`);
      playSound('trip');
      notify('Overload tripped');
    } else if (kind === 'short') {
      if (runtimeRef.current.shortFault) { notify('Short fault already active — press Reset'); return; }
      updateRuntime((r) => ({ ...r, shortFault: true }));
      addLog('bad', 'Fault injected: dead short L–N. Prospective fault current ≈ 6.0 kA.');
    } else if (kind === 'overvoltage') {
      const on = !runtimeRef.current.overvoltage;
      updateRuntime((r) => ({ ...r, overvoltage: on }));
      addLog(on ? 'warn' : 'ok', on ? 'Fault injected: supply surge +15% (line voltage 477 V).' : 'Overvoltage removed. Supply is back to nominal.');
      playSound('click');
    } else if (kind === 'phaseLoss') {
      const on = !runtimeRef.current.phaseLoss;
      updateRuntime((r) => ({ ...r, phaseLoss: on }));
      addLog(on ? 'warn' : 'ok', on ? 'Fault injected: phase L3 lost. Three-phase loads now single-phase.' : 'Phase L3 restored. Supply is balanced again.');
      playSound('click');
    } else if (kind === 'fuse') {
      const fuses = proj.components.filter((c) => c.kit === 'fuse');
      if (fuses.length === 0) { notify('Add a fuse first'); return; }
      const patch: Record<string, boolean> = {};
      fuses.forEach((c) => { patch[c.id] = true; });
      updateRuntime((r) => ({ ...r, fusesBlown: { ...r.fusesBlown, ...patch } }));
      addLog('bad', `Fault injected: control fuse ${shortName(fuses[0].label)} blown. The control circuit is now open.`);
      playSound('trip');
      notify('Control fuse blown');
    }
  };

  const loadTemplate = (key: TemplateKey | 'blank') => {
    const next = key === 'blank' ? emptyProject() : starterProject(key);
    pastRef.current = [];
    futureRef.current = [];
    bumpHist();
    prevSolvedRef.current = null;
    setProjectBoth(next);
    setSettingsBoth(DEFAULT_SETTINGS);
    updateRuntime(() => defaultRuntime());
    timersRef.current = {};
    warnRef.current = {};
    clockRef.current = 0;
    setClock(0);
    setSelected(null);
    setSelectedWire(null);
    setWireStart(null);
    setProbes([]);
    setProbePick(false);
    setInstrumentId(null);
    setSavedProjectId(undefined);
    fitFor(next, orientation);
    logId.current += 1;
    setLogs([{ id: logId.current, sim: 0, kind: 'info', text: key === 'blank' ? 'Blank sheet ready. Add parts from the library.' : `Example loaded: ${next.name}. Runtime tags, contacts and coils are ready.` }]);
    notify(key === 'blank' ? 'Blank sheet ready' : `${next.name} loaded`);
    playSound('ok');
  };

  /* ----------------------------- project edits ---------------------------- */

  const changeView = (v: ViewKey) => {
    setView(v);
    setWireStart(null);
    playSound('click');
  };

  const changeMode = (m: ModeKey) => {
    setMode(m);
    setWireStart(null);
    setHoverTerm(null);
    setProbePick(false);
    dragRef.current = null;
    ensureAudio();
    playSound('click');
  };

  const addComponent = (itemKey: string, pos?: { x: number; y: number }) => {
    const item = itemFor(itemKey);
    const spec = BOX_SPEC[item.kit];
    const comps = projectRef.current.components;
    const seed = (Date.now() + Math.floor(Math.random() * 999)) % 1_000_000_000;
    let spot = pos ?? findFreeSpot(comps, spec.w, spec.h);
    spot = { x: clamp(snap(spot.x), 70, 1130), y: clamp(snap(spot.y), 80, 690) };
    if (isInstrument(item.kit)) spot = { x: clamp(spot.x, 130, 1080), y: clamp(spot.y, 430, 620) };
    const comp = makeComponent(item, comps, spot.x, spot.y, seed);
    commit((p) => ({ ...p, template: 'custom', components: [...p.components, comp] }));
    setSelected(comp.id);
    setSelectedWire(null);
    setSideTab('props');
    setWireStart(null);
    if (isInstrument(item.kit)) setInstrumentId(comp.id);
    setMode('edit');
    addLog('wire', `Added ${item.title} as ${comp.label}.`);
    notify(`${item.title} added`);
    playSound('click');
    return comp;
  };

  const addInstrument = (itemKey: string) => {
    const item = itemFor(itemKey);
    const existing = projectRef.current.components.find((c) => c.kit === item.kit);
    if (existing) {
      setSelected(existing.id);
      setSelectedWire(null);
      setSideTab('props');
      setInstrumentId(existing.id);
      notify(`${item.title} panel opened`);
      return;
    }
    addComponent(itemKey);
  };

  const changeCompVariant = (compId: string, variant: string, patch: WBComp['props']) => {
    const before = projectRef.current;
    const comp = before.components.find((c) => c.id === compId);
    if (!comp) return;
    commit((p) => {
      const comps = p.components.map((c) => (c.id === compId ? { ...c, variant, props: { ...c.props, ...patch } } : c));
      return pruneWires({ ...p, template: 'custom', components: comps });
    });
    const after = projectRef.current;
    const removed = before.wires.length - after.wires.length;
    addLog('info', `${shortName(comp.label)} set to ${variant}${removed > 0 ? `. ${removed} wire(s) removed from missing terminals.` : '.'}`);
    if (removed > 0) notify(`Variant changed · ${removed} wire(s) removed`);
  };

  const liveProps = (compId: string, patch: WBComp['props']) => {
    live((p) => ({
      ...p,
      template: 'custom',
      components: p.components.map((c) => (c.id === compId ? { ...c, props: { ...c.props, ...patch } } : c)),
    }));
  };

  const renameComp = (compId: string, label: string) => {
    live((p) => ({ ...p, components: p.components.map((c) => (c.id === compId ? { ...c, label } : c)) }));
  };

  const deleteSelected = useCallback(() => {
    if (selected) {
      const comp = projectRef.current.components.find((c) => c.id === selected);
      commit((p) => stripSchFor(pruneWires({ ...p, template: 'custom', components: p.components.filter((c) => c.id !== selected) }), selected));
      addLog('info', `Deleted ${comp ? shortName(comp.label) : 'part'} and its wires.`);
      notify(comp ? `${shortName(comp.label)} deleted` : 'Part deleted');
      setSelected(null);
      playSound('click');
    } else if (selectedWire) {
      const wire = projectRef.current.wires.find((w) => w.id === selectedWire);
      commit((p) => ({ ...p, template: 'custom', wires: p.wires.filter((w) => w.id !== selectedWire) }));
      if (wire) addLog('info', `Deleted wire W${wire.number}.`);
      setSelectedWire(null);
      playSound('click');
    }
  }, [addLog, commit, mode, notify, selected, selectedWire]);

  const rotateSelectedBy = useCallback((delta: number) => {
    if (!selected) return;
    commit((p) => ({
      ...p,
      template: 'custom',
      components: p.components.map((c) => (c.id === selected ? { ...c, rotation: (c.rotation + delta + 360) % 360 } : c)),
    }));
    playSound('click');
  }, [commit, mode, selected]);

  const rotateSelected = useCallback(() => rotateSelectedBy(90), [rotateSelectedBy]);
  const rotateSelectedCCW = useCallback(() => rotateSelectedBy(-90), [rotateSelectedBy]);

  const duplicateSelected = useCallback(() => {
    if (!selected) return;
    const src = projectRef.current.components.find((c) => c.id === selected);
    if (!src) return;
    const comps = projectRef.current.components;
    const seed = (Date.now() + Math.floor(Math.random() * 999)) % 1_000_000_000;
    const copy: WBComp = {
      ...src,
      id: `${src.kit}-${seed.toString(36)}`,
      label: nextLabel(comps, src.kit),
      x: clamp(src.x + 50, 70, 1130),
      y: clamp(src.y + 50, 80, 690),
      props: { ...src.props },
    };
    commit((p) => ({ ...p, template: 'custom', components: [...p.components, copy] }));
    setSelected(copy.id);
    addLog('wire', `Duplicated ${shortName(src.label)} as ${copy.label}.`);
    notify(`${copy.label} added`);
    playSound('click');
  }, [addLog, commit, mode, notify, selected]);

  const changeWireColor = (wireId: string, color: WireColorKey) => {
    commit((p) => ({ ...p, wires: p.wires.map((w) => (w.id === wireId ? { ...w, color } : w)) }));
  };

  const changeWireBend = (wireId: string, bend: number) => {
    live((p) => ({ ...p, wires: p.wires.map((w) => (w.id === wireId ? { ...w, bend } : w)) }));
  };

  const changeSpeed = (value: number) => {
    setSimSpeed(value);
    simSpeedRef.current = value;
    notify(`Simulation speed ${value}×`);
    playSound('click');
  };

  const deleteWire = (wireId: string) => {
    const wire = projectRef.current.wires.find((w) => w.id === wireId);
    commit((p) => ({ ...p, template: 'custom', wires: p.wires.filter((w) => w.id !== wireId) }));
    if (wire) addLog('info', `Deleted wire W${wire.number}.`);
    setSelectedWire(null);
    playSound('click');
  };

  /* --------------------------- canvas interactions ------------------------ */

  const cancelSelection = useCallback(() => {
    setWireStart(null);
    setSelected(null);
    setSelectedWire(null);
    setProbePick(false);
    setHoverTerm(null);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && key === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && key === 'd') {
        e.preventDefault();
        duplicateSelected();
        return;
      }
      if (e.key === 'Escape') {
        cancelSelection();
        return;
      }
      if (mode !== 'edit') return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteSelected();
      } else if (key === 'r') {
        e.preventDefault();
        if (e.shiftKey) rotateSelectedCCW(); else rotateSelected();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cancelSelection, deleteSelected, duplicateSelected, mode, redo, rotateSelected, rotateSelectedCCW, undo]);

  const handleCompPointerDown = (e: ReactPointerEvent, id: string) => {
    e.stopPropagation();
    const comp = projectRef.current.components.find((c) => c.id === id);
    if (!comp) return;
    setSelected(id);
    setSelectedWire(null);
    setSideTab('props');
    if (isInstrument(comp.kit) && mode !== 'edit') {
      setInstrumentId(id);
      playSound('click');
      return;
    }
    // Circuit buttons work in every mode: tap them on the schematic itself.
    if (comp.kit === 'pushbutton') {
      ensureAudio();
      playSound('click');
      if (comp.variant === 'estop') {
        const on = !runtimeRef.current.pressed[comp.id];
        updateRuntime((r) => ({ ...r, pressed: { ...r.pressed, [comp.id]: on } }));
        addLog(on ? 'warn' : 'info', on ? `E-STOP ${shortName(comp.label)} pressed — NC contact opens and latches.` : `E-STOP ${shortName(comp.label)} released.`);
      } else {
        pressFor(comp.id, 260);
      }
    } else if (mode !== 'edit') {
      if (comp.kit === 'mcb') {
        const open = !runtimeRef.current.mcbOpen[comp.id];
        updateRuntime((r) => ({ ...r, mcbOpen: { ...r.mcbOpen, [comp.id]: open } }));
        addLog(open ? 'warn' : 'ok', `MCB ${shortName(comp.label)} ${open ? 'switched OFF / opened' : 'closed / reset'}.`);
        playSound(open ? 'trip' : 'ok');
      } else if (comp.kit === 'overload' && runtimeRef.current.overloadTripped[comp.id]) {
        updateRuntime((r) => ({ ...r, overloadTripped: { ...r.overloadTripped, [comp.id]: false } }));
        addLog('ok', `Overload ${shortName(comp.label)} reset.`);
        playSound('click');
      } else if (comp.kit === 'contactor' && runtimeRef.current.contactorTripped[comp.id]) {
        updateRuntime((r) => ({ ...r, contactorTripped: { ...r.contactorTripped, [comp.id]: false } }));
        addLog('ok', `Contactor ${shortName(comp.label)} reset.`);
        playSound('click');
      }
    }
    if (mode === 'edit') {
      if (e.button !== 0) return;
      e.preventDefault();
      const w = clientToWorld(e.clientX, e.clientY);
      dragRef.current = { kind: 'comp', id, dx: comp.x - w.x, dy: comp.y - w.y, moved: false };
      historyArmed.current = false;
      try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* no capture */ }
    }
  };

  const handleTermPointerDown = (e: ReactPointerEvent, compId: string, term: string) => {
    e.stopPropagation();
    e.preventDefault();
    const point: WBTerminal = { comp: compId, term };
    const sameAsFirst = (p: WBTerminal | undefined) => !!p && p.comp === compId && p.term === term;

    // Probe mode: after picking a meter range.
    if (probePick) {
      let next: WBTerminal[];
      if (probes.length === 0) next = [point];
      else if (probes.length === 1) next = sameAsFirst(probes[0]) ? probes : [probes[0], point];
      else next = [point];
      setProbes(next);
      if (probePick && next.length === 2) setProbePick(false);
      playSound('click');
      return;
    }

    // Wire drawing in Edit mode.
    if (!wireStart) {
      setWireStart(point);
      setHoverWorld(null);
      playSound('click');
      return;
    }
    if (wireStart.comp === compId && wireStart.term === term) {
      setWireStart(null);
      return;
    }
    const existing = projectRef.current.wires.find((w) => {
      const fwd = w.from.comp === wireStart.comp && w.from.term === wireStart.term && w.to.comp === compId && w.to.term === term;
      const rev = w.to.comp === wireStart.comp && w.to.term === wireStart.term && w.from.comp === compId && w.from.term === term;
      return fwd || rev;
    });
    if (existing) {
      notify(`Terminals already linked by W${existing.number}`);
      setWireStart(null);
      return;
    }
    const start = wireStart;
    const number = Math.max(0, ...projectRef.current.wires.map((w) => w.number)) + 1;
    const wire = {
      id: `w-${start.comp}-${start.term}-${compId}-${term}-${Date.now().toString(36)}`,
      number,
      from: { comp: start.comp, term: start.term },
      to: { comp: compId, term },
      color: wireColor,
    };
    commit((p) => ({ ...p, template: 'custom', wires: [...p.wires, wire] }));
    const nameOf = (ref: WBTerminal) => {
      const c = projectRef.current.components.find((x) => x.id === ref.comp);
      return `${c ? shortName(c.label) : ref.comp}·${ref.term}`;
    };
    addLog('wire', `Wire W${number} added: ${nameOf(start)} → ${nameOf(point)} (${WIRE_COLORS[wireColor].label}).`);
    notify(`W${number} wired · ${nameOf(start)} → ${nameOf(point)}`);
    setWireStart(null);
    setHoverWorld(null);
    playSound('ok');
  };

  const startWireDrag = (e: ReactPointerEvent, id: string) => {
    const wire = projectRef.current.wires.find((w) => w.id === id);
    if (!wire) return;
    const a = termPosFor(projectRef.current, wire.from.comp, wire.from.term, viewRef.current);
    const b = termPosFor(projectRef.current, wire.to.comp, wire.to.term, viewRef.current);
    const bothVert = !!a && !!b && Math.abs(a.oy) >= Math.abs(a.ox) && Math.abs(b.oy) >= Math.abs(b.ox);
    const alignedV = !!a && !!b && Math.abs(a.x - b.x) < 1;
    const alignedH = !!a && !!b && Math.abs(a.y - b.y) < 1;
    // Straight aligned wires bend sideways (dx); offset channels bend along their axis.
    const vertical = alignedV ? false : alignedH ? true : bothVert;
    const w = clientToWorld(e.clientX, e.clientY);
    dragRef.current = { kind: 'wire-bend', id, wx: w.x, wy: w.y, bend0: wire.bend ?? 0, vertical, armed: false };
    historyArmed.current = false;
    try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* no capture */ }
  };

  const handleWirePointerDown = (e: ReactPointerEvent, id: string) => {
    if (viewRef.current === 'ar') return;
    e.stopPropagation();
    e.preventDefault();
    setSelectedWire(id);
    setSelected(null);
    setWireStart(null);
    setSideTab('props');
    startWireDrag(e, id);
    playSound('click');
  };

  const handleWireGripPointerDown = (e: ReactPointerEvent, id: string) => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedWire(id);
    setSelected(null);
    setWireStart(null);
    setSideTab('props');
    startWireDrag(e, id);
    playSound('click');
  };

  const handleWireEndPointerDown = (e: ReactPointerEvent, id: string, end: 'from' | 'to') => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedWire(id);
    setSelected(null);
    setWireStart(null);
    setSideTab('props');
    setWireDrop(null);
    dragRef.current = { kind: 'wire-end', id, end };
    try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* no capture */ }
    playSound('click');
  };

  const handleBgPointerDown = (e: ReactPointerEvent) => {
    setWireStart(null);
    setSelected(null);
    setSelectedWire(null);
    setHoverTerm(null);
    if (e.button !== 0 && e.button !== 1) return;
    e.preventDefault();
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      const pts = [...pointersRef.current.values()];
      const v1 = clientToView(pts[0].x, pts[0].y);
      const v2 = clientToView(pts[1].x, pts[1].y);
      pinchRef.current = {
        dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1,
        zoom,
        pan,
        midView: { x: (v1.x + v2.x) / 2, y: (v1.y + v2.y) / 2 },
      };
      dragRef.current = null;
      return;
    }
    dragRef.current = { kind: 'pan', sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y };
    try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* no capture */ }
  };

  const handleBgPointerMove = (e: ReactPointerEvent) => {
    if (wireStart) setHoverWorld(clientToWorld(e.clientX, e.clientY));
    if (pointersRef.current.has(e.pointerId)) pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2 && pinchRef.current) {
      const pts = [...pointersRef.current.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      const start = pinchRef.current;
      const nextZoom = clamp(Math.round(start.zoom * (dist / start.dist) * 100) / 100, 0.2, 4.4);
      const worldX = (start.midView.x - start.pan.x) / start.zoom;
      const worldY = (start.midView.y - start.pan.y) / start.zoom;
      setZoom(nextZoom);
      setPan({ x: start.midView.x - worldX * nextZoom, y: start.midView.y - worldY * nextZoom });
      return;
    }
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.kind === 'pan') {
      const startView = clientToView(drag.sx, drag.sy);
      const nowView = clientToView(e.clientX, e.clientY);
      setPan({ x: drag.px + (nowView.x - startView.x), y: drag.py + (nowView.y - startView.y) });
    } else if (drag.kind === 'wire-bend') {
      const w = clientToWorld(e.clientX, e.clientY);
      const dx = w.x - drag.wx;
      const dy = w.y - drag.wy;
      if (Math.abs(dx) + Math.abs(dy) < 2 / zoom) return;
      if (!drag.armed) {
        pastRef.current = [...pastRef.current.slice(-59), projectRef.current];
        futureRef.current = [];
        bumpHist();
        historyArmed.current = true;
        drag.armed = true;
      }
      const nextBend = clamp(Math.round(drag.bend0 + (drag.vertical ? dy : dx)), -360, 360);
      live((p) => ({ ...p, wires: p.wires.map((w) => (w.id === drag.id ? { ...w, bend: nextBend } : w)) }));
    } else if (drag.kind === 'wire-end') {
      const w = clientToWorld(e.clientX, e.clientY);
      const wire = projectRef.current.wires.find((x) => x.id === drag.id);
      if (!wire) return;
      const other = drag.end === 'from' ? wire.to : wire.from;
      const hit = nearestTerm(projectRef.current, viewRef.current, w.x, w.y, 34 / Math.max(0.6, zoom), other);
      setWireDrop(hit);
    } else {
      const w = clientToWorld(e.clientX, e.clientY);
      const nx = clamp(snap(w.x + drag.dx), 70, 1130);
      const ny = clamp(snap(w.y + drag.dy), 80, 690);
      const cur = projectRef.current.components.find((c) => c.id === drag.id);
      if (!cur || (cur.x === nx && cur.y === ny)) return;
      if (!historyArmed.current) {
        pastRef.current = [...pastRef.current.slice(-59), projectRef.current];
        futureRef.current = [];
        bumpHist();
        historyArmed.current = true;
        drag.moved = true;
      }
      const mx = nx - cur.x;
      const my = ny - cur.y;
      live((p) => {
        let sch = p.sch;
        if (sch) {
          const terms = { ...(sch.terms ?? {}) };
          const parts = { ...(sch.parts ?? {}) };
          for (const [k, v] of Object.entries(terms)) if (k.startsWith(`${drag.id}:`)) terms[k] = { x: v.x + mx, y: v.y + my };
          for (const [k, v] of Object.entries(parts)) if (k.startsWith(`${drag.id}:`)) parts[k] = { x: v.x + mx, y: v.y + my };
          sch = { terms, parts };
        }
        return {
          ...p,
          template: 'custom',
          sch,
          components: p.components.map((c) => (c.id === drag.id ? { ...c, x: nx, y: ny } : c)),
        };
      });
    }
  };

  const handleBgPointerUp = (e: ReactPointerEvent) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
    const drag = dragRef.current;
    if (drag?.kind === 'wire-end') {
      const wire = projectRef.current.wires.find((w) => w.id === drag.id);
      const target = wireDrop;
      if (wire && target) {
        const other = drag.end === 'from' ? wire.to : wire.from;
        if (target.comp !== other.comp || target.term !== other.term) {
          const nextFrom = drag.end === 'from' ? target : wire.from;
          const nextTo = drag.end === 'to' ? target : wire.to;
          const dup = projectRef.current.wires.some((w) => w.id !== wire.id && ((w.from.comp === nextFrom.comp && w.from.term === nextFrom.term && w.to.comp === nextTo.comp && w.to.term === nextTo.term) || (w.to.comp === nextFrom.comp && w.to.term === nextFrom.term && w.from.comp === nextTo.comp && w.from.term === nextTo.term)));
          if (dup) {
            notify('Those terminals are already linked by another wire');
          } else {
            commit((p) => ({ ...p, template: 'custom', wires: p.wires.map((w) => (w.id === wire.id ? { ...w, from: { ...nextFrom }, to: { ...nextTo }, bend: 0 } : w)) }));
            addLog('wire', `Wire W${wire.number} moved: ${wireName(projectRef.current, nextFrom)} → ${wireName(projectRef.current, nextTo)}.`);
            notify(`W${wire.number} reconnected`);
            playSound('ok');
          }
        }
      }
      setWireDrop(null);
    }
    dragRef.current = null;
    historyArmed.current = false;
    try { svgRef.current?.releasePointerCapture(e.pointerId); } catch { /* no capture */ }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const key = e.dataTransfer.getData('text/plain');
    if (!key) return;
    const w = clientToWorld(e.clientX, e.clientY);
    addComponent(key, { x: w.x, y: w.y });
  };

  /* ------------------------------ save / load ----------------------------- */

  const saveToProjects = () => {
    const proj = projectRef.current;
    const saved = saveProject({ id: savedProjectId, name: proj.name || 'Untitled circuit', project: proj, settings: settingsRef.current, source: loadRequest.kind === 'example' ? loadRequest.title : undefined });
    setSavedProjectId(saved.id);
    void cloudSet('projects', listProjects());
    addLog('ok', `Saved “${saved.name}” to My Projects (${proj.components.length} parts, ${proj.wires.length} wires).`);
    notify('Saved to My Projects');
    playSound('ok');
  };

  const exportFile = () => {
    const payload = JSON.stringify({ version: 1, project: projectRef.current, settings: settingsRef.current }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (projectRef.current.name || 'circuit').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
    a.href = url;
    a.download = `${safeName || 'circuit'}.voltlab.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    addLog('ok', `Exported ${safeName || 'circuit'}.voltlab.json.`);
    notify('Project file downloaded');
  };

  const renameProject = (name: string) => {
    live((p) => ({ ...p, name }));
  };

  const loadFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result)) as { project?: unknown; settings?: Partial<WBSettings> };
        if (!isValidProject(raw.project)) throw new Error('Not a Circuit Studio file');
        const next = sanitizeProject(raw.project);
        const nextSettings: WBSettings = {
          supplyV: clamp(Number(raw.settings?.supplyV) || 415, 360, 450),
          loadPct: clamp(Number(raw.settings?.loadPct) || 1, 0, 2.5),
        };
        pastRef.current = [];
        futureRef.current = [];
        bumpHist();
        prevSolvedRef.current = null;
        setProjectBoth(next);
        setSettingsBoth(nextSettings);
        updateRuntime(() => defaultRuntime());
        timersRef.current = {};
        warnRef.current = {};
        clockRef.current = 0;
        setClock(0);
        setSelected(null);
        setSelectedWire(null);
        setWireStart(null);
        setProbes([]);
        setProbePick(false);
        setInstrumentId(null);
        setSavedProjectId(undefined);
        fitFor(next, orientation);
        logId.current += 1;
        setLogs([{ id: logId.current, sim: 0, kind: 'ok', text: `Loaded ${next.name}: ${next.components.length} parts, ${next.wires.length} wires.` }]);
        notify(`Loaded ${next.name}`);
        playSound('ok');
      } catch {
        addLog('bad', 'Could not load that file. Choose a .voltlab.json project saved from Circuit Studio.');
        notify('Could not load file');
      }
    };
    reader.onerror = () => notify('Could not read file');
    reader.readAsText(file);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await shellRef.current?.requestFullscreen();
        const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
        try { await orientation.lock?.('landscape'); } catch { /* orientation lock is optional */ }
      } else {
        const orientation = screen.orientation as ScreenOrientation & { unlock?: () => void };
        try { orientation.unlock?.(); } catch { /* ignore */ }
        await document.exitFullscreen();
      }
    } catch {
      notify('Fullscreen is not available here');
    }
  };

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) {
      ensureAudio();
      const play: SoundName = 'ok';
      playSound(play);
      notify('Sound on');
    } else {
      notify('Sound muted');
    }
  };

  /* -------------------------------- derived ------------------------------- */

  const activeComp = selected ? project.components.find((c) => c.id === selected) ?? null : null;
  const activeWire = selectedWire ? project.wires.find((w) => w.id === selectedWire) ?? null : null;
  const compCount = project.components.length;
  const motorList = Object.values(solved.motors);
  const anyMotor = motorList.some((m) => m.on);
  const totalCurrent = motorList.reduce((s, m) => s + (m.on ? m.current : 0), 0);
  const faultCount = (runtime.shortFault ? 1 : 0) + (runtime.overvoltage ? 1 : 0) + (runtime.phaseLoss ? 1 : 0)
    + Object.values(runtime.mcbOpen).filter(Boolean).length
    + Object.values(runtime.overloadTripped).filter(Boolean).length
    + Object.values(runtime.contactorTripped).filter(Boolean).length
    + Object.values(runtime.fusesBlown).filter(Boolean).length;
  const running = mode === 'run';
  const runClock = `${Math.floor(clock / 60).toString().padStart(2, '0')}:${Math.floor(clock % 60).toString().padStart(2, '0')}`;
  const hasOverload = project.components.some((c) => c.kit === 'overload');
  const hasFuse = project.components.some((c) => c.kit === 'fuse');
  const probeBeep = meterMode === 'cont' && meterReading(project, solved, probes, meterMode).continuity;
  const lastBeepRef = useRef(false);

  useEffect(() => {
    if (probeBeep && !lastBeepRef.current) playSound('beep');
    lastBeepRef.current = probeBeep;
  }, [probeBeep]);

  const libGroup = LIBRARY.find((g) => g.key === libCat) ?? LIBRARY[0];
  const libItems = libQuery.trim()
    ? LIBRARY.flatMap((g) => g.items).filter((i) => `${i.title} ${i.sub} ${i.key}`.toLowerCase().includes(libQuery.trim().toLowerCase()))
    : libGroup.items;
  const popupComp = instrumentId ? project.components.find((c) => c.id === instrumentId) ?? null : null;
  const wiredProbes = popupComp ? probesFromWires(project, popupComp.id) : [];
  const meterProbes = wiredProbes.length >= 2 ? wiredProbes.slice(0, 2) : probes;
  const clampProbe = wiredProbes[0] ?? probes[0];
  const isEditing = mode === 'edit';
  const selectedPorts = activeComp ? terminalDefs(activeComp) : [];

  return (
    <div ref={shellRef} className={`wb-shell ${isFs ? 'is-fs' : ''} ${view === 'ar' ? 'is-ar' : ''}`}>
      <header className="wb-head">
        <div className="wb-head-title">
          <span className="wb-logo"><PencilLine size={18} /></span>
          <div className="min-w-0">
            <span className="wb-kicker">CIRCUIT STUDIO</span>
            <div className="wb-title-row">
              <input
                className="wb-project-name"
                value={project.name}
                onChange={(e) => renameProject(e.target.value)}
                aria-label="Project name"
                placeholder="Untitled circuit"
                maxLength={48}
              />
              <span className={`wb-head-sub ${running ? 'run' : ''}`}><i />{running ? `Running · ${runClock}` : loadRequest.kind === 'example' ? 'Example circuit' : savedAt ? `Saved ${savedAt}` : 'Draft'}</span>
            </div>
          </div>
        </div>
        <div className="wb-head-actions">
          <button type="button" className="wb-head-btn primary" onClick={saveToProjects} title="Save to My Projects and sync"><Download size={15} /><span>Save project</span></button>
          <button type="button" className="wb-head-btn" onClick={() => loadTemplate('blank')} title="New blank sheet"><BookOpen size={15} /><span>New blank</span></button>
          {onOpenExamples && <button type="button" className="wb-head-btn wb-hide-sm" onClick={onOpenExamples} title="Load an example"><BookOpen size={15} /><span>Examples</span></button>}
          {onOpenProjects && <button type="button" className="wb-head-btn wb-hide-sm" onClick={onOpenProjects} title="Open My Projects"><FolderOpen size={15} /><span>Projects</span></button>}
          <button type="button" className="wb-head-btn wb-hide-sm" onClick={exportFile} title="Export project file (.voltlab.json)"><Download size={15} /><span>Export</span></button>
          <button type="button" className="wb-head-btn wb-hide-sm" onClick={() => fileInputRef.current?.click()} title="Import project file"><Upload size={15} /><span>Import</span></button>
          <input ref={fileInputRef} type="file" accept=".json,application/json" className="wb-hidden-file" onChange={(e) => { const f = e.target.files?.[0]; if (f) loadFile(f); e.target.value = ''; }} />
          <div className="wb-head-sep" />
          <button type="button" className="wb-head-icon" onClick={undo} disabled={pastRef.current.length === 0} title="Undo (Ctrl+Z)" aria-label="Undo"><Undo2 size={16} /></button>
          <button type="button" className="wb-head-icon" onClick={redo} disabled={futureRef.current.length === 0} title="Redo (Ctrl+Shift+Z)" aria-label="Redo"><Redo2 size={16} /></button>
          <button type="button" className="wb-head-icon wb-hide-sm" onClick={toggleSound} title={soundOn ? 'Mute sounds' : 'Turn sounds on'} aria-label={soundOn ? 'Mute sounds' : 'Turn sounds on'} aria-pressed={soundOn}>{soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}</button>
          <button type="button" className="wb-head-icon wb-hide-sm" onClick={() => void toggleFullscreen()} title="Fullscreen" aria-label="Fullscreen">{isFs ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>
          <button type="button" className={`wb-run-btn ${running ? 'running' : ''}`} onClick={() => changeMode(running ? 'edit' : 'run')} title={running ? 'Stop simulation' : 'Run simulation'}>
            {running ? <><Square size={14} /> Stop</> : <><Play size={14} /> Run</>}
          </button>
        </div>
      </header>

      {toast && <div className="wb-toast" role="status">{toast}</div>}

      <div className="wb-grid">
        <aside className={`wb-library ${mobileLibOpen ? 'open' : ''}`} aria-label="Component library">
          <button type="button" className="wb-lib-toggle" onClick={() => setMobileLibOpen((v) => !v)} aria-expanded={mobileLibOpen}>
            <span><Box size={15} /> Component library</span>
            <small>{mobileLibOpen ? 'Hide' : 'Show parts'}</small>
          </button>
          <div className="wb-lib-inner">
            <div className="wb-panel-head">
              <span className="wb-kicker">COMPONENTS · INSIDE THE EDITOR</span>
              <b>Tap to add · drag onto the sheet</b>
            </div>
            <label className="wb-lib-search">
              <Search size={13} />
              <input value={libQuery} onChange={(e) => setLibQuery(e.target.value)} placeholder="Search parts or instruments…" aria-label="Search parts" />
              {libQuery && <button type="button" onClick={() => setLibQuery('')} aria-label="Clear search"><X size={12} /></button>}
            </label>
            <div className="wb-lib-cats" role="group" aria-label="Library category">
              {LIBRARY.map((g) => (
                <button key={g.key} type="button" className={libCat === g.key && !libQuery ? 'on' : ''} onClick={() => { setLibCat(g.key); setLibQuery(''); }}>{g.title.split(' ')[0]}</button>
              ))}
            </div>
            <div className="wb-lib-list">
              {libItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className="wb-lib-item"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', item.key);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onClick={() => addComponent(item.key)}
                  title={`Add ${item.title} — ${item.sub}`}
                >
                  <i className={`wb-lib-glyph glyph-${item.kit}`} />
                  <span><b>{item.title}</b><small>{item.sub}</small></span>
                </button>
              ))}
            </div>
            <p className="wb-lib-foot"><Grid3X3 size={12} /> 10 px snap grid · orthogonal wires · meters and scopes live in Instruments — add one, then wire its probe terminals.</p>
          </div>
        </aside>

        <section className="wb-center" aria-label="Workbench canvas and instruments">
          <div className="wb-toolbar">
            <div className="wb-viewtabs" role="tablist" aria-label="Diagram view">
              <button type="button" role="tab" aria-selected={view === 'schematic'} className={view === 'schematic' ? 'on' : ''} onClick={() => changeView('schematic')}><CircuitBoard size={14} /> Schematic</button>
              <button type="button" role="tab" aria-selected={view === 'wiring'} className={view === 'wiring' ? 'on' : ''} onClick={() => changeView('wiring')}><Cable size={14} /> Wiring</button>
              <button type="button" role="tab" aria-selected={view === 'ar'} className={view === 'ar' ? 'on' : ''} onClick={() => changeView('ar')}><Box size={14} /> 3D</button>
            </div>
            <div className="wb-tools">
              {isEditing && (
                <div className="wb-wire-colors" role="group" aria-label="New wire colour">
                  {(Object.keys(WIRE_COLORS) as WireColorKey[]).map((c) => (
                    <button key={c} type="button" className={`wb-swatch ${wireColor === c ? 'on' : ''}`} style={{ background: WIRE_COLORS[c].stroke }} title={`Wire: ${WIRE_COLORS[c].label}`} aria-label={`Wire colour ${WIRE_COLORS[c].label}`} aria-pressed={wireColor === c} onClick={() => { setWireColor(c); playSound('click'); }} />
                  ))}
                </div>
              )}
              <div className="wb-tool-group">
                <button type="button" className={`wb-tool-btn ${gridOn ? 'on' : ''}`} onClick={() => setGridOn((v) => !v)} title="Show or hide grid" aria-pressed={gridOn}><Grid3X3 size={15} /></button>
                <button type="button" className="wb-tool-btn" onClick={rotateSelectedCCW} disabled={!activeComp} title="Rotate selected part 90° left" aria-label="Rotate left"><RotateCcw size={15} /></button>
                <button type="button" className="wb-tool-btn" onClick={rotateSelected} disabled={!activeComp} title="Rotate selected part 90° right (R)" aria-label="Rotate right"><RotateCw size={15} /></button>
                <button type="button" className="wb-tool-btn" onClick={duplicateSelected} disabled={!activeComp} title="Duplicate selected part (Ctrl+D)" aria-label="Duplicate selected part"><Copy size={15} /></button>
                <button type="button" className="wb-tool-btn danger" onClick={deleteSelected} disabled={!activeComp && !activeWire} title="Delete selected part or wire" aria-label="Delete selected"><Trash2 size={15} /></button>
              </div>
              <div className="wb-zoom-tools">
                <button type="button" className="wb-tool-btn" onClick={() => zoomAt(0.9)} title="Zoom out" aria-label="Zoom out"><ZoomOut size={15} /></button>
                <input type="range" className="wb-zoom-range" min={0.2} max={4.4} step={0.05} value={zoom} onChange={(e) => setZoomTo(Number(e.target.value))} aria-label="Zoom percent" />
                <span>{Math.round(zoom * 100)}%</span>
                <button type="button" className="wb-tool-btn" onClick={() => zoomAt(1.1)} title="Zoom in" aria-label="Zoom in"><ZoomIn size={15} /></button>
                <button type="button" className="wb-tool-btn" onClick={resetView} title="Fit circuit to view" aria-label="Fit view"><Maximize2 size={14} /></button>
              </div>
              <div className="wb-tool-group wb-orient" role="group" aria-label="Orientation">
                <button type="button" className={`wb-text-btn ${orientation === 'landscape' ? 'on' : ''}`} onClick={() => changeOrientation('landscape')} title="Landscape sheet"><Monitor size={14} /> Landscape</button>
                <button type="button" className={`wb-text-btn ${orientation === 'portrait' ? 'on' : ''}`} onClick={() => changeOrientation('portrait')} title="Portrait sheet"><Smartphone size={14} /> Portrait</button>
              </div>
              <label className="wb-speed" title="Simulation speed">
                <Gauge size={14} />
                <span>Speed</span>
                <select value={simSpeed} onChange={(e) => changeSpeed(Number(e.target.value))} aria-label="Simulation speed">
                  <option value={0.25}>0.25×</option>
                  <option value={0.5}>0.5×</option>
                  <option value={1}>1×</option>
                  <option value={2}>2×</option>
                  <option value={4}>4×</option>
                </select>
              </label>
              <div className="wb-tool-group wb-inst-add" role="group" aria-label="Quick add instruments">
                <button type="button" className="wb-text-btn" onClick={() => addInstrument('dmm')} title="Add a multimeter part"><Gauge size={14} /> + DMM</button>
                <button type="button" className="wb-text-btn" onClick={() => addInstrument('scope')} title="Add an oscilloscope part"><CircuitBoard size={14} /> + Scope</button>
              </div>
            </div>
          </div>

          <div className="wb-hintbar">
            <span className="wb-hint-main">
              {probePick || probes.length === 1
                ? <><Camera size={13} /> Probe mode: tap two terminals with the RED and BLACK probes.</>
                : wireStart
                  ? <>Wire started at <b>{wireStart.term}</b> — tap a second terminal to finish, or press Esc to cancel.</>
                  : <>Tap terminals to wire. Drag a wire or its round grip to bend it. Tap Start/Stop on the diagram to run. Press <kbd>R</kbd> to rotate, <kbd>Del</kbd> to delete.</>}
            </span>
            <span className="wb-hint-side">{probePick && <button type="button" className="wb-mini-btn" onClick={() => setProbePick(false)}>Cancel probe</button>} Wheel / pinch zooms 20–440% · drag to pan</span>
          </div>

          <div className={`wb-stage wb-stage-${view} ${orientation === 'portrait' ? 'wb-stage-portrait' : 'wb-stage-landscape'}`}>
            {view === 'ar' && (
              <>
                <video ref={videoRef} className={`wb-ar-video ${cameraState === 'on' ? 'on' : ''}`} autoPlay muted playsInline aria-hidden="true" />
                <div className="wb-ar-hud">
                  <span className="wb-ar-chip"><i className={cameraState === 'on' ? 'on' : ''} />{cameraState === 'on' ? 'AR CAMERA LIVE · 3D PANEL OVERLAY' : cameraState === 'starting' ? 'OPENING CAMERA…' : cameraState === 'error' ? 'CAMERA UNAVAILABLE · 3D PREVIEW' : '3D PREVIEW · START AR CAMERA TO PLACE IN YOUR ROOM'}</span>
                  {cameraState !== 'on' && cameraState !== 'starting' && (
                    <button type="button" className="wb-ar-btn" onClick={() => void startCamera()}><Camera size={14} /> {cameraState === 'error' ? 'Retry camera' : 'Start AR camera'}</button>
                  )}
                  {cameraState === 'on' && <button type="button" className="wb-ar-btn" onClick={stopCamera}>Stop camera</button>}
                </div>
              </>
            )}
            <div
              className={`wb-canvas-wrap ${view === 'ar' ? 'ar-tilt' : ''}`}
              onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }}
              onDrop={handleDrop}
            >
              <WorkbenchCanvas
                project={project}
                runtime={runtime}
                solved={solved}
                view={view}
                editing={isEditing}
                selected={selected}
                selectedWire={selectedWire}
                wireColor={wireColor}
                wireStart={wireStart}
                hoverWorld={hoverWorld}
                hoverTerm={hoverTerm}
                probes={probes}
                gridOn={gridOn}
                zoom={zoom}
                pan={pan}
                viewW={viewNow().w}
                viewH={viewNow().h}
                svgRef={svgRef}
                onCompPointerDown={handleCompPointerDown}
                onTermPointerDown={handleTermPointerDown}
                onWirePointerDown={handleWirePointerDown}
                onWireGripPointerDown={handleWireGripPointerDown}
                onWireEndPointerDown={handleWireEndPointerDown}
                onTermHover={setHoverTerm}
                onBgPointerDown={handleBgPointerDown}
                onBgPointerMove={handleBgPointerMove}
                onBgPointerUp={handleBgPointerUp}
                onWheel={handleWheel}
                wireDropTerm={wireDrop}
              />
              {activeWire && (
                <div className="wb-wirebar" role="status">
                  <span><b>W{activeWire.number}</b> · Drag the wire or its round grip to bend it. Drag an end onto another terminal to move it.</span>
                  <button type="button" className="wb-mini-btn" onClick={() => { commit((p) => ({ ...p, wires: p.wires.map((w) => (w.id === activeWire.id ? { ...w, bend: 0 } : w)) })); playSound('click'); }}>Straighten</button>
                  <button type="button" className="wb-mini-btn danger" onClick={() => deleteWire(activeWire.id)}>Delete</button>
                </div>
              )}
              {compCount === 0 && (
                <div className="wb-empty">
                  <Box size={26} />
                  <b>Blank sheet</b>
                  <span>Add a supply first, then parts from the library below. Tap a part to place it. Tap two terminals to draw a wire.</span>
                </div>
              )}
            </div>
          </div>
        </section>

        <aside className="wb-side" aria-label="Inspector, faults and event log">
          <div className="wb-side-tabs" role="tablist" aria-label="Inspector panels">
            <button type="button" role="tab" aria-selected={sideTab === 'props'} className={sideTab === 'props' ? 'on' : ''} onClick={() => setSideTab('props')}>Properties</button>
            <button type="button" role="tab" aria-selected={sideTab === 'drc'} className={sideTab === 'drc' ? 'on' : ''} onClick={() => setSideTab('drc')}>DRC{drcErrors + drcWarnings > 0 ? <i>{drcErrors + drcWarnings}</i> : null}</button>
            <button type="button" role="tab" aria-selected={sideTab === 'faults'} className={sideTab === 'faults' ? 'on' : ''} onClick={() => setSideTab('faults')}>Faults{faultCount > 0 ? <i>{faultCount}</i> : null}</button>
            <button type="button" role="tab" aria-selected={sideTab === 'log'} className={sideTab === 'log' ? 'on' : ''} onClick={() => setSideTab('log')}>Log<span>{logs.length}</span></button>
          </div>
          <div className="wb-side-body">
            {sideTab === 'props' && (
              activeComp ? (
                <div className="wb-props">
                  <div className="wb-prop-head">
                    <span className="wb-kicker">{activeComp.kit.toUpperCase()} · {activeComp.id.toUpperCase()}</span>
                    <h2>{activeComp.label}</h2>
                  </div>

                  <label className="wb-field"><span>Name tag</span><input type="text" value={activeComp.label} maxLength={26} disabled={false} onChange={(e) => renameComp(activeComp.id, e.target.value)} /></label>

                  {activeComp.kit === 'contactor' && (
                    <>
                      <label className="wb-field"><span>Frame & auxiliary contacts</span>
                        <select value={activeComp.variant} disabled={false} onChange={(e) => { const o = CONTACTOR_OPTIONS.find((x) => x.value === e.target.value); if (o) changeCompVariant(activeComp.id, o.value, { ratedA: o.ratedA, aux: o.aux }); }}>
                          {CONTACTOR_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </label>
                      <div className="wb-spec-grid">
                        <div><span>Frame current</span><b>{activeComp.props.ratedA ?? 12} A AC-3</b></div>
                        <div><span>Coil</span><b>A1–A2 · {activeComp.props.coilV ?? 230} V~</b></div>
                        <div><span>Main contacts</span><b>3 NO · 1–2 / 3–4 / 5–6</b></div>
                        <div><span>Aux contacts</span><b>{activeComp.props.aux === 'none' ? 'none' : activeComp.props.aux === '1NO' ? '13–14 NO' : activeComp.props.aux === '1NO1NC' ? '13–14 NO · 21–22 NC' : '2 NO · 2 NC'}</b></div>
                        <div><span>Coil resistance</span><b>≈ 178 Ω</b></div>
                        <div><span>State</span><b className={solved.coils[activeComp.id] ? 'ok' : ''}>{runtime.contactorTripped[activeComp.id] ? 'TRIPPED' : solved.coils[activeComp.id] ? 'ENERGISED' : 'OPEN'}</b></div>
                      </div>
                      <div className="wb-live-grid">
                        <div><span>A1–A2 voltage</span><b>{coilVoltage(solved, activeComp)} V</b></div>
                        <div><span>Holding current</span><b>{solved.coils[activeComp.id] ? '42 mA' : '0 mA'}</b></div>
                      </div>
                    </>
                  )}

                  {activeComp.kit === 'mcb' && (
                    <>
                      <label className="wb-field"><span>Rated current (C curve)</span>
                        <select value={String(activeComp.props.ratedA ?? 16)} disabled={false} onChange={(e) => { const a = Number(e.target.value); changeCompVariant(activeComp.id, `C${a}`, { ratedA: a }); }}>
                          {MCB_RATINGS.map((a) => <option key={a} value={a}>C{a} · {a} A · 3-pole</option>)}
                        </select>
                      </label>
                      <div className="wb-spec-grid">
                        <div><span>Poles</span><b>3P · 1–2 / 3–4 / 5–6</b></div>
                        <div><span>Rated voltage</span><b>400/415 V~</b></div>
                        <div><span>Breaking capacity</span><b>6 kA · IEC 60898</b></div>
                        <div><span>Thermal magnetic</span><b>C curve · 5–10 × In</b></div>
                        <div><span>State</span><b className={runtime.mcbOpen[activeComp.id] ? 'bad' : 'ok'}>{runtime.mcbOpen[activeComp.id] ? 'OFF / TRIPPED' : 'ON / CLOSED'}</b></div>
                        <div><span>Contact resistance</span><b>≈ 0.02 Ω</b></div>
                      </div>
                    </>
                  )}

                  {activeComp.kit === 'overload' && (() => {
                    const min = activeComp.props.overloadMin ?? 5.5;
                    const max = activeComp.props.overloadMax ?? 8;
                    const set = activeComp.props.overloadSet ?? max;
                    return (
                      <>
                        <label className="wb-field"><span>Thermal range</span>
                          <select value={activeComp.variant} disabled={false} onChange={(e) => { const o = OL_OPTIONS.find((x) => x.value === e.target.value); if (o) changeCompVariant(activeComp.id, o.value, { overloadMin: o.min, overloadMax: o.max, overloadSet: o.max }); }}>
                            {OL_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                        </label>
                        <label className="wb-field range"><span>Current dial <b>{set.toFixed(1)} A</b></span>
                          <input type="range" min={min} max={max} step={0.1} value={set} disabled={false} onChange={(e) => liveProps(activeComp.id, { overloadSet: Number(e.target.value) })} aria-label="Overload current setting" />
                          <small>{min.toFixed(1)} A … {max.toFixed(1)} A · trips after 1.6 s above the dial</small>
                        </label>
                        <div className="wb-spec-grid">
                          <div><span>Poles</span><b>3P thermal · 1–2 / 3–4 / 5–6</b></div>
                          <div><span>Auxiliary</span><b>95–96 NC · 97–98 NO</b></div>
                          <div><span>State</span><b className={runtime.overloadTripped[activeComp.id] ? 'bad' : 'ok'}>{runtime.overloadTripped[activeComp.id] ? 'TRIPPED · 95–96 OPEN' : 'HEALTHY · 95–96 CLOSED'}</b></div>
                          <div><span>Differential</span><b>Class 10A · phase loss protection</b></div>
                        </div>
                      </>
                    );
                  })()}

                  {activeComp.kit === 'pushbutton' && (
                    <>
                      <label className="wb-field"><span>Contact block</span>
                        <select value={activeComp.variant} disabled={false} onChange={(e) => changeCompVariant(activeComp.id, e.target.value, {})}>
                          {PB_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </label>
                      <div className="wb-spec-grid">
                        <div><span>Contact terminals</span><b>{activeComp.variant === 'start' ? '3–4 · NO' : '1–2 · NC'}</b></div>
                        <div><span>Operation</span><b>{activeComp.variant === 'estop' ? 'Latching · twist / RESET' : 'Momentary spring return'}</b></div>
                        <div><span>Rated insulation</span><b>400 V · 10 A AC-15</b></div>
                        <div><span>State</span><b className={runtime.pressed[activeComp.id] ? 'warn' : ''}>{runtime.pressed[activeComp.id] ? (activeComp.variant === 'start' ? 'PRESSED · CLOSED' : 'PRESSED · OPEN') : activeComp.variant === 'start' ? 'OPEN' : 'CLOSED'}</b></div>
                      </div>
                    </>
                  )}

                  {activeComp.kit === 'lamp' && (
                    <>
                      <label className="wb-field"><span>Lens colour & meaning</span>
                        <select value={activeComp.variant} disabled={false} onChange={(e) => changeCompVariant(activeComp.id, e.target.value, {})}>
                          {LAMP_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </label>
                      <div className="wb-spec-grid">
                        <div><span>Rated voltage</span><b>230 V~ · {activeComp.props.coilV ?? 230} V coil</b></div>
                        <div><span>Power</span><b>20 W · ≈ 87 mA</b></div>
                        <div><span>Resistance</span><b>≈ 1.2 kΩ (warm)</b></div>
                        <div><span>State</span><b className={solved.lamps[activeComp.id] ? 'ok' : ''}>{solved.lamps[activeComp.id] ? 'LIT' : 'OFF'}</b></div>
                      </div>
                      <p className="wb-prop-note">Colour psychology: green = run / healthy, red = stop / danger, amber = warning / ready, blue = information.</p>
                    </>
                  )}

                  {activeComp.kit === 'motor' && (() => {
                    const m = solved.motors[activeComp.id];
                    return (
                      <>
                        <label className="wb-field"><span>Motor rating</span>
                          <select value={activeComp.variant} disabled={false} onChange={(e) => { const o = MOTOR_OPTIONS.find((x) => x.value === e.target.value); if (o) changeCompVariant(activeComp.id, o.value, { kw: o.kw, fla: o.fla, ratedA: o.ratedA }); }}>
                            {MOTOR_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label} · 415 V</option>)}
                          </select>
                        </label>
                        <div className="wb-spec-grid">
                          <div><span>Rated voltage</span><b>415 V~ · 3 phases</b></div>
                          <div><span>Rated power</span><b>{activeComp.props.kw ?? 3} kW</b></div>
                          <div><span>Full-load current</span><b>{activeComp.props.fla ?? 6.8} A</b></div>
                          <div><span>Rated speed</span><b>1440 rpm · 4-pole</b></div>
                          <div><span>Power factor</span><b>0.86 · η 86%</b></div>
                          <div><span>Winding resistance</span><b>≈ 14.5 Ω per phase</b></div>
                        </div>
                        <div className="wb-live-grid">
                          <div><span>Voltage U–V</span><b>{m?.on ? `${m.voltage.toFixed(0)} V` : '0 V'}</b></div>
                          <div><span>Line current</span><b>{m?.on ? `${m.current.toFixed(2)} A` : '0.00 A'}</b></div>
                          <div><span>Shaft speed</span><b>{m?.on ? `${Math.round(m.rpm)} rpm` : '0 rpm'}</b></div>
                          <div><span>Slip</span><b>{m?.on ? `${(((1500 - m.rpm) / 1500) * 100).toFixed(1)} %` : '—'}</b></div>
                        </div>
                      </>
                    );
                  })()}

                  {activeComp.kit === 'fuse' && (
                    <>
                      <label className="wb-field"><span>Fuse rating (gG)</span>
                        <select value={String(activeComp.props.ratedA ?? 2)} disabled={false} onChange={(e) => { const a = Number(e.target.value); changeCompVariant(activeComp.id, `${a}A`, { ratedA: a }); }}>
                          {FUSE_OPTIONS.map((a) => <option key={a} value={a}>{a} A · 500 V~ · 10 × 38 mm</option>)}
                        </select>
                      </label>
                      <div className="wb-spec-grid">
                        <div><span>Rated current</span><b>{activeComp.props.ratedA ?? 2} A gG</b></div>
                        <div><span>Breaking capacity</span><b>100 kA</b></div>
                        <div><span>Voltage drop</span><b>&lt; 0.2 V at rated current</b></div>
                        <div><span>State</span><b className={runtime.fusesBlown[activeComp.id] ? 'bad' : 'ok'}>{runtime.fusesBlown[activeComp.id] ? 'BLOWN · OPEN' : 'HEALTHY'}</b></div>
                      </div>
                    </>
                  )}

                  {activeComp.kit === 'supply' && (
                    <>
                      <div className="wb-spec-grid">
                        <div><span>Line voltage</span><b>{settings.supplyV} V~ · 50 Hz</b></div>
                        <div><span>Phase voltage</span><b>{(settings.supplyV / Math.sqrt(3)).toFixed(0)} V~ (L–N)</b></div>
                        <div><span>Configuration</span><b>3P + N + PE · TN-S</b></div>
                        <div><span>Live line voltage</span><b className={runtime.overvoltage ? 'bad' : ''}>{solved.lineV.toFixed(0)} V{runtime.overvoltage ? ' · SURGE' : ''}</b></div>
                      </div>
                      <p className="wb-prop-note">Use the Supply voltage slider under the operator bar to change the source continuously. Overvoltage fault injection adds +15%.</p>
                    </>
                  )}

                  <div className="wb-term-list">
                    <span className="wb-kicker">TERMINALS · {selectedPorts.length}</span>
                    <div>{selectedPorts.map((t) => <code key={t.term} className={terminalVoltageClass(solved, activeComp.id, t.term)}>{t.label}</code>)}</div>
                  </div>

                  {isInstrument(activeComp.kit) && (
                    <button type="button" className="wb-btn primary-wide" onClick={() => setInstrumentId(activeComp.id)}><Gauge size={14} /> Open instrument panel</button>
                  )}
                  <div className="wb-prop-actions">
                    <button type="button" className="wb-btn" onClick={rotateSelected} disabled={false}><RotateCw size={14} /> Rotate 90°</button>
                    <button type="button" className="wb-btn" onClick={duplicateSelected} disabled={false}><Copy size={14} /> Duplicate</button>
                    <button type="button" className="wb-btn danger" onClick={deleteSelected} disabled={false}><Trash2 size={14} /> Delete</button>
                  </div>
                  {!isEditing && <p className="wb-prop-note">Switch to <b>Edit</b> to change properties or wiring. Run and View keep connections safe.</p>}
                </div>
              ) : activeWire ? (
                <div className="wb-props">
                  <div className="wb-prop-head">
                    <span className="wb-kicker">WIRE · W{activeWire.number}</span>
                    <h2>{wireName(project, activeWire.from)} → {wireName(project, activeWire.to)}</h2>
                  </div>
                  <label className="wb-field"><span>Conductor colour</span>
                    <select value={activeWire.color} disabled={false} onChange={(e) => changeWireColor(activeWire.id, e.target.value as WireColorKey)}>
                      {(Object.keys(WIRE_COLORS) as WireColorKey[]).map((c) => <option key={c} value={c}>{WIRE_COLORS[c].label}</option>)}
                    </select>
                  </label>
                  <label className="wb-field range"><span>Route bend <b>{activeWire.bend ?? 0} px</b></span>
                    <input type="range" min={-160} max={160} step={10} value={activeWire.bend ?? 0} onChange={(e) => changeWireBend(activeWire.id, Number(e.target.value))} aria-label="Wire route bend" />
                    <small>Move the wire channel to keep it clear of other wires and parts.</small>
                  </label>
                  <div className="wb-spec-grid">
                    <div><span>From</span><b>{wireName(project, activeWire.from)}</b></div>
                    <div><span>To</span><b>{wireName(project, activeWire.to)}</b></div>
                    <div><span>Voltage to neutral</span><b>{netVoltageText(project, solved, activeWire.from)}</b></div>
                    <div><span>Wire size</span><b>1.5 mm² (control) / 2.5 mm² (power)</b></div>
                  </div>
                  <div className="wb-prop-actions">
                    <button type="button" className="wb-btn danger" onClick={() => deleteWire(activeWire.id)} disabled={false}><Trash2 size={14} /> Delete wire</button>
                  </div>
                </div>
              ) : (
                <div className="wb-props">
                  <div className="wb-prop-head">
                    <span className="wb-kicker">INSPECTOR</span>
                    <h2>Select a part or wire</h2>
                  </div>
                  <p className="wb-prop-note">Tap any component to see its electrical properties: rated current, coil voltage, resistance, state and live readings.</p>
                  <div className="wb-spec-grid">
                    <div><span>Parts on sheet</span><b>{compCount}</b></div>
                    <div><span>Wires</span><b>{project.wires.length}</b></div>
                    <div><span>Line voltage</span><b>{solved.lineV.toFixed(0)} V</b></div>
                    <div><span>Running load</span><b>{anyMotor ? fmtAmp(totalCurrent) : '0.00 A'}</b></div>
                  </div>
                  <div className="wb-quickhelp">
                    <b>Quick keys</b>
                    <span><kbd>R</kbd> rotate part</span>
                    <span><kbd>Del</kbd> delete selection</span>
                    <span><kbd>Ctrl</kbd> + <kbd>Z</kbd> undo</span>
                    <span><kbd>Esc</kbd> cancel wire / probe</span>
                  </div>
                  <div className="wb-psych">
                    <b>Colour psychology</b>
                    <p><i style={{ background: '#c27a3d' }} />Brown L1, <i style={{ background: '#525c6b' }} />black L2, <i style={{ background: '#9aa6b5' }} />grey L3, <i style={{ background: '#3b82f6' }} />blue N and <i style={{ background: '#3fbf62' }} />green/yellow PE. Red is reserved for control and danger.</p>
                  </div>
                </div>
              )
            )}

            {sideTab === 'drc' && (
              <div className="wb-drc">
                <div className="wb-panel-head">
                  <span className="wb-kicker">DESIGN RULE CHECK · IEC 60204</span>
                  <b>{drcErrors === 0 && drcWarnings === 0 ? 'Design looks clean' : `${drcErrors} error${drcErrors === 1 ? '' : 's'} · ${drcWarnings} warning${drcWarnings === 1 ? '' : 's'}`}</b>
                </div>
                <div className={`wb-drc-summary ${drcErrors > 0 ? 'bad' : drcWarnings > 0 ? 'warn' : 'ok'}`}>
                  <ShieldCheck size={15} />
                  <span>{drcErrors > 0 ? 'Fix errors before you energise the panel.' : drcWarnings > 0 ? 'No blocking errors. Review the warnings.' : 'Every checked rule passed for this circuit.'}</span>
                </div>
                {drcIssues.length > 0 && (
                  <div className="wb-drc-list">
                    {drcIssues.map((issue) => (
                      <button
                        key={issue.id}
                        type="button"
                        className={`wb-drc-row ${issue.severity}`}
                        onClick={() => { if (issue.compId) { setSelected(issue.compId); setSelectedWire(null); setSideTab('props'); } }}
                      >
                        <span className="wb-drc-tag">{issue.rule}</span>
                        <span className="wb-drc-msg">{issue.message}</span>
                      </button>
                    ))}
                  </div>
                )}
                <div className="wb-trip-rules">
                  <b>Checked rules</b>
                  <span>Short-circuit protection and MCB presence</span>
                  <span>Overload range, dial setting and motor FLA</span>
                  <span>Contactor AC-3 rating and coil voltage</span>
                  <span>Protective earth, seal-in 13–14 and wire numbers</span>
                  <span>Start / stop presence and live short-circuit state</span>
                </div>
              </div>
            )}

            {sideTab === 'faults' && (
              <div className="wb-faults">
                <div className="wb-panel-head">
                  <span className="wb-kicker">FAULT INJECTION</span>
                  <b>Make a mistake on purpose</b>
                </div>
                <p className="wb-prop-note">Inject a fault, watch the protection react, then read the event log. Real circuits must be de-energised before repair.</p>
                <div className="wb-fault-btns">
                  <button type="button" className="wb-fault-btn overload" onClick={() => injectFault('overload')} disabled={!hasOverload}>
                    <span><b>Thermal overload trip</b><small>Open 95–96 and the main poles</small></span>
                  </button>
                  <button type="button" className="wb-fault-btn short" onClick={() => injectFault('short')}>
                    <span><b>Short circuit L–N</b><small>≈ 6 kA · MCB trips instantly</small></span>
                  </button>
                  <button type="button" className={`wb-fault-btn surge ${runtime.overvoltage ? 'active' : ''}`} onClick={() => injectFault('overvoltage')}>
                    <span><b>{runtime.overvoltage ? 'Remove overvoltage' : 'Overvoltage +15%'}</b><small>Supply surge · 477 V</small></span>
                  </button>
                  <button type="button" className={`wb-fault-btn phase ${runtime.phaseLoss ? 'active' : ''}`} onClick={() => injectFault('phaseLoss')}>
                    <span><b>{runtime.phaseLoss ? 'Restore phase L3' : 'Phase loss L3'}</b><small>Motor single-phases · overload trips</small></span>
                  </button>
                  <button type="button" className="wb-fault-btn fuse" onClick={() => injectFault('fuse')} disabled={!hasFuse}>
                    <span><b>Blow control fuse</b><small>Open FU2 · coil circuit dead</small></span>
                  </button>
                </div>
                <div className="wb-fault-status">
                  <span className={runtime.shortFault ? 'on bad' : ''}>Short L–N</span>
                  <span className={runtime.overvoltage ? 'on warn' : ''}>Overvoltage</span>
                  <span className={runtime.phaseLoss ? 'on warn' : ''}>Phase loss</span>
                  <span className={Object.values(runtime.overloadTripped).some(Boolean) ? 'on bad' : ''}>Overload</span>
                  <span className={Object.values(runtime.contactorTripped).some(Boolean) ? 'on bad' : ''}>Contactor</span>
                  <span className={Object.values(runtime.mcbOpen).some(Boolean) ? 'on bad' : ''}>MCB</span>
                  <span className={Object.values(runtime.fusesBlown).some(Boolean) ? 'on bad' : ''}>Fuse</span>
                </div>
                <button type="button" className="wb-btn primary-wide" onClick={resetAll}><RotateCcw size={14} /> Clear faults &amp; reset panel</button>
                <div className="wb-trip-rules">
                  <b>Automatic trip rules</b>
                  <span>Overload: current &gt; dial for 1.6 s</span>
                  <span>Contactor: current &gt; frame rating for 2.2 s</span>
                  <span>MCB: current &gt; rating for 3 s, or instant short</span>
                </div>

              </div>
            )}

            {sideTab === 'log' && (
              <div className="wb-log">
                <div className="wb-panel-head">
                  <span className="wb-kicker">EVENT LOG</span>
                  <b>Every click, coil and trip</b>
                </div>
                <div className="wb-log-actions">
                  <span>{logs.length} events</span>
                  <button type="button" className="wb-mini-btn" onClick={() => setLogs([])} disabled={logs.length === 0}>Clear log</button>
                </div>
                <div className="wb-log-list" role="log" aria-live="polite">
                  {logs.length === 0 && <p className="wb-prop-note">No events yet. Operate the panel or inject a fault.</p>}
                  {logs.map((entry) => (
                    <div key={entry.id} className={`wb-log-row ${entry.kind}`}>
                      <span className="wb-log-dot" />
                      <div><time>{clockLabel(entry.sim)}</time><p>{entry.text}</p></div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {popupComp && (
        <div className="wb-inst-popup" role="dialog" aria-label={`${popupComp.label} instrument panel`}>
          <div className="wb-inst-popup-head">
            <span className="wb-kicker">INSTRUMENT PART · {popupComp.label}</span>
            <button type="button" className="wb-head-icon" onClick={() => setInstrumentId(null)} aria-label="Close instrument panel"><X size={15} /></button>
          </div>
          <div className="wb-inst-popup-body">
            {popupComp.kit === 'multimeter' && (
              <Multimeter
                project={project}
                solved={solved}
                probes={meterProbes}
                mode={meterMode}
                onMode={(m) => { setMeterMode(m); setProbePick(true); playSound('click'); }}
                onClear={() => { setProbes([]); setProbePick(false); playSound('click'); }}
                onSwap={() => { setProbes((p) => (p.length < 2 ? p : [p[1], p[0]])); playSound('click'); }}
              />
            )}
            {popupComp.kit === 'oscilloscope' && <Oscilloscope solved={solved} clock={clock} />}
            {popupComp.kit === 'clampmeter' && <ClampMeter project={project} solved={solved} probes={clampProbe ? [clampProbe] : []} />}
            {popupComp.kit === 'logicanalyzer' && <LogicAnalyzer project={project} solved={solved} runtime={runtime} />}
          </div>
          <p className="wb-inst-popup-note">
            {wiredProbes.length > 0
              ? `Probes wired to ${wiredProbes.map((p) => wireName(project, p)).join(' · ')}.`
              : popupComp.kit === 'multimeter'
                ? 'No probe wires yet. In Edit, wire the meter V and COM terminals to the points you want to measure. Or press a range and tap two circuit terminals.'
                : 'No probe wires yet. In Edit, wire the instrument terminals to the circuit. Tap the instrument on the sheet to reopen this panel.'}
          </p>
        </div>
      )}

      <div className="wb-foot">
        <span><b>How it works:</b> the solver traces closed contacts, coils and loads every 50 ms. Gold terminals are live; blue are neutral.</span>
        <span>VoltLab Circuit Studio · blank start, examples, My Projects, instruments as parts, DRC, faults and speed control</span>
      </div>
    </div>
  );
}

/* ------------------------------- small helpers ----------------------------- */

function fmtAmp(v: number) {
  return v >= 1 ? `${v.toFixed(2)} A` : `${v.toFixed(3)} A`;
}

function wireName(project: WBProject, ref: WBTerminal) {
  const c = project.components.find((x) => x.id === ref.comp);
  return `${c ? shortName(c.label) : ref.comp}·${ref.term}`;
}

function coilVoltage(solved: WBSolved, comp: WBComp) {
  return voltageBetween(solved, comp.id, 'A1', comp.id, 'A2').toFixed(1);
}

function terminalVoltageClass(solved: WBSolved, compId: string, term: string): string {
  const root = solved.roots[`${compId}:${term}`];
  if (!root) return '';
  if (solved.rootPhase[root]) return 'live';
  if (root === solved.neutralRoot) return 'neutral';
  return '';
}

function netVoltageText(project: WBProject, solved: WBSolved, ref: WBTerminal): string {
  const c = project.components.find((x) => x.id === ref.comp);
  if (!c) return '0.0 V';
  const supply = project.components.find((x) => x.kit === 'supply');
  if (!supply) return '0.0 V';
  const root = solved.roots[`${ref.comp}:${ref.term}`];
  if (!root) return '0.0 V';
  const phase = solved.rootPhase[root];
  if (phase) return `${Math.round(solved.phaseV * 10) / 10} V~ to N`;
  if (root === solved.neutralRoot) return '0.0 V (neutral)';
  return '0.0 V (floating)';
}
