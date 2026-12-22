import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react';
import gsap from 'gsap';
import { ALL_EXTRA_KITS } from './electronicsData';
import { ElectronicEditPanel } from './ElectronicEditPanel';
import { BomNetlistModal, CalculatorsModal } from './ToolsModals';
import {
  ArrowLeft,
  BookOpen,
  Box,
  Cable,
  Calculator,
  Camera,
  ChevronDown,
  CircuitBoard,
  Copy,
  Download,
  Droplets,
  FileSpreadsheet,
  FolderOpen,
  Gauge,
  Grid3X3,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Monitor,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Square,
  Sun,
  Thermometer,
  Trash2,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BOX_SPEC,
  DEFAULT_SETTINGS,
  LIBRARY,
  WIRE_COLORS,
  autoAlignProject,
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
  type TimerPhase,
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
import { Panel3D } from './Panel3D';
import { LibrarySymbolIcon } from './IecSymbols';
import { ClampMeter, LogicAnalyzer, Multimeter, Oscilloscope, meterReading, type MeterMode } from './Instruments';
import { nearestTerm, schTerms } from './schematic';
import { elkLayoutProject } from './elkLayout';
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

type NavMenu = null | 'view' | 'tools';
type ToolModal = null | 'add' | 'drc' | 'faults' | 'log' | 'bom' | 'calc';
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
  | { kind: 'wire-bend'; id: string; wx: number; wy: number; bendX0: number; bendY0: number; armed: boolean }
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
const snapTo = (v: number, step: number) => Math.round(v / step) * step;

/* Colour psychology per library family: amber = power, orange = analog,
   violet = logic, teal = sensors, blue = measurement, green = loads, pink = machines. */
const LIB_CATEGORY_COLOR: Record<string, string> = {
  power: '#fbbf24',
  switch: '#fb923c',
  control: '#f87171',
  loads: '#4ade80',
  instruments: '#facc15',
  sources_gen: '#60a5fa',
  el_switches: '#38bdf8',
  logic_gates: '#a78bfa',
  seq_msi: '#c084fc',
  sensors: '#2dd4bf',
  measurement: '#38bdf8',
  dc_machines: '#f472b6',
  analog: '#fb923c',
  lib_esl: '#34d399',
  lib_ssvg: '#60a5fa',
  lib_ctikz: '#f472b6',
};
const libGroupColor = (key: string) => LIBRARY.find((g) => g.items.some((i) => i.key === key))?.key ?? '';
const libItemColor = (key: string) => LIB_CATEGORY_COLOR[libGroupColor(key)] ?? '#93c5fd';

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

const VALID_KITS: Kit[] = ['supply', 'mcb', 'contactor', 'overload', 'pushbutton', 'lamp', 'motor', 'fuse', 'multimeter', 'oscilloscope', 'clampmeter', 'logicanalyzer', ...ALL_EXTRA_KITS, 'lib_symbol'];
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
  const compById = new Map(components.map((c) => [c.id, c]));
  const migrateAux = (compId: string, term: string) => {
    const c = compById.get(compId);
    if (c?.kit === 'contactor' && (term === '31' || term === '32')) return term === '31' ? '33' : '34';
    return term;
  };
  const wires = raw.wires
    .filter((w) => w && ids.has(w.from?.comp) && ids.has(w.to?.comp))
    .map((w, i) => ({
      ...w,
      from: { ...w.from, term: migrateAux(w.from.comp, w.from.term) },
      to: { ...w.to, term: migrateAux(w.to.comp, w.to.term) },
      number: Number.isFinite(w.number) ? w.number : i + 1,
      color: (Object.keys(WIRE_COLORS) as WireColorKey[]).includes(w.color) ? w.color : 'red',
    }));
  const template = ['dol', 'jog', 'dol-lamp', 'custom'].includes(raw.template) ? raw.template : 'custom';
  const migratedParts = raw.sch?.parts && typeof raw.sch.parts === 'object'
    ? Object.fromEntries(
        Object.entries(raw.sch.parts).map(([key, val]) => {
          const m = key.match(/^([^:]+):aux:31$/);
          if (m && compById.get(m[1])?.kit === 'contactor') return [`${m[1]}:aux:33`, val];
          return [key, val];
        }),
      )
    : undefined;
  const sch = raw.sch && typeof raw.sch === 'object'
    ? {
        terms: raw.sch.terms && typeof raw.sch.terms === 'object' ? raw.sch.terms : undefined,
        parts: migratedParts,
      }
    : undefined;
  const machine = ['tank', 'conveyor', 'crane', 'lift', 'traffic'].includes(String(raw.machine)) ? raw.machine : undefined;
  const validAuto = ['rev-auto', 'rev-auto-manual', 'star-delta', 'star-delta-manual', 'traffic', 'timed-seq', 'off-delay', 'cyclic'];
  const autoMode = validAuto.includes(String(raw.autoMode)) ? raw.autoMode : undefined;
  const timerCfg = raw.timerCfg && typeof raw.timerCfg === 'object'
    && Number.isFinite(raw.timerCfg.fwdS) && Number.isFinite(raw.timerCfg.pauseS) && Number.isFinite(raw.timerCfg.revS)
    ? { fwdS: raw.timerCfg.fwdS, pauseS: raw.timerCfg.pauseS, revS: raw.timerCfg.revS }
    : undefined;
  let out: WBProject = { name: raw.name || 'Untitled circuit', template, components, wires, sch, machine, autoMode, timerCfg, note: typeof raw.note === 'string' ? raw.note : undefined };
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
        supplyV: clamp(Number(load.settings?.supplyV) || 415, 110, 690),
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
  { value: '12A|2NO2NC', label: '12 A · 2 NO + 2 NC', ratedA: 12, aux: '2NO2NC' },
  { value: '18A|1NO1NC', label: '18 A · 13–14 + 21–22', ratedA: 18, aux: '1NO1NC' },
  { value: '25A|2NO2NC', label: '25 A · 2 NO + 2 NC', ratedA: 25, aux: '2NO2NC' },
  { value: '32A|1NO1NC', label: '32 A · 13–14 + 21–22', ratedA: 32, aux: '1NO1NC' },
  { value: 'timer|1NO1NC', label: 'Timer · On-Delay TON (1 NO + 1 NC)', ratedA: 25, aux: '1NO1NC' },
];
const MCB_RATINGS = [10, 16, 20, 25, 32];
const OL_OPTIONS = [
  { value: '4-6.3', label: '4–6.3 A thermal range', min: 4, max: 6.3 },
  { value: '5.5-8', label: '5.5–8 A thermal range', min: 5.5, max: 8 },
  { value: '9-13', label: '9–13 A thermal range', min: 9, max: 13 },
];
const PB_OPTIONS = [
  { value: 'start', label: 'Start · NO contact 3–4' },
  { value: 'stop', label: 'Stop · NC contact 1–2' },
  { value: 'estop', label: 'E-stop · latching NC 1–2' },
  { value: 'selector', label: 'Selector · latching NO 13–14' },
  { value: 'float-no', label: 'Float low · NO contact 13–14' },
  { value: 'float-nc', label: 'Float high · NC contact 11–12' },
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
  { value: '4kW', label: '4 kW · 7.5 A', kw: 4, fla: 7.5, ratedA: 7.5 },
  { value: '5.5kW', label: '5.5 kW · 10.5 A', kw: 5.5, fla: 10.5, ratedA: 10.5 },
];
const FUSE_OPTIONS = [2, 6, 16];

/* ================================== main ================================== */

export function Workbench({
  loadRequest,
  onBack,
  onOpenExamples,
  onOpenProjects,
}: {
  loadRequest: EditorLoad;
  onBack?: () => void;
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
  const [quickMeterOpen, setQuickMeterOpen] = useState(false);
  const [libQuery, setLibQuery] = useState('');
  const [libCat, setLibCat] = useState('power');
  const [addCount, setAddCount] = useState(0);
  const [recentAdds, setRecentAdds] = useState<string[]>([]);
  const addSearchRef = useRef<HTMLInputElement | null>(null);
  const [navMenu, setNavMenu] = useState<NavMenu>(null);
  const [toolModal, setToolModal] = useState<ToolModal>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [envOpen, setEnvOpen] = useState(false);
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
  const [gridStyle, setGridStyle] = useState<'dots' | 'lines'>('dots');
  const [paperSheet, setPaperSheet] = useState(false);
  const [snapStep, setSnapStep] = useState<10 | 20 | 40>(20);
  const [symbolStd, setSymbolStd] = useState<'iec' | 'ansi'>('iec');
  const [flowDir, setFlowDir] = useState<'conventional' | 'electron'>('conventional');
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

  const [runtime, setRuntimeState] = useState<WBRuntime>(() => {
    const rt = defaultRuntime();
    // Initialize low-level float closed (tank starts at 22%) so toggling S1 ON starts filling immediately
    if (boot.project.machine === 'tank') {
      for (const c of boot.project.components) {
        if (c.kit === 'pushbutton' && c.variant === 'float-no') rt.pressed[c.id] = true;
      }
    }
    return rt;
  });
  const [tankLevel, setTankLevel] = useState(22);
  const [tankDrain, setTankDrain] = useState(false);
  const tankLevelRef = useRef(22);
  const tankDrainRef = useRef(false);
  const revTimerRef = useRef<{ phase: TimerPhase; left: number }>({ phase: 'idle', left: 0 });
  const [revTimerUi, setRevTimerUi] = useState<{ phase: TimerPhase; left: number }>({ phase: 'idle', left: 0 });
  const heldBtnRef = useRef<{ id: string; downAt: number; releaseTimer?: number } | null>(null);
  const runtimeRef = useRef(runtime);
  const updateRuntime = useCallback((fn: (r: WBRuntime) => WBRuntime) => {
    const next = fn(runtimeRef.current);
    runtimeRef.current = next;
    setRuntimeState(next);
    return next;
  }, []);

  const [clock, setClock] = useState(0);
  const clockRef = useRef(0);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const oscOpenRef = useRef(false);
  oscOpenRef.current = !!instrumentId && project.components.some((c) => c.id === instrumentId && c.kit === 'oscilloscope');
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

  const digitalMemRef = useRef<Record<string, { prevClk: boolean; val: number }>>({});

  const solved = useMemo(
    () => solve(project, { ...runtime, digitalMem: digitalMemRef.current }, settings, prevSolvedRef.current?.coils, clock),
    // prevSolvedRef/digitalMemRef supply relay & edge-trigger state; clock advances clocks & timers when active.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project, runtime, settings, clock],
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

  useEffect(() => {
    if (toolModal !== 'add') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setToolModal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toolModal]);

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
      const prevSec = Math.floor(clockRef.current);
      const prevQuarter = Math.floor(clockRef.current * 8);
      clockRef.current += dt;
      const proj = projectRef.current;
      const hasTimedDig = proj.components.some((c) => (c.kit === 'digital_io' && c.variant === 'clock') || (c.kit === 'el_comp' && (c.variant === 'ic-555' || c.variant === 'timer-delay')));
      if (oscOpenRef.current || (modeRef.current === 'run' && (hasTimedDig ? Math.floor(clockRef.current * 8) !== prevQuarter : Math.floor(clockRef.current) !== prevSec))) {
        setClock(clockRef.current);
      }

      const rt = runtimeRef.current;
      const st = settingsRef.current;
      const sol = solve(proj, { ...rt, digitalMem: digitalMemRef.current }, st, liveSolvedRef.current?.coils, clockRef.current);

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

      // 3. Contactor thermal / magnetic limit (skip timer relays & un-energized contactors).
      for (const c of proj.components) {
        if (c.kit !== 'contactor' || c.props.role === 'timer' || !sol.coils[c.id]) continue;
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

      // 6. Water tank level physics & automatic S2/S3 float switch actuation.
      if (proj.machine === 'tank') {
        const pumpOn = Object.values(sol.motors).some((m) => m.on);
        const prevLvl = tankLevelRef.current;
        const delta = (pumpOn ? 11 : 0) - (tankDrainRef.current ? 8 : 0);
        if (delta !== 0) {
          const nextLvl = clamp(prevLvl + delta * dt, 0, 100);
          if (Math.abs(nextLvl - prevLvl) > 0.01) {
            tankLevelRef.current = nextLvl;
            setTankLevel(nextLvl);
          }
        }
        const lvl = tankLevelRef.current;
        const hiComp = proj.components.find((c) => c.kit === 'pushbutton' && c.variant === 'float-nc');
        const loComp = proj.components.find((c) => c.kit === 'pushbutton' && c.variant === 'float-no');
        const hiOpen = lvl >= 98;
        const loClosed = lvl <= 25;
        const needHi = hiComp && !!rt.pressed[hiComp.id] !== hiOpen;
        const needLo = loComp && !!rt.pressed[loComp.id] !== loClosed;
        if (needHi || needLo) {
          updateRuntime((r) => {
            const p = { ...r.pressed };
            if (hiComp) p[hiComp.id] = hiOpen;
            if (loComp) p[loComp.id] = loClosed;
            return { ...r, pressed: p };
          });
          if (needHi && hiOpen) addLog('info', `Tank full (${Math.round(lvl)}%) — high-level float S2 opens.`);
          if (needLo && loClosed) addLog('info', `Tank low (${Math.round(lvl)}%) — low-level float S3 closes.`);
        }
      }

      // 7. Automatic & Manual Star-Delta, Forward/Reverse, and Sequence timer cycles.
      if (proj.autoMode === 'star-delta' || proj.autoMode === 'star-delta-manual') {
        const isManualSd = proj.autoMode === 'star-delta-manual';
        const mcbOpen = proj.components.some((c) => c.kit === 'mcb' && rt.mcbOpen[c.id]);
        const olTrip = proj.components.some((c) => c.kit === 'overload' && rt.overloadTripped[c.id]);
        const fuseBlown = proj.components.some((c) => c.id === 'fu2' && rt.fusesBlown[c.id]);
        const kt1 = proj.components.find((c) => c.id === 'kt1' || c.props.role === 'timer');
        const cfg = proj.timerCfg ?? { fwdS: 5, pauseS: isManualSd ? 0.15 : 0.4, revS: 0 };
        const delayS = kt1?.props.delayS ?? cfg.fwdS;
        const km1On = !!sol.coils.km1;
        const faulted = mcbOpen || olTrip || fuseBlown || rt.shortFault;
        const cur = revTimerRef.current;

        if (!km1On || faulted) {
          if (cur.phase !== 'idle' || (rt.timerPhase && rt.timerPhase !== 'idle')) {
            revTimerRef.current = { phase: 'idle', left: 0 };
            setRevTimerUi({ phase: 'idle', left: 0 });
            updateRuntime((r) => ({ ...r, timerPhase: 'idle' }));
          }
        } else if (cur.phase === 'idle') {
          const next = { phase: 'star' as TimerPhase, left: isManualSd ? 0 : delayS };
          revTimerRef.current = next;
          setRevTimerUi(next);
          updateRuntime((r) => ({ ...r, timerPhase: 'star' }));
          addLog('info', isManualSd ? 'Manual Star–Delta started in STAR — press -S3 DELTA to switch.' : `Star–Delta timer started — STAR (${delayS} s).`);
        } else if (cur.phase === 'star') {
          const s3 = proj.components.find((c) => c.id === 's3');
          const manualTransfer = isManualSd && !!(s3 && rt.pressed[s3.id]);
          if (isManualSd) {
            if (manualTransfer) {
              const next = { phase: 'sd-pause' as TimerPhase, left: cfg.pauseS };
              revTimerRef.current = next;
              setRevTimerUi(next);
              updateRuntime((r) => ({ ...r, timerPhase: 'sd-pause' }));
              addLog('info', `Manual Star→Δ pressed — open changeover (${cfg.pauseS} s).`);
            }
          } else {
            const nextLeft = Math.min(cur.left, delayS) - dt;
            if (nextLeft <= 0) {
              const next = { phase: 'sd-pause' as TimerPhase, left: cfg.pauseS };
              revTimerRef.current = next;
              setRevTimerUi(next);
              updateRuntime((r) => ({ ...r, timerPhase: 'sd-pause' }));
              addLog('info', `Star–Delta timer elapsed — changeover pause (${cfg.pauseS} s).`);
            } else {
              revTimerRef.current = { phase: 'star', left: nextLeft };
              setRevTimerUi((prev) => (prev.phase !== 'star' || Math.abs(prev.left - nextLeft) >= 0.08 ? { phase: 'star', left: nextLeft } : prev));
            }
          }
        } else if (cur.phase === 'sd-pause') {
          const nextLeft = cur.left - dt;
          if (nextLeft <= 0) {
            const next = { phase: 'delta' as TimerPhase, left: 0 };
            revTimerRef.current = next;
            setRevTimerUi(next);
            updateRuntime((r) => ({ ...r, timerPhase: 'delta' }));
            addLog('ok', 'Star–Delta switched to DELTA (full voltage run).');
          } else {
            revTimerRef.current = { phase: 'sd-pause', left: nextLeft };
            setRevTimerUi((prev) => (prev.phase !== 'sd-pause' || Math.abs(prev.left - nextLeft) >= 0.06 ? { phase: 'sd-pause', left: nextLeft } : prev));
          }
        }
      } else if (proj.autoMode === 'traffic') {
        const s0 = proj.components.find((c) => c.id === 's0');
        const autoOn = !!s0 && !!rt.pressed[s0.id];
        const cfg = proj.timerCfg ?? { fwdS: 4, pauseS: 1.5, revS: 4 };
        const cur = revTimerRef.current;
        if (!autoOn || rt.shortFault) {
          if (cur.phase !== 'idle' || (rt.timerPhase && rt.timerPhase !== 'idle')) {
            revTimerRef.current = { phase: 'idle', left: 0 };
            setRevTimerUi({ phase: 'idle', left: 0 });
            updateRuntime((r) => ({ ...r, timerPhase: 'idle' }));
          }
        } else if (cur.phase === 'idle') {
          const next = { phase: 'tl-red' as TimerPhase, left: cfg.fwdS };
          revTimerRef.current = next;
          setRevTimerUi(next);
          updateRuntime((r) => ({ ...r, timerPhase: 'tl-red' }));
          addLog('info', `Traffic light started — RED (${cfg.fwdS} s).`);
        } else {
          let nextPhase = cur.phase;
          let nextLeft = cur.left - dt;
          let transitioned = false;
          if (nextLeft <= 0) {
            transitioned = true;
            if (cur.phase === 'tl-red') { nextPhase = 'tl-red-amber'; nextLeft = cfg.pauseS; }
            else if (cur.phase === 'tl-red-amber') { nextPhase = 'tl-green'; nextLeft = cfg.revS; }
            else if (cur.phase === 'tl-green') { nextPhase = 'tl-amber'; nextLeft = cfg.pauseS; }
            else { nextPhase = 'tl-red'; nextLeft = cfg.fwdS; }
          }
          revTimerRef.current = { phase: nextPhase, left: nextLeft };
          if (transitioned) {
            setRevTimerUi({ phase: nextPhase, left: nextLeft });
            updateRuntime((r) => ({ ...r, timerPhase: nextPhase }));
          } else {
            setRevTimerUi((prev) => (prev.phase !== nextPhase || Math.abs(prev.left - nextLeft) >= 0.1 ? { phase: nextPhase, left: nextLeft } : prev));
          }
        }
      } else if (proj.autoMode === 'timed-seq') {
        const km1On = !!sol.coils.km1;
        const cfg = proj.timerCfg ?? { fwdS: 4, pauseS: 0, revS: 0 };
        const cur = revTimerRef.current;
        if (!km1On || rt.shortFault) {
          if (cur.phase !== 'idle' || (rt.timerPhase && rt.timerPhase !== 'idle')) {
            revTimerRef.current = { phase: 'idle', left: 0 };
            setRevTimerUi({ phase: 'idle', left: 0 });
            updateRuntime((r) => ({ ...r, timerPhase: 'idle' }));
          }
        } else if (cur.phase === 'idle') {
          const next = { phase: 'seq-1' as TimerPhase, left: cfg.fwdS };
          revTimerRef.current = next;
          setRevTimerUi(next);
          updateRuntime((r) => ({ ...r, timerPhase: 'seq-1' }));
          addLog('info', `Sequential timer started — M1 ON, M2 in ${cfg.fwdS} s.`);
        } else if (cur.phase === 'seq-1') {
          const nextLeft = cur.left - dt;
          if (nextLeft <= 0) {
            const next = { phase: 'seq-2' as TimerPhase, left: 0 };
            revTimerRef.current = next;
            setRevTimerUi(next);
            updateRuntime((r) => ({ ...r, timerPhase: 'seq-2' }));
            addLog('ok', 'Sequential timer — M2 started automatically.');
          } else {
            revTimerRef.current = { phase: 'seq-1', left: nextLeft };
            setRevTimerUi((prev) => (prev.phase !== 'seq-1' || Math.abs(prev.left - nextLeft) >= 0.1 ? { phase: 'seq-1', left: nextLeft } : prev));
          }
        }
      } else if (proj.autoMode === 'off-delay') {
        const s1 = proj.components.find((c) => c.id === 'sb1' || c.id === 's1');
        const stopNow = !!(s1 && rt.pressed[s1.id]);
        const cfg = proj.timerCfg ?? { fwdS: 0, pauseS: 6, revS: 0 };
        const cur = revTimerRef.current;
        if (stopNow && (sol.coils.km1 || cur.phase === 'off-run')) {
          const next = { phase: 'off-delay' as TimerPhase, left: cfg.pauseS };
          revTimerRef.current = next;
          setRevTimerUi(next);
          updateRuntime((r) => ({ ...r, timerPhase: 'off-delay' }));
          addLog('info', `Stop pressed — off-delay fan continues for ${cfg.pauseS} s.`);
        } else if (cur.phase === 'off-delay') {
          const nextLeft = cur.left - dt;
          if (nextLeft <= 0 || rt.shortFault) {
            revTimerRef.current = { phase: 'idle', left: 0 };
            setRevTimerUi({ phase: 'idle', left: 0 });
            updateRuntime((r) => ({ ...r, timerPhase: 'idle' }));
            addLog('info', 'Off-delay complete — fan stopped.');
          } else {
            revTimerRef.current = { phase: 'off-delay', left: nextLeft };
            setRevTimerUi((prev) => (prev.phase !== 'off-delay' || Math.abs(prev.left - nextLeft) >= 0.1 ? { phase: 'off-delay', left: nextLeft } : prev));
          }
        } else if (sol.coils.km1 && cur.phase !== 'off-run') {
          revTimerRef.current = { phase: 'off-run', left: 0 };
          setRevTimerUi({ phase: 'off-run', left: 0 });
        } else if (!sol.coils.km1 && cur.phase === 'off-run') {
          revTimerRef.current = { phase: 'idle', left: 0 };
          setRevTimerUi({ phase: 'idle', left: 0 });
        }
      } else if (proj.autoMode === 'cyclic') {
        const s0 = proj.components.find((c) => c.id === 's0');
        const autoOn = !!s0 && !!rt.pressed[s0.id];
        const cfg = proj.timerCfg ?? { fwdS: 4, pauseS: 2, revS: 0 };
        const cur = revTimerRef.current;
        if (!autoOn || rt.shortFault) {
          if (cur.phase !== 'idle' || (rt.timerPhase && rt.timerPhase !== 'idle')) {
            revTimerRef.current = { phase: 'idle', left: 0 };
            setRevTimerUi({ phase: 'idle', left: 0 });
            updateRuntime((r) => ({ ...r, timerPhase: 'idle' }));
          }
        } else if (cur.phase === 'idle') {
          const next = { phase: 'cyc-run' as TimerPhase, left: cfg.fwdS };
          revTimerRef.current = next;
          setRevTimerUi(next);
          updateRuntime((r) => ({ ...r, timerPhase: 'cyc-run' }));
          addLog('info', `Cyclic timer started — RUN ${cfg.fwdS} s / PAUSE ${cfg.pauseS} s.`);
        } else {
          let nextPhase = cur.phase;
          let nextLeft = cur.left - dt;
          let transitioned = false;
          if (nextLeft <= 0) {
            transitioned = true;
            if (cur.phase === 'cyc-run') { nextPhase = 'cyc-pause'; nextLeft = cfg.pauseS; }
            else { nextPhase = 'cyc-run'; nextLeft = cfg.fwdS; }
          }
          revTimerRef.current = { phase: nextPhase, left: nextLeft };
          if (transitioned) {
            setRevTimerUi({ phase: nextPhase, left: nextLeft });
            updateRuntime((r) => ({ ...r, timerPhase: nextPhase }));
          } else {
            setRevTimerUi((prev) => (prev.phase !== nextPhase || Math.abs(prev.left - nextLeft) >= 0.1 ? { phase: nextPhase, left: nextLeft } : prev));
          }
        }
      } else if (proj.autoMode) {
        const s0 = proj.components.find((c) => c.id === 's0' && c.kit === 'pushbutton' && c.variant === 'selector');
        const s1 = proj.components.find((c) => c.id === 's1' && c.kit === 'pushbutton' && c.variant === 'stop');
        const mcbOpen = proj.components.some((c) => c.kit === 'mcb' && rt.mcbOpen[c.id]);
        const olTrip = proj.components.some((c) => c.kit === 'overload' && rt.overloadTripped[c.id]);
        const fuseBlown = proj.components.some((c) => c.id === 'fu2' && rt.fusesBlown[c.id]);
        const stopPressed = !!(s1 && rt.pressed[s1.id]);
        const autoEnabled = !!s0 && !!rt.pressed[s0.id];
        const cfg = proj.timerCfg ?? { fwdS: 5, pauseS: 2, revS: 5 };
        const faulted = mcbOpen || olTrip || fuseBlown || stopPressed || rt.shortFault;

        if (!autoEnabled || faulted) {
          const cur = revTimerRef.current;
          if (cur.phase !== 'idle' || (rt.timerPhase && rt.timerPhase !== 'idle')) {
            revTimerRef.current = { phase: 'idle', left: 0 };
            setRevTimerUi({ phase: 'idle', left: 0 });
            updateRuntime((r) => {
              const pressed = autoEnabled && faulted && s0 ? { ...r.pressed, [s0.id]: false } : r.pressed;
              return { ...r, pressed, timerPhase: 'idle' };
            });
          } else if (autoEnabled && faulted && s0) {
            updateRuntime((r) => ({ ...r, pressed: { ...r.pressed, [s0.id]: false }, timerPhase: 'idle' }));
          }
        } else {
          const cur = revTimerRef.current;
          if (cur.phase === 'idle') {
            const next = { phase: 'fwd' as TimerPhase, left: cfg.fwdS };
            revTimerRef.current = next;
            setRevTimerUi(next);
            updateRuntime((r) => ({ ...r, timerPhase: next.phase }));
            addLog('info', `Auto timer started — FWD (${cfg.fwdS} s).`);
          } else {
            let nextPhase = cur.phase;
            let nextLeft = cur.left - dt;
            let transitioned = false;
            if (nextLeft <= 0) {
              transitioned = true;
              if (cur.phase === 'fwd') {
                nextPhase = 'pause-rev';
                nextLeft = cfg.pauseS;
                addLog('info', `Timer pause before REV (${cfg.pauseS} s) — both contactors open.`);
              } else if (cur.phase === 'pause-rev') {
                nextPhase = 'rev';
                nextLeft = cfg.revS;
                addLog('info', `Auto timer switched to REV (${cfg.revS} s).`);
              } else if (cur.phase === 'rev') {
                nextPhase = 'pause-fwd';
                nextLeft = cfg.pauseS;
                addLog('info', `Timer pause before FWD (${cfg.pauseS} s) — both contactors open.`);
              } else {
                nextPhase = 'fwd';
                nextLeft = cfg.fwdS;
                addLog('info', `Auto timer switched to FWD (${cfg.fwdS} s).`);
              }
            }
            revTimerRef.current = { phase: nextPhase, left: nextLeft };
            if (transitioned) {
              setRevTimerUi({ phase: nextPhase, left: nextLeft });
              updateRuntime((r) => ({ ...r, timerPhase: nextPhase }));
            } else {
              setRevTimerUi((prev) => (prev.phase !== nextPhase || Math.abs(prev.left - nextLeft) >= 0.08 ? { phase: nextPhase, left: nextLeft } : prev));
            }
          }
        }
      }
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
          const dirTxt = now.dir < 0 ? 'REV' : 'FWD';
          if (now.phases < 3) addLog('warn', `${shortName(c.label)} starts ${dirTxt} with phase loss: ${now.voltage.toFixed(0)} V · ${now.current.toFixed(1)} A · ${Math.round(now.rpm)} rpm.`);
          else addLog('ok', `${shortName(c.label)} starts ${dirTxt}: ${now.voltage.toFixed(0)} V · ${now.current.toFixed(1)} A · ${Math.round(now.rpm)} rpm.`);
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

  const fitFor = useCallback((proj: WBProject, orient: 'landscape' | 'portrait' = orientation, targetView: ViewKey = viewRef.current) => {
    const dims = VIEW_DIMS[orient];
    if (targetView === 'wiring') {
      const z = clamp(Math.round(Math.min(dims.w / 1200, dims.h / 760) * 100) / 100, 0.2, 4.4);
      setZoom(z);
      setPan({ x: (dims.w - 1200 * z) / 2, y: (dims.h - 760 * z) / 2 });
      return;
    }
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
    if (targetView === 'schematic') {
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
  }, [orientation]);

  const resetView = () => {
    fitFor(projectRef.current, orientation, viewRef.current);
    notify('View fitted to circuit');
  };

  const changeOrientation = (next: 'landscape' | 'portrait') => {
    setOrientation(next);
    fitFor(projectRef.current, next, viewRef.current);
    playSound('click');
  };

  useEffect(() => {
    if (boot.project.components.length > 0) fitFor(boot.project, 'landscape', 'schematic');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (view === 'schematic' || view === 'wiring') {
      fitFor(projectRef.current, orientation, view);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  useEffect(() => {
    if (!selected && !selectedWire) setEditOpen(false);
  }, [selected, selectedWire]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (navMenu) {
      const el = document.querySelector('.wb-popover');
      if (el) gsap.fromTo(el, { opacity: 0, y: -6, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.18, ease: 'power2.out', clearProps: 'transform,opacity' });
    }
  }, [navMenu]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (toolModal || editOpen) {
      const el = document.querySelector('.wb-modal');
      if (el) gsap.fromTo(el, { opacity: 0, y: 10, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.2, ease: 'power2.out', clearProps: 'transform,opacity' });
    }
  }, [toolModal, editOpen]);

  const handleWheel = (e: ReactWheelEvent) => {
    e.preventDefault();
    const v = clientToView(e.clientX, e.clientY);
    zoomAt(e.deltaY < 0 ? 1.09 : 0.92, v.x, v.y);
  };

  /* ------------------------------- actions -------------------------------- */

  const resetRuntimeOnly = useCallback((message: string) => {
    prevSolvedRef.current = null;
    digitalMemRef.current = {};
    revTimerRef.current = { phase: 'idle', left: 0 };
    setRevTimerUi({ phase: 'idle', left: 0 });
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
    digitalMemRef.current = {};
    setProjectBoth(next);
    setSettingsBoth(DEFAULT_SETTINGS);
    revTimerRef.current = { phase: 'idle', left: 0 };
    setRevTimerUi({ phase: 'idle', left: 0 });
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
    setNavMenu(null);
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

  const openAdd = () => {
    setNavMenu(null);
    setAddCount(0);
    setRecentAdds([]);
    setToolModal('add');
  };

  const addComponent = (itemKey: string, pos?: { x: number; y: number }) => {
    const item = itemFor(itemKey);
    const spec = BOX_SPEC[item.kit];
    const comps = projectRef.current.components;
    const keepAddOpen = toolModal === 'add';
    const seed = (Date.now() + Math.floor(Math.random() * 999)) % 1_000_000_000;
    let spot = pos ?? findFreeSpot(comps, spec.w, spec.h);
    spot = { x: clamp(snapTo(spot.x, snapStep), 70, 1130), y: clamp(snapTo(spot.y, snapStep), 80, 690) };
    if (isInstrument(item.kit)) spot = { x: clamp(spot.x, 130, 1080), y: clamp(spot.y, 430, 620) };
    const comp = makeComponent(item, comps, spot.x, spot.y, seed);
    commit((p) => ({ ...p, template: 'custom', components: [...p.components, comp] }));
    setSelected(comp.id);
    setSelectedWire(null);
    setWireStart(null);
    if (isInstrument(item.kit) && !keepAddOpen) setInstrumentId(comp.id);
    setMode('edit');
    if (keepAddOpen) {
      setAddCount((n) => n + 1);
      setRecentAdds((prev) => [item.key, ...prev.filter((k) => k !== item.key)].slice(0, 6));
      window.requestAnimationFrame(() => addSearchRef.current?.focus());
    } else {
      setToolModal(null);
    }
    addLog('wire', `Added ${item.title} as ${comp.label}.`);
    notify(`${item.title} added`);
    playSound('click');
    return comp;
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

  /* Environment controls: one place to set light, temperature, vibration, displacement and position
     for every matching sensor in the current circuit. Values live in the sensor props, so the solver
     and the component detail panel stay in sync. */
  const envSensors = useMemo(() => {
    const has = (variants: string[]) => project.components.some((c) => variants.includes(c.variant));
    const prop = <T,>(variants: string[], key: keyof WBComp['props'], fallback: T): T => {
      const c = project.components.find((x) => variants.includes(x.variant));
      const v = c?.props[key];
      return (v === undefined ? fallback : v) as T;
    };
    const lightTypes = ['ldr', 'pmt'];
    const tempTypes = ['thermistor-ntc', 'thermistor-ptc', 'ph-electrode'];
    const accelTypes = ['accelerometer'];
    const lvdtTypes = ['lvdt'];
    const potTypes = ['potentiometer'];
    return {
      hasLight: has(lightTypes), hasTemp: has(tempTypes), hasAccel: has(accelTypes), hasLvdt: has(lvdtTypes), hasPot: has(potTypes),
      light: Number(prop(lightTypes, 'lightLux', 500)),
      temp: Number(prop(tempTypes, 'tempC', 25)),
      accel: Number(prop(accelTypes, 'accelG', 1)),
      dispMm: Number(prop(lvdtTypes, 'dispMm', 2.5)),
      positionPct: Number(prop(potTypes, 'positionPct', 50)),
    };
  }, [project]);

  const applyEnvironment = (patch: { lightLux?: number; tempC?: number; accelG?: number; dispMm?: number; positionPct?: number }) => {
    live((p) => ({
      ...p,
      template: 'custom',
      components: p.components.map((c) => {
        const props = { ...c.props };
        let changed = false;
        if (patch.lightLux !== undefined && (c.variant === 'ldr' || c.variant === 'pmt')) { props.lightLux = patch.lightLux; changed = true; }
        if (patch.tempC !== undefined && (c.variant === 'thermistor-ntc' || c.variant === 'thermistor-ptc' || c.variant === 'ph-electrode')) { props.tempC = patch.tempC; changed = true; }
        if (patch.accelG !== undefined && c.variant === 'accelerometer') { props.accelG = patch.accelG; changed = true; }
        if (patch.dispMm !== undefined && c.variant === 'lvdt') { props.dispMm = patch.dispMm; changed = true; }
        if (patch.positionPct !== undefined && c.variant === 'potentiometer') { props.positionPct = patch.positionPct; changed = true; }
        return changed ? { ...c, props } : c;
      }),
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
    setEditOpen(false);
    setNavMenu(null);
    setToolModal(null);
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
        if (editOpen || toolModal || navMenu) {
          setEditOpen(false);
          setToolModal(null);
          setNavMenu(null);
          return;
        }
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
    const releaseHeld = () => {
      const held = heldBtnRef.current;
      if (!held) return;
      const elapsed = performance.now() - held.downAt;
      if (elapsed >= 160) {
        heldBtnRef.current = null;
        updateRuntime((r) => ({ ...r, pressed: { ...r.pressed, [held.id]: false } }));
      } else if (!held.releaseTimer) {
        held.releaseTimer = window.setTimeout(() => {
          if (heldBtnRef.current?.id === held.id) heldBtnRef.current = null;
          updateRuntime((r) => ({ ...r, pressed: { ...r.pressed, [held.id]: false } }));
        }, 160 - elapsed);
      }
    };
    window.addEventListener('pointerup', releaseHeld);
    window.addEventListener('pointercancel', releaseHeld);
    window.addEventListener('blur', releaseHeld);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerup', releaseHeld);
      window.removeEventListener('pointercancel', releaseHeld);
      window.removeEventListener('blur', releaseHeld);
    };
  }, [cancelSelection, deleteSelected, duplicateSelected, editOpen, mode, navMenu, redo, rotateSelected, rotateSelectedCCW, toolModal, undo, updateRuntime]);

  const handleCompPointerDown = (e: ReactPointerEvent, id: string) => {
    e.stopPropagation();
    const comp = projectRef.current.components.find((c) => c.id === id);
    if (!comp) return;
    setSelected(id);
    setSelectedWire(null);
    setNavMenu(null);
    if (isInstrument(comp.kit) && mode !== 'edit') {
      setInstrumentId(id);
      playSound('click');
      return;
    }
    // Circuit buttons and switches work in every mode: tap them on the schematic itself.
    if (comp.kit === 'pushbutton' || (comp.kit === 'el_switch' && comp.variant === 'el-pushbutton') || (comp.kit === 'digital_io' && comp.variant === 'sender-button')) {
      ensureAudio();
      playSound('click');
      if (comp.variant === 'estop' || comp.variant === 'selector' || comp.variant === 'float-no' || comp.variant === 'float-nc') {
        const on = !runtimeRef.current.pressed[comp.id];
        updateRuntime((r) => ({ ...r, pressed: { ...r.pressed, [comp.id]: on } }));
        if (comp.variant === 'estop') addLog(on ? 'warn' : 'info', on ? `E-STOP ${shortName(comp.label)} pressed — NC contact opens and latches.` : `E-STOP ${shortName(comp.label)} released.`);
        else if (comp.variant === 'selector') addLog('info', `Selector ${shortName(comp.label)} switched ${on ? 'ON (13–14 closed)' : 'OFF (13–14 open)'}.`);
        else addLog('info', `Float ${shortName(comp.label)} toggled ${on ? 'active' : 'released'}.`);
      } else {
        // True hold-to-jog / momentary push: stays pressed as long as held until pointerup/pointercancel.
        if (heldBtnRef.current?.releaseTimer) window.clearTimeout(heldBtnRef.current.releaseTimer);
        if (heldBtnRef.current && heldBtnRef.current.id !== comp.id) {
          const prevId = heldBtnRef.current.id;
          updateRuntime((r) => ({ ...r, pressed: { ...r.pressed, [prevId]: false } }));
        }
        heldBtnRef.current = { id: comp.id, downAt: performance.now() };
        updateRuntime((r) => ({ ...r, pressed: { ...r.pressed, [comp.id]: true } }));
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
      } else if (comp.kit === 'el_switch' && comp.variant === 'el-switch') {
        liveProps(comp.id, { switchClosed: !comp.props.switchClosed });
        playSound('click');
      } else if (comp.kit === 'el_switch' && comp.variant === 'dpdt-switch') {
        liveProps(comp.id, { dpdtPos: comp.props.dpdtPos ? 0 : 1 });
        playSound('click');
      } else if (comp.kit === 'digital_io' && comp.variant === 'sender-switch') {
        const on = !runtimeRef.current.pressed[comp.id];
        updateRuntime((r) => ({ ...r, pressed: { ...r.pressed, [comp.id]: on } }));
        playSound('click');
      } else if (comp.kit === 'digital_io' && comp.variant === 'seg7-switch') {
        const nextDigit = ((comp.props.segDigit ?? 0) + 1) & 0xf;
        liveProps(comp.id, { segDigit: nextDigit });
        playSound('click');
      }
    }
    if (mode === 'edit') {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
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
    const w = clientToWorld(e.clientX, e.clientY);
    dragRef.current = { kind: 'wire-bend', id, wx: w.x, wy: w.y, bendX0: wire.bendX ?? 0, bendY0: wire.bendY ?? 0, armed: false };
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
    setNavMenu(null);
    startWireDrag(e, id);
    playSound('click');
  };

  const handleWireGripPointerDown = (e: ReactPointerEvent, id: string) => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedWire(id);
    setSelected(null);
    setWireStart(null);
    startWireDrag(e, id);
    playSound('click');
  };

  const handleWireEndPointerDown = (e: ReactPointerEvent, id: string, end: 'from' | 'to') => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedWire(id);
    setSelected(null);
    setWireStart(null);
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
    setNavMenu(null);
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
      const nextX = clamp(Math.round((drag.bendX0 + dx) / 5) * 5, -360, 360);
      const nextY = clamp(Math.round((drag.bendY0 + dy) / 5) * 5, -360, 360);
      live((p) => ({ ...p, wires: p.wires.map((wr) => (wr.id === drag.id ? { ...wr, bendX: nextX, bendY: nextY } : wr)) }));
    } else if (drag.kind === 'wire-end') {
      const w = clientToWorld(e.clientX, e.clientY);
      const wire = projectRef.current.wires.find((x) => x.id === drag.id);
      if (!wire) return;
      const other = drag.end === 'from' ? wire.to : wire.from;
      const hit = nearestTerm(projectRef.current, viewRef.current, w.x, w.y, 34 / Math.max(0.6, zoom), other);
      setWireDrop(hit);
    } else {
      const w = clientToWorld(e.clientX, e.clientY);
      const nx = clamp(snapTo(w.x + drag.dx, snapStep), 70, 1130);
      const ny = clamp(snapTo(w.y + drag.dy, snapStep), 80, 690);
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
          supplyV: clamp(Number(raw.settings?.supplyV) || 415, 110, 690),
          loadPct: clamp(Number(raw.settings?.loadPct) || 1, 0, 2.5),
        };
        pastRef.current = [];
        futureRef.current = [];
        bumpHist();
        prevSolvedRef.current = null;
        setProjectBoth(next);
        setSettingsBoth(nextSettings);
        revTimerRef.current = { phase: 'idle', left: 0 };
        setRevTimerUi({ phase: 'idle', left: 0 });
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

  const autoAlign = async () => {
    const base = projectRef.current;
    let next: WBProject;
    try {
      next = await elkLayoutProject(base, snapStep);
    } catch {
      next = autoAlignProject(base, snapStep);
    }
    commit(() => next);
    fitFor(next, orientation);
    notify('Auto layout: parts placed and wires tidied');
    playSound('click');
  };

  const toggleDrain = () => {
    const next = !tankDrainRef.current;
    tankDrainRef.current = next;
    setTankDrain(next);
    addLog('info', next ? 'Tank drain valve opened.' : 'Tank drain valve closed.');
    playSound('click');
  };

  const tankS1 = project.components.find((c) => c.kit === 'pushbutton' && c.variant === 'selector');
  const autoSelS0 = project.autoMode
    ? project.components.find((c) => c.id === 's0' && c.kit === 'pushbutton' && c.variant === 'selector') ?? null
    : null;
  const viewLabel = view === 'schematic' ? 'Schematic' : view === 'wiring' ? 'Wiring' : '3D Panel';
  const viewIcon = view === 'schematic' ? <CircuitBoard size={14} /> : view === 'wiring' ? <Cable size={14} /> : <Box size={14} />;

  return (
    <div ref={shellRef} className={`wb-shell ${isFs ? 'is-fs' : ''} ${view === 'ar' ? 'is-ar' : ''}`}>
      <input ref={fileInputRef} type="file" accept=".json,application/json" className="wb-hidden-file" onChange={(e) => { const f = e.target.files?.[0]; if (f) loadFile(f); e.target.value = ''; }} />

      {/* Top Row 1: Back to Dashboard + Project Name + 3-Button Nav (View / Add / Tools) */}
      <header className="wb-head">
        <div className="wb-head-left">
          {onBack && (
            <button type="button" className="wb-back-btn" onClick={onBack} title="Back to Dashboard" aria-label="Back to Dashboard">
              <ArrowLeft size={16} />
              <span>Back</span>
            </button>
          )}
          <input
            className="wb-project-name"
            value={project.name}
            onChange={(e) => renameProject(e.target.value)}
            aria-label="Project name"
            placeholder="Untitled circuit"
            maxLength={48}
          />
          {running && <span className="wb-run-clock">{runClock}</span>}
        </div>

        <nav className="wb-nav3" aria-label="Editor navigation">
          {/* Button 1: View Mode switcher (Schematic / Wiring / 3D) */}
          <div className="wb-nav-drop">
            <button
              type="button"
              className={`wb-nav-btn ${navMenu === 'view' ? 'active' : ''}`}
              onClick={() => setNavMenu((m) => (m === 'view' ? null : 'view'))}
              aria-expanded={navMenu === 'view'}
              title="Switch diagram view"
            >
              {viewIcon}
              <span>{viewLabel}</span>
              <ChevronDown size={12} />
            </button>
            {navMenu === 'view' && (
              <div className="wb-popover" role="menu">
                <button type="button" role="menuitem" className={view === 'schematic' ? 'on' : ''} onClick={() => changeView('schematic')}>
                  <CircuitBoard size={15} /> Schematic (IEC)
                </button>
                <button type="button" role="menuitem" className={view === 'wiring' ? 'on' : ''} onClick={() => changeView('wiring')}>
                  <Cable size={15} /> Wiring (2D Panel)
                </button>
                <button type="button" role="menuitem" className={view === 'ar' ? 'on' : ''} onClick={() => changeView('ar')}>
                  <Box size={15} /> 3D Panel
                </button>
              </div>
            )}
          </div>

          {/* Button 2: Add Components */}
          <button
            type="button"
            className={`wb-nav-btn wb-nav-add ${toolModal === 'add' ? 'active' : ''}`}
            onClick={openAdd}
            title="Add components"
          >
            <Plus size={15} />
            <span>Add</span>
          </button>

          {/* Button 3: Tools & Diagnostics */}
          <div className="wb-nav-drop">
            <button
              type="button"
              className={`wb-nav-btn ${navMenu === 'tools' ? 'active' : ''}`}
              onClick={() => setNavMenu((m) => (m === 'tools' ? null : 'tools'))}
              aria-expanded={navMenu === 'tools'}
              title="Tools, wire colour, DRC & faults"
            >
              <SlidersHorizontal size={14} />
              <span>Tools</span>
              {(drcErrors + faultCount > 0) && <i className="wb-nav-badge">{drcErrors + faultCount}</i>}
              <ChevronDown size={12} />
            </button>
            {navMenu === 'tools' && (
              <div className="wb-popover wb-popover-tools" role="menu">
                {view !== 'ar' && (
                  <div className="wb-pop-section">
                    <span className="wb-kicker">WIRE COLOUR</span>
                    <div className="wb-pop-swatches">
                      {(Object.keys(WIRE_COLORS) as WireColorKey[]).map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={`wb-swatch ${wireColor === c ? 'on' : ''}`}
                          style={{ background: WIRE_COLORS[c].stroke }}
                          title={WIRE_COLORS[c].label}
                          aria-label={`Wire colour ${WIRE_COLORS[c].label}`}
                          onClick={() => { setWireColor(c); playSound('click'); }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <div className="wb-pop-section">
                  <span className="wb-kicker">DIAGNOSTICS</span>
                  <button type="button" onClick={() => { setNavMenu(null); setToolModal('drc'); }}>
                    <ShieldCheck size={14} /> DRC Check {(drcErrors + drcWarnings) > 0 && <b className="wb-pop-count">{drcErrors + drcWarnings}</b>}
                  </button>
                  <button type="button" onClick={() => { setNavMenu(null); setToolModal('faults'); }}>
                    <Zap size={14} /> Fault Injection {faultCount > 0 && <b className="wb-pop-count bad">{faultCount}</b>}
                  </button>
                  <button type="button" onClick={() => { setNavMenu(null); setToolModal('log'); }}>
                    <Gauge size={14} /> Event Log <b className="wb-pop-count">{logs.length}</b>
                  </button>
                  <button type="button" onClick={() => { setNavMenu(null); setToolModal('bom'); }}>
                    <FileSpreadsheet size={14} /> BOM &amp; Netlist
                  </button>
                  <button type="button" onClick={() => { setNavMenu(null); setToolModal('calc'); }}>
                    <Calculator size={14} /> Calculators
                  </button>
                </div>

                <div className="wb-pop-section">
                  <span className="wb-kicker">SHEET &amp; SIM</span>
                  {view !== 'ar' && (
                    <>
                      <button type="button" onClick={() => setGridOn((v) => !v)}>
                        <Grid3X3 size={14} /> Grid {gridOn ? 'ON' : 'OFF'}
                      </button>
                      {gridOn && (
                        <div className="wb-grid-opts">
                          <div className="wb-grid-seg" role="group" aria-label="Grid style">
                            <button type="button" className={gridStyle === 'dots' ? 'on' : ''} onClick={() => setGridStyle('dots')}>Dots</button>
                            <button type="button" className={gridStyle === 'lines' ? 'on' : ''} onClick={() => setGridStyle('lines')}>Lines</button>
                          </div>
                          <div className="wb-grid-seg" role="group" aria-label="Snap spacing">
                            {[10, 20, 40].map((step) => (
                              <button key={step} type="button" className={snapStep === step ? 'on' : ''} onClick={() => setSnapStep(step as 10 | 20 | 40)}>{step}</button>
                            ))}
                          </div>
                        </div>
                      )}
                      <button type="button" onClick={() => { void autoAlign(); setNavMenu(null); }}>
                        <LayoutGrid size={14} /> Auto-Layout Parts (ELK)
                      </button>
                      <button type="button" onClick={() => setPaperSheet((v) => !v)}>
                        <FileSpreadsheet size={14} /> Sheet {paperSheet ? 'Paper' : 'Dark stage'}
                      </button>
                      <button type="button" onClick={() => { changeOrientation(orientation === 'landscape' ? 'portrait' : 'landscape'); setNavMenu(null); }}>
                        {orientation === 'landscape' ? <Smartphone size={14} /> : <Monitor size={14} />} {orientation === 'landscape' ? 'Portrait Sheet' : 'Landscape Sheet'}
                      </button>
                    </>
                  )}
                  <div className="wb-pop-inline">
                    <span>Speed</span>
                    <select value={simSpeed} onChange={(e) => changeSpeed(Number(e.target.value))} aria-label="Simulation speed">
                      <option value={0.25}>0.25×</option>
                      <option value={0.5}>0.5×</option>
                      <option value={1}>1×</option>
                      <option value={2}>2×</option>
                      <option value={4}>4×</option>
                    </select>
                  </div>
                  <button type="button" onClick={toggleSound}>
                    {soundOn ? <Volume2 size={14} /> : <VolumeX size={14} />} Sound {soundOn ? 'ON' : 'OFF'}
                  </button>
                  <button type="button" onClick={() => { resetAll(); setNavMenu(null); }}>
                    <RotateCcw size={14} /> Reset Faults
                  </button>
                </div>

                <div className="wb-pop-section">
                  <span className="wb-kicker">SCHEMATIC LOOK</span>
                  <div className="wb-pop-inline">
                    <span>Symbols</span>
                    <div className="wb-grid-seg" role="group" aria-label="Symbol standard">
                      <button type="button" className={symbolStd === 'iec' ? 'on' : ''} onClick={() => setSymbolStd('iec')}>IEC box</button>
                      <button type="button" className={symbolStd === 'ansi' ? 'on' : ''} onClick={() => setSymbolStd('ansi')}>ANSI zigzag</button>
                    </div>
                  </div>
                  <div className="wb-pop-inline">
                    <span>Flow</span>
                    <select value={flowDir} onChange={(e) => setFlowDir(e.target.value as 'conventional' | 'electron')} aria-label="Current flow direction">
                      <option value="conventional">Conventional (+ → −)</option>
                      <option value="electron">Electron (− → +)</option>
                    </select>
                  </div>
                </div>

                <div className="wb-pop-section">
                  <span className="wb-kicker">FILE</span>
                  <button type="button" onClick={() => { loadTemplate('blank'); setNavMenu(null); }}>
                    <Plus size={14} /> New Blank Sheet
                  </button>
                  <button type="button" onClick={() => { exportFile(); setNavMenu(null); }}>
                    <Download size={14} /> Export JSON
                  </button>
                  <button type="button" onClick={() => { setNavMenu(null); fileInputRef.current?.click(); }}>
                    <Upload size={14} /> Import JSON
                  </button>
                  <button type="button" onClick={() => { setNavMenu(null); void toggleFullscreen(); }}>
                    {isFs ? <Minimize2 size={14} /> : <Maximize2 size={14} />} {isFs ? 'Exit Fullscreen' : 'Fullscreen'}
                  </button>
                  {onOpenExamples && (
                    <button type="button" onClick={() => { setNavMenu(null); onOpenExamples(); }}>
                      <BookOpen size={14} /> Examples
                    </button>
                  )}
                  {onOpenProjects && (
                    <button type="button" onClick={() => { setNavMenu(null); onOpenProjects(); }}>
                      <FolderOpen size={14} /> My Projects
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </nav>
      </header>

      {/* Quick edit for the selected part: sweep a value and watch the circuit react live. */}
      {activeComp && !editOpen && (() => {
        const c = activeComp;
        if (c.kit === 'resistor') {
          const r = c.props.resistance ?? 1000;
          const t = Math.max(0, Math.min(100, Math.round((Math.log10(Math.max(10, r) / 100) / 4) * 100)));
          return (
            <div className="wb-quickedit" role="group" aria-label="Quick edit">
              <span>{c.label} · R</span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={t}
                aria-label="Quick resistance"
                onChange={(e) => {
                  const v = Math.round(100 * Math.pow(10, (Number(e.target.value) / 100) * 4));
                  liveProps(c.id, { resistance: v });
                }}
              />
              <b>{r >= 1_000_000 ? `${(r / 1_000_000).toFixed(1)} MΩ` : r >= 1000 ? `${(r / 1000).toFixed(1)} kΩ` : `${Math.round(r)} Ω`}</b>
              <button type="button" onClick={() => setEditOpen(true)}>Edit…</button>
            </div>
          );
        }
        if (c.kit === 'dc_supply' && c.variant !== 'ac-func') {
          const v = c.props.dcV ?? 5;
          return (
            <div className="wb-quickedit" role="group" aria-label="Quick edit">
              <span>{c.label} · V</span>
              <input
                type="range"
                min={1}
                max={48}
                step={0.5}
                value={v}
                aria-label="Quick supply voltage"
                onChange={(e) => liveProps(c.id, { dcV: Number(e.target.value) })}
              />
              <b>{v.toFixed(1)} V</b>
              <button type="button" onClick={() => setEditOpen(true)}>Edit…</button>
            </div>
          );
        }
        return null;
      })()}

      {/* Bottom action dock (Undo / Redo / Run / Save / Duplicate / Delete / Rotate / contextual Edit) */}
      <div className="wb-actionbar" role="toolbar" aria-label="Circuit actions">
        <button type="button" className="wb-act-btn" onClick={undo} disabled={pastRef.current.length === 0} title="Undo (Ctrl+Z)" aria-label="Undo">
          <Undo2 size={14} /><span>Undo</span>
        </button>
        <button type="button" className="wb-act-btn" onClick={redo} disabled={futureRef.current.length === 0} title="Redo (Ctrl+Shift+Z)" aria-label="Redo">
          <Redo2 size={14} /><span>Redo</span>
        </button>
        <button type="button" className={`wb-act-btn wb-act-run ${running ? 'running' : ''}`} onClick={() => changeMode(running ? 'edit' : 'run')} title={running ? 'Stop simulation' : 'Run simulation'}>
          {running ? <><Square size={13} /><span>Stop</span></> : <><Play size={13} /><span>Run</span></>}
        </button>
        <button type="button" className="wb-act-btn" onClick={saveToProjects} title={savedAt ? `Saved ${savedAt}` : 'Save to My Projects'}>
          <Save size={14} /><span>Save</span>
        </button>
        <button type="button" className="wb-act-btn" onClick={duplicateSelected} disabled={!activeComp} title="Duplicate (Ctrl+D)">
          <Copy size={14} /><span>Duplicate</span>
        </button>
        <button type="button" className="wb-act-btn danger" onClick={deleteSelected} disabled={!activeComp && !activeWire} title="Delete selected">
          <Trash2 size={14} /><span>Delete</span>
        </button>
        <button type="button" className="wb-act-btn" onClick={rotateSelected} disabled={!activeComp} title="Rotate 90° (R)">
          <RotateCw size={14} /><span>Rotate</span>
        </button>
        <button
          type="button"
          className={`wb-act-btn wb-act-meter ${quickMeterOpen || popupComp?.kit === 'multimeter' ? 'on' : ''}`}
          onClick={() => {
            if (popupComp?.kit === 'multimeter') {
              setInstrumentId(null);
              setQuickMeterOpen(false);
            } else if (quickMeterOpen) {
              setQuickMeterOpen(false);
            } else {
              const existingDmm = project.components.find((c) => c.kit === 'multimeter');
              if (existingDmm) setInstrumentId(existingDmm.id);
              else setQuickMeterOpen(true);
              setProbePick(true);
            }
            playSound('click');
          }}
          title="Open smart multimeter (V / A / Ω / Continuity / Diode)"
        >
          <Gauge size={14} /><span>Meter</span>
        </button>
        <button
          type="button"
          className={`wb-act-btn wb-act-env ${envOpen ? 'on' : ''}`}
          onClick={() => { setEnvOpen((v) => !v); setNavMenu(null); setToolModal(null); }}
          title="Customise sensor environment: light, temperature, vibration, displacement and position"
          aria-expanded={envOpen}
        >
          <Sun size={14} /><span>Environment</span>
        </button>
        {(activeComp || activeWire) && (
          <button type="button" className="wb-act-btn wb-edit-btn" onClick={() => setEditOpen(true)} title="Edit electrical properties">
            <Wrench size={14} /><span>Edit</span>
          </button>
        )}
      </div>

      {toast && <div className="wb-toast" role="status">{toast}</div>}

      {/* Full-screen working canvas */}
      <main className={`wb-stage wb-stage-${view}${paperSheet && view === 'schematic' ? ' wb-paper' : ''}`}>
        {(probePick || probes.length === 1 || wireStart) && (
          <div className="wb-float-prompt" role="status">
            <span>
              {probePick || probes.length === 1
                ? <><Camera size={13} /> Tap two terminals to measure.</>
                : <>Wiring from <b>{wireStart?.term}</b> — tap target terminal or <kbd>Esc</kbd></>}
            </span>
            {probePick && <button type="button" onClick={() => setProbePick(false)}>Cancel</button>}
            {wireStart && <button type="button" onClick={() => setWireStart(null)}>Cancel</button>}
          </div>
        )}

        {envOpen && (
          <aside className="wb-env-panel" aria-label="Sensor environment controls">
            <div className="wb-env-head">
              <span><Sun size={14} /> ENVIRONMENT</span>
              <button type="button" onClick={() => setEnvOpen(false)} aria-label="Close environment panel"><X size={14} /></button>
            </div>
            <p className="wb-env-note">Sets the physical world around every matching sensor in this circuit. Watch the sensor value and the circuit output change live.</p>
            {!envSensors.hasLight && !envSensors.hasTemp && !envSensors.hasAccel && !envSensors.hasLvdt && !envSensors.hasPot && (
              <p className="wb-env-empty">This circuit has no environment sensor yet. Add an LDR, thermistor, accelerometer, LVDT or potentiometer sensor from the library, then come back here.</p>
            )}
            {envSensors.hasLight && (
              <div className="wb-env-row">
                <div className="wb-env-label"><span><Sun size={13} /> Light intensity</span><b>{envSensors.light} lux</b></div>
                <input type="range" min={0} max={2000} step={5} value={envSensors.light} onChange={(e) => applyEnvironment({ lightLux: Number(e.target.value) })} aria-label="Light intensity in lux" />
                <div className="wb-env-chips">
                  {[['Dark', 5], ['Indoor', 300], ['Daylight', 800], ['Sun', 2000]].map(([label, v]) => (
                    <button key={label} type="button" className={Math.abs(envSensors.light - Number(v)) < 10 ? 'on' : ''} onClick={() => applyEnvironment({ lightLux: Number(v) })}>{label} · {v} lx</button>
                  ))}
                </div>
              </div>
            )}
            {envSensors.hasTemp && (
              <div className="wb-env-row">
                <div className="wb-env-label"><span><Thermometer size={13} /> Temperature</span><b>{envSensors.temp} °C</b></div>
                <input type="range" min={-20} max={120} step={1} value={envSensors.temp} onChange={(e) => applyEnvironment({ tempC: Number(e.target.value) })} aria-label="Temperature in degrees Celsius" />
                <div className="wb-env-chips">
                  {[['Cold', 5], ['Room', 25], ['Warm', 60], ['Hot', 100]].map(([label, v]) => (
                    <button key={label} type="button" className={Math.abs(envSensors.temp - Number(v)) < 1 ? 'on' : ''} onClick={() => applyEnvironment({ tempC: Number(v) })}>{label} · {v} °C</button>
                  ))}
                </div>
              </div>
            )}
            {envSensors.hasAccel && (
              <div className="wb-env-row">
                <div className="wb-env-label"><span>Vibration / acceleration</span><b>{envSensors.accel.toFixed(1)} g</b></div>
                <input type="range" min={0} max={5} step={0.1} value={envSensors.accel} onChange={(e) => applyEnvironment({ accelG: Number(e.target.value) })} aria-label="Acceleration in g" />
              </div>
            )}
            {envSensors.hasLvdt && (
              <div className="wb-env-row">
                <div className="wb-env-label"><span>Displacement (LVDT)</span><b>{envSensors.dispMm.toFixed(1)} mm</b></div>
                <input type="range" min={-10} max={10} step={0.1} value={envSensors.dispMm} onChange={(e) => applyEnvironment({ dispMm: Number(e.target.value) })} aria-label="Displacement in millimetres" />
              </div>
            )}
            {envSensors.hasPot && (
              <div className="wb-env-row">
                <div className="wb-env-label"><span>Position (potentiometer)</span><b>{envSensors.positionPct} %</b></div>
                <input type="range" min={0} max={100} step={1} value={envSensors.positionPct} onChange={(e) => applyEnvironment({ positionPct: Number(e.target.value) })} aria-label="Position in percent" />
              </div>
            )}
          </aside>
        )}

        {view === 'ar' && (
          <>
            <video ref={videoRef} className={`wb-ar-video ${cameraState === 'on' ? 'on' : ''}`} autoPlay muted playsInline aria-hidden="true" />
            <div className="wb-ar-hud">
              {cameraState !== 'on' && cameraState !== 'starting' && (
                <button type="button" className="wb-ar-btn" onClick={() => void startCamera()}><Camera size={13} /> {cameraState === 'error' ? 'Retry camera' : 'AR camera'}</button>
              )}
              {cameraState === 'on' && <button type="button" className="wb-ar-btn" onClick={stopCamera}>Stop camera</button>}
            </div>
          </>
        )}

        <div
          className="wb-canvas-wrap"
          onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }}
          onDrop={handleDrop}
        >
          {view === 'ar' ? (
            <Panel3D
              project={project}
              runtime={runtime}
              solved={solved}
              selected={selected}
              tankLevel={tankLevel}
              arCameraActive={cameraState === 'on'}
              onSelectComp={(id) => { setSelected(id); setSelectedWire(null); }}
              onToggleMcb={(id) => {
                const open = !runtimeRef.current.mcbOpen[id];
                updateRuntime((r) => ({ ...r, mcbOpen: { ...r.mcbOpen, [id]: open } }));
                addLog(open ? 'warn' : 'ok', `MCB switched ${open ? 'OFF' : 'ON'}.`);
                playSound(open ? 'trip' : 'ok');
              }}
              onPressButton={(id, down) => {
                if (down) {
                  if (heldBtnRef.current?.releaseTimer) window.clearTimeout(heldBtnRef.current.releaseTimer);
                  heldBtnRef.current = { id, downAt: performance.now() };
                  updateRuntime((r) => ({ ...r, pressed: { ...r.pressed, [id]: true } }));
                  ensureAudio();
                  playSound('click');
                } else {
                  const held = heldBtnRef.current;
                  const elapsed = held && held.id === id ? performance.now() - held.downAt : 200;
                  if (elapsed >= 160) {
                    if (held?.id === id) heldBtnRef.current = null;
                    updateRuntime((r) => ({ ...r, pressed: { ...r.pressed, [id]: false } }));
                  } else {
                    window.setTimeout(() => {
                      if (heldBtnRef.current?.id === id) heldBtnRef.current = null;
                      updateRuntime((r) => ({ ...r, pressed: { ...r.pressed, [id]: false } }));
                    }, 160 - elapsed);
                  }
                }
              }}
              onToggleSwitch={(id) => {
                const on = !runtimeRef.current.pressed[id];
                updateRuntime((r) => ({ ...r, pressed: { ...r.pressed, [id]: on } }));
                ensureAudio();
                playSound('click');
              }}
              onResetOverload={(id) => {
                if (runtimeRef.current.overloadTripped[id]) {
                  updateRuntime((r) => ({ ...r, overloadTripped: { ...r.overloadTripped, [id]: false } }));
                  addLog('ok', 'Overload relay reset.');
                  playSound('click');
                }
              }}
              onResetContactor={(id) => {
                if (runtimeRef.current.contactorTripped[id]) {
                  updateRuntime((r) => ({ ...r, contactorTripped: { ...r.contactorTripped, [id]: false } }));
                  addLog('ok', 'Contactor reset.');
                  playSound('click');
                }
              }}
            />
          ) : (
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
              meterMode={meterMode}
              gridOn={gridOn}
              gridStyle={gridStyle}
              snapStep={snapStep}
              symbolStd={symbolStd}
              flowDir={flowDir}
              zoom={zoom}
              pan={pan}
              viewW={viewNow().w}
              viewH={viewNow().h}
              svgRef={svgRef}
              tankLevel={tankLevel}
              tankDrain={tankDrain}
              timerLeft={revTimerUi.left}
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
          )}

          {view !== 'ar' && compCount === 0 && (
            <div className="wb-empty">
              <Box size={26} />
              <b>Blank sheet</b>
              <span>Press Add in the top bar to place components.</span>
            </div>
          )}
        </div>

        {/* Floating corner Zoom controls for 2D views */}
        {view !== 'ar' && (
          <div className="wb-float-zoom" role="group" aria-label="Zoom controls">
            <button type="button" onClick={() => zoomAt(0.88)} aria-label="Zoom out"><ZoomOut size={13} /></button>
            <span>{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={() => zoomAt(1.14)} aria-label="Zoom in"><ZoomIn size={13} /></button>
            <button type="button" onClick={resetView} aria-label="Fit view" title="Fit circuit"><Maximize2 size={12} /></button>
          </div>
        )}

        {/* Compact floating Tank HUD when viewing water-tank circuit */}
        {project.machine === 'tank' && tankS1 && (
          <div className="wb-float-tank" role="group" aria-label="Tank level controls">
            <button
              type="button"
              className={runtime.pressed[tankS1.id] ? 'on' : ''}
              onClick={() => {
                const on = !runtimeRef.current.pressed[tankS1.id];
                updateRuntime((r) => ({ ...r, pressed: { ...r.pressed, [tankS1.id]: on } }));
                ensureAudio();
                playSound('click');
                addLog('info', `S1 selector switched ${on ? 'ON' : 'OFF'}.`);
              }}
            >
              S1 {runtime.pressed[tankS1.id] ? 'ON' : 'OFF'}
            </button>
            <button type="button" className={tankDrain ? 'drain' : ''} onClick={toggleDrain}>
              <Droplets size={12} /> {tankDrain ? 'Drain ON' : 'Drain'}
            </button>
            <span className="wb-float-lvl">{Math.round(tankLevel)}%</span>
          </div>
        )}

        {/* Compact floating Timer HUDs with inline editable seconds */}
        {project.autoMode === 'star-delta' && (() => {
          const ph = revTimerUi.phase;
          const kt1 = project.components.find((c) => c.id === 'kt1' || c.props.role === 'timer');
          const setS = kt1?.props.delayS ?? project.timerCfg?.fwdS ?? 5;
          const phaseClass = ph === 'star' ? 'star' : ph === 'sd-pause' ? 'pause' : ph === 'delta' ? 'delta' : 'idle';
          const phaseLabel = ph === 'star'
            ? `STAR ${Math.max(0, revTimerUi.left).toFixed(1)}s`
            : ph === 'sd-pause'
              ? `PAUSE ${Math.max(0, revTimerUi.left).toFixed(1)}s`
              : ph === 'delta'
                ? 'DELTA RUN'
                : 'READY';
          const nudge = (d: number) => {
            const v = clamp(Math.round((setS + d) * 2) / 2, 0.5, 60);
            commit((p) => ({
              ...p,
              timerCfg: { ...(p.timerCfg ?? { fwdS: 5, pauseS: 0.4, revS: 0 }), fwdS: v },
              components: p.components.map((c) => (c.props.role === 'timer' ? { ...c, tag: `${v}s TON`, props: { ...c.props, delayS: v } } : c)),
            }));
          };
          return (
            <div className="wb-float-tank" role="group" aria-label="Star-Delta timer controls">
              <span className="wb-float-lvl">-KT1</span>
              <span className={`wb-float-timer-phase ${phaseClass}`}>{phaseLabel}</span>
              <button type="button" onClick={() => nudge(-1)} aria-label="Decrease timer">−</button>
              <span className="wb-float-lvl">{setS}s</span>
              <button type="button" onClick={() => nudge(1)} aria-label="Increase timer">+</button>
            </div>
          );
        })()}
        {project.autoMode === 'star-delta-manual' && (() => {
          const ph = revTimerUi.phase;
          const phaseClass = ph === 'star' ? 'star' : ph === 'sd-pause' ? 'pause' : ph === 'delta' ? 'delta' : 'idle';
          const phaseLabel = ph === 'star'
            ? 'STAR · PRESS -S3'
            : ph === 'sd-pause'
              ? 'SWITCHING...'
              : ph === 'delta'
                ? 'DELTA RUN'
                : 'READY';
          const s1 = project.components.find((c) => c.id === 's1');
          const s2 = project.components.find((c) => c.id === 's2');
          const s3 = project.components.find((c) => c.id === 's3');
          return (
            <div className="wb-float-tank" role="group" aria-label="Manual Star-Delta controls">
              <span className={`wb-float-timer-phase ${phaseClass}`}>{phaseLabel}</span>
              {s2 && (
                <button type="button" className={ph === 'star' ? 'on' : ''} onClick={() => { ensureAudio(); playSound('click'); pressFor(s2.id, 220); }}>
                  -S2 STAR
                </button>
              )}
              {s3 && (
                <button type="button" className={ph === 'delta' ? 'drain' : ''} onClick={() => { ensureAudio(); playSound('click'); pressFor(s3.id, 220); }}>
                  -S3 DELTA
                </button>
              )}
              {s1 && (
                <button type="button" onClick={() => { ensureAudio(); playSound('click'); pressFor(s1.id, 220); }}>
                  -S1 STOP
                </button>
              )}
            </div>
          );
        })()}
        {(project.autoMode === 'traffic' || project.autoMode === 'cyclic') && autoSelS0 && (() => {
          const autoOn = !!runtime.pressed[autoSelS0.id];
          const ph = revTimerUi.phase;
          const isTraffic = project.autoMode === 'traffic';
          const setS = project.timerCfg?.fwdS ?? 4;
          const phaseClass = ph === 'tl-red' ? 'stop-red'
            : ph === 'tl-red-amber' || ph === 'tl-amber' ? 'rev'
              : ph === 'tl-green' || ph === 'cyc-run' ? 'fwd'
                : ph === 'cyc-pause' ? 'pause'
                  : 'idle';
          const phaseLabel = isTraffic
            ? (ph === 'tl-red' ? `RED ${Math.max(0, revTimerUi.left).toFixed(1)}s`
              : ph === 'tl-red-amber' ? `RED+AMB ${Math.max(0, revTimerUi.left).toFixed(1)}s`
                : ph === 'tl-green' ? `GREEN ${Math.max(0, revTimerUi.left).toFixed(1)}s`
                  : ph === 'tl-amber' ? `AMBER ${Math.max(0, revTimerUi.left).toFixed(1)}s`
                    : 'OFF')
            : (ph === 'cyc-run' ? `RUN ${Math.max(0, revTimerUi.left).toFixed(1)}s`
              : ph === 'cyc-pause' ? `PAUSE ${Math.max(0, revTimerUi.left).toFixed(1)}s`
                : 'IDLE');
          const nudge = (d: number) => {
            const v = clamp(Math.round(setS + d), 1, 60);
            commit((p) => ({
              ...p,
              timerCfg: { ...(p.timerCfg ?? { fwdS: 4, pauseS: 2, revS: 4 }), fwdS: v, ...(isTraffic ? { revS: v } : {}) },
            }));
          };
          return (
            <div className="wb-float-tank" role="group" aria-label="Auto sequence controls">
              <button
                type="button"
                className={autoOn ? 'on' : ''}
                onClick={() => {
                  const on = !runtimeRef.current.pressed[autoSelS0.id];
                  if (!on) {
                    revTimerRef.current = { phase: 'idle', left: 0 };
                    setRevTimerUi({ phase: 'idle', left: 0 });
                  }
                  updateRuntime((r) => ({ ...r, pressed: { ...r.pressed, [autoSelS0.id]: on }, timerPhase: on ? r.timerPhase : 'idle' }));
                  ensureAudio();
                  playSound('click');
                }}
              >
                {autoOn ? 'AUTO ON' : 'AUTO OFF'}
              </button>
              <span className={`wb-float-timer-phase ${phaseClass}`}>{phaseLabel}</span>
              <button type="button" onClick={() => nudge(-1)} aria-label="Decrease cycle time">−</button>
              <span className="wb-float-lvl">{setS}s</span>
              <button type="button" onClick={() => nudge(1)} aria-label="Increase cycle time">+</button>
            </div>
          );
        })()}
        {project.autoMode === 'timed-seq' && (() => {
          const ph = revTimerUi.phase;
          const setS = project.timerCfg?.fwdS ?? 4;
          const phaseClass = ph === 'seq-2' ? 'fwd' : ph === 'seq-1' ? 'star' : 'idle';
          const phaseLabel = ph === 'seq-1'
            ? `M1 ON · M2 in ${Math.max(0, revTimerUi.left).toFixed(1)}s`
            : ph === 'seq-2'
              ? 'M1 + M2 RUN'
              : 'READY';
          const nudge = (d: number) => {
            const v = clamp(Math.round(setS + d), 1, 60);
            commit((p) => ({ ...p, timerCfg: { ...(p.timerCfg ?? { fwdS: 4, pauseS: 0, revS: 0 }), fwdS: v } }));
          };
          return (
            <div className="wb-float-tank" role="group" aria-label="Timed sequence controls">
              <span className="wb-float-lvl">SEQ</span>
              <span className={`wb-float-timer-phase ${phaseClass}`}>{phaseLabel}</span>
              <button type="button" onClick={() => nudge(-1)} aria-label="Decrease delay">−</button>
              <span className="wb-float-lvl">{setS}s</span>
              <button type="button" onClick={() => nudge(1)} aria-label="Increase delay">+</button>
            </div>
          );
        })()}
        {project.autoMode === 'off-delay' && (() => {
          const ph = revTimerUi.phase;
          const setS = project.timerCfg?.pauseS ?? 6;
          const phaseClass = ph === 'off-delay' ? 'pause' : ph === 'off-run' ? 'fwd' : 'idle';
          const phaseLabel = ph === 'off-delay'
            ? `OFF IN ${Math.max(0, revTimerUi.left).toFixed(1)}s`
            : ph === 'off-run'
              ? 'FAN RUN'
              : 'STOPPED';
          const nudge = (d: number) => {
            const v = clamp(Math.round(setS + d), 1, 60);
            commit((p) => ({ ...p, timerCfg: { ...(p.timerCfg ?? { fwdS: 0, pauseS: 6, revS: 0 }), pauseS: v } }));
          };
          return (
            <div className="wb-float-tank" role="group" aria-label="Off-delay timer controls">
              <span className="wb-float-lvl">TOF</span>
              <span className={`wb-float-timer-phase ${phaseClass}`}>{phaseLabel}</span>
              <button type="button" onClick={() => nudge(-1)} aria-label="Decrease run-on">−</button>
              <span className="wb-float-lvl">{setS}s</span>
              <button type="button" onClick={() => nudge(1)} aria-label="Increase run-on">+</button>
            </div>
          );
        })()}
        {(project.autoMode === 'rev-auto' || project.autoMode === 'rev-auto-manual') && autoSelS0 && (() => {
          const isAutoMan = project.autoMode === 'rev-auto-manual';
          const autoOn = !!runtime.pressed[autoSelS0.id];
          const ph = revTimerUi.phase;
          const phaseClass = ph === 'fwd' ? 'fwd' : ph === 'rev' ? 'rev' : ph === 'pause-rev' || ph === 'pause-fwd' ? 'pause' : 'idle';
          const phaseLabel = ph === 'fwd'
            ? `FWD ${Math.max(0, revTimerUi.left).toFixed(1)}s`
            : ph === 'rev'
              ? `REV ${Math.max(0, revTimerUi.left).toFixed(1)}s`
              : ph === 'pause-rev' || ph === 'pause-fwd'
                ? `PAUSE ${Math.max(0, revTimerUi.left).toFixed(1)}s`
                : isAutoMan && !autoOn
                  ? 'MAN'
                  : 'IDLE';
          return (
            <div className="wb-float-tank" role="group" aria-label="Auto reversing timer controls">
              <button
                type="button"
                className={autoOn ? 'on' : ''}
                onClick={() => {
                  const on = !runtimeRef.current.pressed[autoSelS0.id];
                  if (!on) {
                    revTimerRef.current = { phase: 'idle', left: 0 };
                    setRevTimerUi({ phase: 'idle', left: 0 });
                  }
                  updateRuntime((r) => ({
                    ...r,
                    pressed: { ...r.pressed, [autoSelS0.id]: on },
                    timerPhase: on ? r.timerPhase : 'idle',
                  }));
                  ensureAudio();
                  playSound('click');
                  addLog('info', isAutoMan ? `S0 switched to ${on ? 'AUTO timer' : 'MANUAL'} mode.` : `S0 auto timer switched ${on ? 'ON' : 'OFF'}.`);
                }}
              >
                {isAutoMan ? (autoOn ? 'AUTO' : 'MAN') : `AUTO ${autoOn ? 'ON' : 'OFF'}`}
              </button>
              <span className={`wb-float-timer-phase ${phaseClass}`}>{phaseLabel}</span>
              <button
                type="button"
                onClick={() => {
                  const v = clamp((project.timerCfg?.fwdS ?? 5) - 1, 1, 60);
                  commit((p) => ({ ...p, timerCfg: { ...(p.timerCfg ?? { fwdS: 5, pauseS: 2, revS: 5 }), fwdS: v, revS: v } }));
                }}
                aria-label="Decrease phase time"
              >−</button>
              <span className="wb-float-lvl">{project.timerCfg?.fwdS ?? 5}s</span>
              <button
                type="button"
                onClick={() => {
                  const v = clamp((project.timerCfg?.fwdS ?? 5) + 1, 1, 60);
                  commit((p) => ({ ...p, timerCfg: { ...(p.timerCfg ?? { fwdS: 5, pauseS: 2, revS: 5 }), fwdS: v, revS: v } }));
                }}
                aria-label="Increase phase time"
              >+</button>
            </div>
          );
        })()}
        {project.machine === 'crane' && project.components.some((c) => c.id === 'sq1') && (
          <div className="wb-float-tank" role="group" aria-label="Crane limit switches">
            <span className="wb-float-lvl">LIMITS</span>
            <button
              type="button"
              className={runtime.pressed.sq2 ? 'drain' : ''}
              onClick={() => {
                const on = !runtimeRef.current.pressed.sq2;
                updateRuntime((r) => ({ ...r, pressed: { ...r.pressed, sq2: on } }));
                playSound('click');
                addLog(on ? 'warn' : 'info', `Limit switch -SQ2 (REV) ${on ? 'TRIPPED (open)' : 'released (closed)'}.`);
              }}
            >-SQ2 {runtime.pressed.sq2 ? 'OPEN' : 'NC'}</button>
            <button
              type="button"
              className={runtime.pressed.sq1 ? 'drain' : ''}
              onClick={() => {
                const on = !runtimeRef.current.pressed.sq1;
                updateRuntime((r) => ({ ...r, pressed: { ...r.pressed, sq1: on } }));
                playSound('click');
                addLog(on ? 'warn' : 'info', `Limit switch -SQ1 (FWD) ${on ? 'TRIPPED (open)' : 'released (closed)'}.`);
              }}
            >-SQ1 {runtime.pressed.sq1 ? 'OPEN' : 'NC'}</button>
          </div>
        )}
      </main>

      {/* Edit Properties Popup Modal with full numerical freedom */}
      {editOpen && (activeComp || activeWire) && (
        <div className="wb-modal-backdrop" onClick={() => setEditOpen(false)}>
          <div className="wb-modal" role="dialog" aria-modal="true" aria-label="Edit properties" onClick={(e) => e.stopPropagation()}>
            <div className="wb-modal-head">
              <div>
                <span className="wb-kicker">{activeComp ? `${activeComp.kit.toUpperCase()} · ${activeComp.id.toUpperCase()}` : `WIRE · W${activeWire?.number}`}</span>
                <h2>{activeComp ? activeComp.label : `${wireName(project, activeWire!.from)} → ${wireName(project, activeWire!.to)}`}</h2>
              </div>
              <button type="button" className="wb-modal-close" onClick={() => setEditOpen(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="wb-modal-body">
              {activeComp ? (
                <div className="wb-props">
                  <label className="wb-field">
                    <span>Name tag</span>
                    <input type="text" value={activeComp.label} maxLength={26} onChange={(e) => renameComp(activeComp.id, e.target.value)} />
                  </label>

                  {activeComp.kit === 'contactor' && (
                    <>
                      <label className="wb-field">
                        <span>Frame &amp; auxiliary contacts</span>
                        <select value={activeComp.variant} onChange={(e) => { const o = CONTACTOR_OPTIONS.find((x) => x.value === e.target.value); if (o) changeCompVariant(activeComp.id, o.value, { ratedA: o.ratedA, aux: o.aux }); }}>
                          {CONTACTOR_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </label>
                      <div className="wb-num-row">
                        <label className="wb-field">
                          <span>Rated current (A)</span>
                          <input type="number" min={1} max={630} step={0.5} value={activeComp.props.ratedA ?? 12} onChange={(e) => liveProps(activeComp.id, { ratedA: Math.max(0.1, Number(e.target.value) || 0.1) })} />
                        </label>
                        <label className="wb-field">
                          <span>Coil voltage (V~)</span>
                          <input type="number" min={12} max={690} step={1} value={activeComp.props.coilV ?? 230} onChange={(e) => liveProps(activeComp.id, { coilV: Math.max(12, Number(e.target.value) || 12) })} />
                        </label>
                      </div>
                      {activeComp.props.role === 'timer' && (
                        <div className="wb-num-row">
                          <label className="wb-field">
                            <span>Delay / Run time (s)</span>
                            <input
                              type="number"
                              min={0.5}
                              max={300}
                              step={0.5}
                              value={activeComp.props.delayS ?? project.timerCfg?.fwdS ?? 5}
                              onChange={(e) => {
                                const v = clamp(Number(e.target.value) || 0.5, 0.5, 300);
                                live((p) => ({
                                  ...p,
                                  timerCfg: { ...(p.timerCfg ?? { fwdS: 5, pauseS: 0.4, revS: 0 }), fwdS: v },
                                  components: p.components.map((c) => (c.id === activeComp.id ? { ...c, tag: `${v}s TON`, props: { ...c.props, delayS: v } } : c)),
                                }));
                              }}
                            />
                          </label>
                          <label className="wb-field">
                            <span>Changeover pause (s)</span>
                            <input
                              type="number"
                              min={0}
                              max={30}
                              step={0.1}
                              value={project.timerCfg?.pauseS ?? 0.4}
                              onChange={(e) => {
                                const v = clamp(Number(e.target.value) || 0, 0, 30);
                                live((p) => ({
                                  ...p,
                                  timerCfg: { ...(p.timerCfg ?? { fwdS: 5, pauseS: 0.4, revS: 0 }), pauseS: v },
                                }));
                              }}
                            />
                          </label>
                        </div>
                      )}
                      <div className="wb-live-grid">
                        <div><span>A1–A2 live</span><b>{coilVoltage(solved, activeComp)} V</b></div>
                        <div><span>State</span><b className={runtime.contactorTripped[activeComp.id] ? 'bad' : solved.coils[activeComp.id] ? 'ok' : ''}>{runtime.contactorTripped[activeComp.id] ? 'TRIPPED' : solved.coils[activeComp.id] ? 'ENERGISED' : 'OPEN'}</b></div>
                      </div>
                      {runtime.contactorTripped[activeComp.id] && (
                        <button type="button" className="wb-btn primary-wide" onClick={() => updateRuntime((r) => ({ ...r, contactorTripped: { ...r.contactorTripped, [activeComp.id]: false } }))}>Reset contactor</button>
                      )}
                    </>
                  )}

                  {activeComp.kit === 'mcb' && (
                    <>
                      <label className="wb-field">
                        <span>Standard C-curve preset</span>
                        <select value={String(activeComp.props.ratedA ?? 16)} onChange={(e) => { const a = Number(e.target.value); changeCompVariant(activeComp.id, `C${a}`, { ratedA: a }); }}>
                          {MCB_RATINGS.map((a) => <option key={a} value={a}>C{a} · {a} A · 3-pole</option>)}
                        </select>
                      </label>
                      <label className="wb-field">
                        <span>Rated current (A)</span>
                        <input type="number" min={1} max={250} step={0.5} value={activeComp.props.ratedA ?? 16} onChange={(e) => liveProps(activeComp.id, { ratedA: Math.max(0.5, Number(e.target.value) || 0.5) })} />
                      </label>
                      <div className="wb-live-grid">
                        <div><span>Breaking capacity</span><b>6 kA · IEC 60898</b></div>
                        <div><span>State</span><b className={runtime.mcbOpen[activeComp.id] ? 'bad' : 'ok'}>{runtime.mcbOpen[activeComp.id] ? 'OFF / OPEN' : 'ON / CLOSED'}</b></div>
                      </div>
                      <button
                        type="button"
                        className="wb-btn primary-wide"
                        onClick={() => {
                          const open = !runtimeRef.current.mcbOpen[activeComp.id];
                          updateRuntime((r) => ({ ...r, mcbOpen: { ...r.mcbOpen, [activeComp.id]: open } }));
                          playSound(open ? 'trip' : 'ok');
                        }}
                      >
                        {runtime.mcbOpen[activeComp.id] ? 'Switch MCB ON' : 'Switch MCB OFF'}
                      </button>
                    </>
                  )}

                  {activeComp.kit === 'overload' && (() => {
                    const min = activeComp.props.overloadMin ?? 5.5;
                    const max = activeComp.props.overloadMax ?? 8;
                    const set = activeComp.props.overloadSet ?? max;
                    return (
                      <>
                        <label className="wb-field">
                          <span>Preset range</span>
                          <select value={activeComp.variant} onChange={(e) => { const o = OL_OPTIONS.find((x) => x.value === e.target.value); if (o) changeCompVariant(activeComp.id, o.value, { overloadMin: o.min, overloadMax: o.max, overloadSet: o.max }); }}>
                            {OL_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                        </label>
                        <div className="wb-num-row">
                          <label className="wb-field">
                            <span>Range min (A)</span>
                            <input type="number" min={0.1} max={500} step={0.1} value={min} onChange={(e) => liveProps(activeComp.id, { overloadMin: Math.max(0.1, Number(e.target.value) || 0.1) })} />
                          </label>
                          <label className="wb-field">
                            <span>Range max (A)</span>
                            <input type="number" min={0.1} max={630} step={0.1} value={max} onChange={(e) => liveProps(activeComp.id, { overloadMax: Math.max(min, Number(e.target.value) || min) })} />
                          </label>
                        </div>
                        <label className="wb-field">
                          <span>Trip current setting (A)</span>
                          <input type="number" min={0.1} max={630} step={0.1} value={set} onChange={(e) => liveProps(activeComp.id, { overloadSet: Math.max(0.1, Number(e.target.value) || 0.1) })} />
                        </label>
                        <label className="wb-field range">
                          <span>Dial position <b>{set.toFixed(1)} A</b></span>
                          <input type="range" min={min} max={Math.max(min + 0.1, max)} step={0.1} value={clamp(set, min, Math.max(min + 0.1, max))} onChange={(e) => liveProps(activeComp.id, { overloadSet: Number(e.target.value) })} />
                        </label>
                        <div className="wb-live-grid">
                          <div><span>Aux contacts</span><b>95–96 NC · 97–98 NO</b></div>
                          <div><span>State</span><b className={runtime.overloadTripped[activeComp.id] ? 'bad' : 'ok'}>{runtime.overloadTripped[activeComp.id] ? 'TRIPPED' : 'HEALTHY'}</b></div>
                        </div>
                        {runtime.overloadTripped[activeComp.id] && (
                          <button type="button" className="wb-btn primary-wide" onClick={() => updateRuntime((r) => ({ ...r, overloadTripped: { ...r.overloadTripped, [activeComp.id]: false } }))}>Reset overload</button>
                        )}
                      </>
                    );
                  })()}

                  {activeComp.kit === 'motor' && (() => {
                    const m = solved.motors[activeComp.id];
                    return (
                      <>
                        <label className="wb-field">
                          <span>Standard motor preset</span>
                          <select value={activeComp.variant} onChange={(e) => { const o = MOTOR_OPTIONS.find((x) => x.value === e.target.value); if (o) changeCompVariant(activeComp.id, o.value, { kw: o.kw, fla: o.fla, ratedA: o.ratedA }); }}>
                            {MOTOR_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label} · 415 V</option>)}
                          </select>
                        </label>
                        <div className="wb-num-row">
                          <label className="wb-field">
                            <span>Power (kW)</span>
                            <input type="number" min={0.1} max={500} step={0.1} value={activeComp.props.kw ?? 3} onChange={(e) => liveProps(activeComp.id, { kw: Math.max(0.1, Number(e.target.value) || 0.1) })} />
                          </label>
                          <label className="wb-field">
                            <span>Full-load current (A)</span>
                            <input type="number" min={0.1} max={1000} step={0.1} value={activeComp.props.fla ?? 6.8} onChange={(e) => { const v = Math.max(0.1, Number(e.target.value) || 0.1); liveProps(activeComp.id, { fla: v, ratedA: v }); }} />
                          </label>
                        </div>
                        <label className="wb-field">
                          <span>Shaft load (%)</span>
                          <input type="number" min={0} max={250} step={5} value={Math.round(settings.loadPct * 100)} onChange={(e) => setSettingsBoth({ ...settings, loadPct: clamp((Number(e.target.value) || 0) / 100, 0, 2.5) })} />
                        </label>
                        <div className="wb-live-grid">
                          <div><span>Voltage U–V</span><b>{m?.on ? `${m.voltage.toFixed(0)} V` : '0 V'}</b></div>
                          <div><span>Current</span><b>{m?.on ? `${m.current.toFixed(2)} A` : '0.00 A'}</b></div>
                          <div><span>Speed</span><b>{m?.on ? `${Math.round(m.rpm)} rpm` : '0 rpm'}</b></div>
                          <div><span>Slip</span><b>{m?.on ? `${(((1500 - m.rpm) / 1500) * 100).toFixed(1)}%` : '—'}</b></div>
                        </div>
                      </>
                    );
                  })()}

                  {activeComp.kit === 'fuse' && (
                    <>
                      <label className="wb-field">
                        <span>Standard gG rating</span>
                        <select value={String(activeComp.props.ratedA ?? 2)} onChange={(e) => { const a = Number(e.target.value); changeCompVariant(activeComp.id, `${a}A`, { ratedA: a }); }}>
                          {FUSE_OPTIONS.map((a) => <option key={a} value={a}>{a} A · 500 V~</option>)}
                        </select>
                      </label>
                      <label className="wb-field">
                        <span>Fuse current rating (A)</span>
                        <input type="number" min={0.1} max={400} step={0.5} value={activeComp.props.ratedA ?? 2} onChange={(e) => liveProps(activeComp.id, { ratedA: Math.max(0.1, Number(e.target.value) || 0.1) })} />
                      </label>
                      <button
                        type="button"
                        className="wb-btn primary-wide"
                        onClick={() => updateRuntime((r) => ({ ...r, fusesBlown: { ...r.fusesBlown, [activeComp.id]: !r.fusesBlown[activeComp.id] } }))}
                      >
                        {runtime.fusesBlown[activeComp.id] ? 'Replace fuse (restore)' : 'Simulate blown fuse'}
                      </button>
                    </>
                  )}

                  {activeComp.kit === 'pushbutton' && (
                    <>
                      <label className="wb-field">
                        <span>Contact block</span>
                        <select value={activeComp.variant} onChange={(e) => changeCompVariant(activeComp.id, e.target.value, {})}>
                          {PB_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </label>
                      <div className="wb-live-grid">
                        <div><span>Terminals</span><b>{activeComp.variant === 'start' ? '3–4 NO' : activeComp.variant === 'selector' || activeComp.variant === 'float-no' ? '13–14 NO' : activeComp.variant === 'float-nc' ? '11–12 NC' : '1–2 NC'}</b></div>
                        <div><span>State</span><b>{runtime.pressed[activeComp.id] ? 'ACTUATED' : 'NORMAL'}</b></div>
                      </div>
                      <button
                        type="button"
                        className="wb-btn primary-wide"
                        onClick={() => {
                          if (activeComp.variant === 'start' || activeComp.variant === 'stop') {
                            pressFor(activeComp.id, 300);
                          } else {
                            updateRuntime((r) => ({ ...r, pressed: { ...r.pressed, [activeComp.id]: !r.pressed[activeComp.id] } }));
                          }
                          playSound('click');
                        }}
                      >
                        {activeComp.variant === 'start' || activeComp.variant === 'stop' ? 'Pulse button' : runtime.pressed[activeComp.id] ? 'Release switch' : 'Actuate switch'}
                      </button>
                    </>
                  )}

                  {activeComp.kit === 'lamp' && (
                    <>
                      <label className="wb-field">
                        <span>Lens colour</span>
                        <select value={activeComp.variant} onChange={(e) => changeCompVariant(activeComp.id, e.target.value, {})}>
                          {LAMP_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </label>
                      <label className="wb-field">
                        <span>Rated voltage (V~)</span>
                        <input type="number" min={12} max={480} step={1} value={activeComp.props.coilV ?? 230} onChange={(e) => liveProps(activeComp.id, { coilV: Math.max(12, Number(e.target.value) || 12) })} />
                      </label>
                      <div className="wb-live-grid">
                        <div><span>Status</span><b className={solved.lamps[activeComp.id] ? 'ok' : ''}>{solved.lamps[activeComp.id] ? 'LIT' : 'OFF'}</b></div>
                        <div><span>Terminals</span><b>X1 – X2</b></div>
                      </div>
                    </>
                  )}

                  {activeComp.kit === 'supply' && (() => {
                    const is1Ph = activeComp.variant === '230V-1P' || activeComp.variant === '120V-1P';
                    const supV = is1Ph ? (activeComp.props.dcV ?? (activeComp.variant === '120V-1P' ? 120 : 230)) : settings.supplyV;
                    return (
                      <>
                        <label className="wb-field">
                          <span>Supply topology</span>
                          <select
                            value={activeComp.variant}
                            onChange={(e) => {
                              const v = e.target.value;
                              if (v === '230V-1P') changeCompVariant(activeComp.id, v, { dcV: 230, freqHz: 50 });
                              else if (v === '120V-1P') changeCompVariant(activeComp.id, v, { dcV: 120, freqHz: 60 });
                              else changeCompVariant(activeComp.id, '415V', { dcV: undefined, freqHz: 50 });
                            }}
                          >
                            <option value="415V">3P + N + PE (415 V 3~)</option>
                            <option value="230V-1P">1P + N + PE (230 V 1~)</option>
                            <option value="120V-1P">1P + N + PE (120 V 1~)</option>
                          </select>
                        </label>
                        <div className="wb-num-row">
                          <label className="wb-field">
                            <span>{is1Ph ? 'Single-phase voltage (V~)' : 'Supply voltage (V~)'}</span>
                            <input
                              type="number"
                              min={is1Ph ? 12 : 110}
                              max={is1Ph ? 277 : 690}
                              step={1}
                              value={supV}
                              onChange={(e) => {
                                const val = Number(e.target.value) || (is1Ph ? 230 : 415);
                                if (is1Ph) liveProps(activeComp.id, { dcV: clamp(val, 12, 277) });
                                else setSettingsBoth({ ...settings, supplyV: clamp(val, 110, 690) });
                              }}
                            />
                          </label>
                          <label className="wb-field">
                            <span>Load factor (%)</span>
                            <input type="number" min={0} max={250} step={5} value={Math.round(settings.loadPct * 100)} onChange={(e) => setSettingsBoth({ ...settings, loadPct: clamp((Number(e.target.value) || 0) / 100, 0, 2.5) })} />
                          </label>
                        </div>
                        <label className="wb-field range">
                          <span>Supply slider <b>{supV} V</b></span>
                          <input
                            type="range"
                            min={is1Ph ? 12 : 110}
                            max={is1Ph ? 277 : 690}
                            step={1}
                            value={supV}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              if (is1Ph) liveProps(activeComp.id, { dcV: val });
                              else setSettingsBoth({ ...settings, supplyV: val });
                            }}
                          />
                        </label>
                        <div className="wb-live-grid">
                          <div><span>Line voltage</span><b className={runtime.overvoltage ? 'bad' : ''}>{solved.lineV.toFixed(0)} V</b></div>
                          <div><span>Phase voltage</span><b>{solved.phaseV.toFixed(0)} V</b></div>
                        </div>
                      </>
                    );
                  })()}

                  {ALL_EXTRA_KITS.includes(activeComp.kit) && (
                    <ElectronicEditPanel
                      comp={activeComp}
                      solved={solved}
                      onUpdate={(patch) => liveProps(activeComp.id, patch)}
                      onChangeVariant={(variant, patch) => changeCompVariant(activeComp.id, variant, patch)}
                    />
                  )}

                  {isInstrument(activeComp.kit) && (
                    <button type="button" className="wb-btn primary-wide" onClick={() => { setEditOpen(false); setInstrumentId(activeComp.id); }}>
                      <Gauge size={14} /> Open instrument panel
                    </button>
                  )}

                  <div className="wb-term-list">
                    <span className="wb-kicker">TERMINALS · {selectedPorts.length}</span>
                    <div>{selectedPorts.map((t) => <code key={t.term} className={terminalVoltageClass(solved, activeComp.id, t.term)}>{t.label}</code>)}</div>
                  </div>
                </div>
              ) : activeWire ? (
                <div className="wb-props">
                  <div className="wb-field">
                    <span>Conductor colour</span>
                    <div className="wb-pop-swatches">
                      {(Object.keys(WIRE_COLORS) as WireColorKey[]).map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={`wb-swatch ${activeWire.color === c ? 'on' : ''}`}
                          style={{ background: WIRE_COLORS[c].stroke }}
                          title={WIRE_COLORS[c].label}
                          onClick={() => changeWireColor(activeWire.id, c)}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="wb-num-row">
                    <label className="wb-field">
                      <span>Wire ferrule label</span>
                      <input
                        type="text"
                        maxLength={14}
                        placeholder={`W${activeWire.number}`}
                        value={activeWire.label ?? ''}
                        onChange={(e) => live((p) => ({ ...p, wires: p.wires.map((w) => (w.id === activeWire.id ? { ...w, label: e.target.value } : w)) }))}
                      />
                    </label>
                    <label className="wb-field">
                      <span>Cross-section (mm²)</span>
                      <select
                        value={String(activeWire.sizeMm2 ?? (activeWire.color === 'brown' || activeWire.color === 'black' || activeWire.color === 'grey' ? 2.5 : 1.5))}
                        onChange={(e) => live((p) => ({ ...p, wires: p.wires.map((w) => (w.id === activeWire.id ? { ...w, sizeMm2: Number(e.target.value) } : w)) }))}
                      >
                        {[0.75, 1, 1.5, 2.5, 4, 6, 10].map((s) => <option key={s} value={s}>{s} mm²</option>)}
                      </select>
                    </label>
                  </div>
                  <label className="wb-field">
                    <span>Routing alignment</span>
                    <select
                      value={activeWire.route ?? 'auto'}
                      onChange={(e) => commit((p) => ({ ...p, wires: p.wires.map((w) => (w.id === activeWire.id ? { ...w, route: e.target.value as 'auto' | 'hv' | 'vh' } : w)) }))}
                    >
                      <option value="auto">Auto (panel ducts / orthogonal)</option>
                      <option value="hv">Horizontal → Vertical</option>
                      <option value="vh">Vertical → Horizontal</option>
                    </select>
                  </label>
                  <div className="wb-num-row">
                    <label className="wb-field">
                      <span>Offset X (px)</span>
                      <input
                        type="number"
                        min={-360}
                        max={360}
                        step={5}
                        value={activeWire.bendX ?? 0}
                        onChange={(e) => live((p) => ({ ...p, wires: p.wires.map((w) => (w.id === activeWire.id ? { ...w, bendX: clamp(Number(e.target.value) || 0, -360, 360) } : w)) }))}
                      />
                    </label>
                    <label className="wb-field">
                      <span>Offset Y (px)</span>
                      <input
                        type="number"
                        min={-360}
                        max={360}
                        step={5}
                        value={activeWire.bendY ?? 0}
                        onChange={(e) => live((p) => ({ ...p, wires: p.wires.map((w) => (w.id === activeWire.id ? { ...w, bendY: clamp(Number(e.target.value) || 0, -360, 360) } : w)) }))}
                      />
                    </label>
                  </div>
                  <label className="wb-field range">
                    <span>Horizontal shift X <b>{activeWire.bendX ?? 0} px</b></span>
                    <input type="range" min={-200} max={200} step={5} value={clamp(activeWire.bendX ?? 0, -200, 200)} onChange={(e) => live((p) => ({ ...p, wires: p.wires.map((w) => (w.id === activeWire.id ? { ...w, bendX: Number(e.target.value) } : w)) }))} />
                  </label>
                  <label className="wb-field range">
                    <span>Vertical shift Y <b>{activeWire.bendY ?? 0} px</b></span>
                    <input type="range" min={-200} max={200} step={5} value={clamp(activeWire.bendY ?? 0, -200, 200)} onChange={(e) => live((p) => ({ ...p, wires: p.wires.map((w) => (w.id === activeWire.id ? { ...w, bendY: Number(e.target.value) } : w)) }))} />
                  </label>
                  <div className="wb-live-grid">
                    <div><span>From</span><b>{wireName(project, activeWire.from)}</b></div>
                    <div><span>To</span><b>{wireName(project, activeWire.to)}</b></div>
                    <div><span>Potential</span><b>{netVoltageText(project, solved, activeWire.from)}</b></div>
                    <div><span>Size</span><b>{activeWire.sizeMm2 ?? (activeWire.color === 'brown' || activeWire.color === 'black' || activeWire.color === 'grey' ? 2.5 : 1.5)} mm²</b></div>
                  </div>
                  <div className="wb-prop-actions">
                    <button type="button" className="wb-btn" onClick={() => { commit((p) => ({ ...p, wires: p.wires.map((w) => (w.id === activeWire.id ? { ...w, from: w.to, to: w.from } : w)) })); }}>Swap ends</button>
                    <button type="button" className="wb-btn" onClick={() => { commit((p) => ({ ...p, wires: p.wires.map((w) => (w.id === activeWire.id ? { ...w, bend: 0, bendX: 0, bendY: 0, route: 'auto' } : w)) })); }}>Straighten</button>
                    <button type="button" className="wb-btn danger" onClick={() => { deleteWire(activeWire.id); setEditOpen(false); }}><Trash2 size={14} /> Delete</button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Add Components Popup Modal (triggered from 3-button nav "Add") */}
      {toolModal === 'add' && (
        <div className="wb-modal-backdrop" onClick={() => setToolModal(null)}>
          <div className="wb-modal wb-modal-wide wb-add-modal" role="dialog" aria-modal="true" aria-label="Add components" onClick={(e) => e.stopPropagation()}>
            <div className="wb-modal-head">
              <div>
                <span className="wb-kicker">IEC 60617 · IEC 81346 LIBRARY</span>
                <h2>Add components <small className="wb-add-count">{project.components.length} on sheet</small></h2>
              </div>
              <button type="button" className="wb-modal-close" onClick={() => setToolModal(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="wb-modal-body">
              <label className="wb-lib-search">
                <Search size={14} />
                <input
                  ref={addSearchRef}
                  value={libQuery}
                  onChange={(e) => setLibQuery(e.target.value)}
                  placeholder="Search parts by name, value or function…"
                  aria-label="Search parts"
                  autoFocus
                />
                {libQuery && <button type="button" onClick={() => setLibQuery('')} aria-label="Clear search"><X size={12} /></button>}
              </label>
              {recentAdds.length > 0 && !libQuery && (
                <div className="wb-recent">
                  <span className="wb-kicker">ADDED IN THIS SESSION · TAP TO ADD AGAIN</span>
                  <div className="wb-recent-row">
                    {recentAdds.map((key) => {
                      const it = itemFor(key);
                      return (
                        <button
                          key={key}
                          type="button"
                          className="wb-recent-chip"
                          style={{ '--cat': libItemColor(key) } as CSSProperties}
                          onClick={() => addComponent(key)}
                        >
                          <Plus size={11} /> {it.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <div className="wb-lib-cats" role="group" aria-label="Library category">
                {LIBRARY.map((g) => (
                  <button
                    key={g.key}
                    type="button"
                    className={libCat === g.key && !libQuery ? 'on' : ''}
                    style={{ '--cat': LIB_CATEGORY_COLOR[g.key] ?? '#93c5fd' } as CSSProperties}
                    onClick={() => { setLibCat(g.key); setLibQuery(''); addSearchRef.current?.focus(); }}
                  >
                    {g.shortTitle ?? g.title.split(' ')[0]} <i>{g.items.length}</i>
                  </button>
                ))}
              </div>
              <div className="wb-add-info">
                <span>{libQuery ? `Search results · ${libItems.length} parts` : `${libGroup.title} · ${libItems.length} parts`}</span>
                <span className="wb-add-legend">
                  <i style={{ background: '#fbbf24' }} />Power
                  <i style={{ background: '#fb923c' }} />Analog
                  <i style={{ background: '#a78bfa' }} />Logic
                  <i style={{ background: '#2dd4bf' }} />Sensor
                </span>
              </div>
              <div className="wb-add-grid">
                {libItems.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className="wb-lib-item"
                    style={{ '--cat': libItemColor(item.key) } as CSSProperties}
                    onClick={() => addComponent(item.key)}
                    title={`Add ${item.title} — panel stays open`}
                  >
                    <span className="wb-lib-sym"><LibrarySymbolIcon kit={item.kit} variant={item.variant} /></span>
                    <span><b>{item.title}</b><small>{item.sub}</small></span>
                    <span className="wb-lib-plus" aria-hidden="true"><Plus size={13} /></span>
                  </button>
                ))}
                {libItems.length === 0 && (
                  <div className="wb-add-empty">No parts match “{libQuery}”. Try “zener”, “op-amp”, “LDR” or “ADC”.</div>
                )}
              </div>
            </div>
            <div className="wb-add-foot">
              <span>{addCount > 0 ? `${addCount} part${addCount === 1 ? '' : 's'} added · panel stays open` : 'Tap a part to add it. The panel stays open for more parts.'}</span>
              <div>
                {addCount > 0 && (
                  <button type="button" className="wb-mini-btn" onClick={() => { setAddCount(0); setRecentAdds([]); }}>Clear count</button>
                )}
                <button type="button" className="wb-mini-btn wb-add-done" onClick={() => setToolModal(null)}>Done</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DRC Popup Modal */}
      {toolModal === 'drc' && (
        <div className="wb-modal-backdrop" onClick={() => setToolModal(null)}>
          <div className="wb-modal" role="dialog" aria-modal="true" aria-label="Design Rule Check" onClick={(e) => e.stopPropagation()}>
            <div className="wb-modal-head">
              <div>
                <span className="wb-kicker">IEC 60204</span>
                <h2>Design Rule Check</h2>
              </div>
              <button type="button" className="wb-modal-close" onClick={() => setToolModal(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="wb-modal-body wb-drc">
              <div className={`wb-drc-summary ${drcErrors > 0 ? 'bad' : drcWarnings > 0 ? 'warn' : 'ok'}`}>
                <ShieldCheck size={15} />
                <span>{drcErrors === 0 && drcWarnings === 0 ? 'Every checked rule passed.' : `${drcErrors} error(s) · ${drcWarnings} warning(s)`}</span>
              </div>
              {drcIssues.length > 0 && (
                <div className="wb-drc-list">
                  {drcIssues.map((issue) => (
                    <button
                      key={issue.id}
                      type="button"
                      className={`wb-drc-row ${issue.severity}`}
                      onClick={() => { if (issue.compId) { setSelected(issue.compId); setSelectedWire(null); setToolModal(null); setEditOpen(true); } }}
                    >
                      <span className="wb-drc-tag">{issue.rule}</span>
                      <span className="wb-drc-msg">{issue.message}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fault Injection Popup Modal */}
      {toolModal === 'faults' && (
        <div className="wb-modal-backdrop" onClick={() => setToolModal(null)}>
          <div className="wb-modal" role="dialog" aria-modal="true" aria-label="Fault Injection" onClick={(e) => e.stopPropagation()}>
            <div className="wb-modal-head">
              <div>
                <span className="wb-kicker">PROTECTION TEST</span>
                <h2>Fault Injection</h2>
              </div>
              <button type="button" className="wb-modal-close" onClick={() => setToolModal(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="wb-modal-body wb-faults">
              <div className="wb-fault-btns">
                <button type="button" className="wb-fault-btn overload" onClick={() => injectFault('overload')} disabled={!hasOverload}>
                  <span><b>Thermal overload trip</b><small>Open 95–96 and main poles</small></span>
                </button>
                <button type="button" className="wb-fault-btn short" onClick={() => injectFault('short')}>
                  <span><b>Short circuit L–N</b><small>≈ 6 kA · MCB trips instantly</small></span>
                </button>
                <button type="button" className={`wb-fault-btn surge ${runtime.overvoltage ? 'active' : ''}`} onClick={() => injectFault('overvoltage')}>
                  <span><b>{runtime.overvoltage ? 'Remove overvoltage' : 'Overvoltage +15%'}</b><small>Supply surge</small></span>
                </button>
                <button type="button" className={`wb-fault-btn phase ${runtime.phaseLoss ? 'active' : ''}`} onClick={() => injectFault('phaseLoss')}>
                  <span><b>{runtime.phaseLoss ? 'Restore phase L3' : 'Phase loss L3'}</b><small>Single-phase condition</small></span>
                </button>
                <button type="button" className="wb-fault-btn fuse" onClick={() => injectFault('fuse')} disabled={!hasFuse}>
                  <span><b>Blow control fuse</b><small>Open control circuit</small></span>
                </button>
              </div>
              <button type="button" className="wb-btn primary-wide" onClick={resetAll}><RotateCcw size={14} /> Clear faults &amp; reset panel</button>
            </div>
          </div>
        </div>
      )}

      {/* Event Log Popup Modal */}
      {toolModal === 'log' && (
        <div className="wb-modal-backdrop" onClick={() => setToolModal(null)}>
          <div className="wb-modal" role="dialog" aria-modal="true" aria-label="Event log" onClick={(e) => e.stopPropagation()}>
            <div className="wb-modal-head">
              <div>
                <span className="wb-kicker">SIMULATION</span>
                <h2>Event Log</h2>
              </div>
              <button type="button" className="wb-modal-close" onClick={() => setToolModal(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="wb-modal-body wb-log">
              <div className="wb-log-actions">
                <span>{logs.length} events</span>
                <button type="button" className="wb-mini-btn" onClick={() => setLogs([])} disabled={logs.length === 0}>Clear</button>
              </div>
              <div className="wb-log-list" role="log" aria-live="polite">
                {logs.length === 0 && <p className="wb-prop-note">No events yet.</p>}
                {logs.map((entry) => (
                  <div key={entry.id} className={`wb-log-row ${entry.kind}`}>
                    <span className="wb-log-dot" />
                    <div><time>{clockLabel(entry.sim)}</time><p>{entry.text}</p></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {toolModal === 'bom' && (
        <BomNetlistModal
          project={project}
          solved={solved}
          onClose={() => setToolModal(null)}
          onSelectComp={(id) => {
            setSelected(id);
            setSelectedWire(null);
            setEditOpen(true);
          }}
        />
      )}

      {toolModal === 'calc' && (
        <CalculatorsModal onClose={() => setToolModal(null)} />
      )}

      {(popupComp || quickMeterOpen) && (
        <div className="wb-inst-popup" role="dialog" aria-label={popupComp ? `${popupComp.label} instrument panel` : 'Smart multimeter panel'}>
          <div className="wb-inst-popup-head">
            <span className="wb-kicker">{popupComp ? `INSTRUMENT · ${popupComp.label}` : 'POCKET INSTRUMENT · VL-850'}</span>
            <button type="button" className="wb-modal-close" onClick={() => { setInstrumentId(null); setQuickMeterOpen(false); setProbePick(false); }} aria-label="Close instrument panel"><X size={15} /></button>
          </div>
          <div className="wb-inst-popup-body">
            {(!popupComp || popupComp.kit === 'multimeter') && (
              <Multimeter
                project={project}
                solved={solved}
                probes={popupComp ? meterProbes : probes}
                mode={meterMode}
                onMode={(m) => { setMeterMode(m); setProbePick(true); playSound('click'); }}
                onClear={() => { setProbes([]); setProbePick(false); playSound('click'); }}
                onSwap={() => { setProbes((p) => (p.length < 2 ? p : [p[1], p[0]])); playSound('click'); }}
              />
            )}
            {popupComp?.kit === 'oscilloscope' && <Oscilloscope solved={solved} clock={clock} />}
            {popupComp?.kit === 'clampmeter' && <ClampMeter project={project} solved={solved} probes={clampProbe ? [clampProbe] : []} />}
            {popupComp?.kit === 'logicanalyzer' && <LogicAnalyzer project={project} solved={solved} runtime={runtime} />}
          </div>
          <p className="wb-inst-popup-note">
            {wiredProbes.length > 0
              ? `Probes wired to ${wiredProbes.map((p) => wireName(project, p)).join(' · ')}.`
              : 'Tap any two terminals on the canvas to touch RED and BLACK probes.'}
          </p>
        </div>
      )}
    </div>
  );
}

/* ------------------------------- small helpers ----------------------------- */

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
  if (root === solved.neutralRoot || solved.nodeV[root] === 0) return 'neutral';
  if ((solved.nodeV[root] !== undefined && Math.abs(solved.nodeV[root]) > 0.05) || (solved.nodeAcV[root] ?? 0) > 0.05) return 'live';
  return '';
}

function netVoltageText(project: WBProject, solved: WBSolved, ref: WBTerminal): string {
  const c = project.components.find((x) => x.id === ref.comp);
  if (!c) return '0.0 V';
  const root = solved.roots[`${ref.comp}:${ref.term}`];
  if (!root) return '0.0 V';
  const phase = solved.rootPhase[root];
  if (phase) return `${Math.round(solved.phaseV * 10) / 10} V~ to N`;
  if (solved.nodeAcV[root] !== undefined && solved.nodeAcV[root] > 0.05) {
    const f = solved.nodeFreq[root];
    return `${solved.nodeAcV[root].toFixed(2)} V~${f ? ` @ ${f} Hz` : ''}`;
  }
  if (solved.nodeV[root] !== undefined) {
    const v = solved.nodeV[root];
    return `${v >= 0 ? '+' : ''}${v.toFixed(2)} V DC`;
  }
  if (root === solved.neutralRoot) return '0.0 V (neutral)';
  return '0.0 V (floating)';
}
