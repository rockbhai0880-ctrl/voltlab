import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  WIRE_COLORS,
  netState,
  type WBComp,
  type WBProject,
  type WBRuntime,
  type WBSolved,
} from './model';
import { ALL_EXTRA_KITS, extraTerminalDefs } from './electronicsData';

interface Panel3DProps {
  project: WBProject;
  runtime: WBRuntime;
  solved: WBSolved;
  selected: string | null;
  tankLevel: number;
  arCameraActive?: boolean;
  onSelectComp: (id: string) => void;
  onToggleMcb: (id: string) => void;
  onPressButton: (id: string, down: boolean) => void;
  onToggleSwitch: (id: string) => void;
  onResetOverload: (id: string) => void;
  onResetContactor: (id: string) => void;
}

type CamPreset = 'iso' | 'front' | 'motor' | 'tank';

const PRESETS: Record<CamPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  iso: { pos: [5.4, 3.6, 8.6], target: [0.2, 0.2, 0] },
  front: { pos: [0, 0.4, 9.6], target: [0, 0.15, 0] },
  motor: { pos: [5.6, 1.3, 4.4], target: [2.3, -1.65, 1.45] },
  tank: { pos: [-5.8, 1.7, 5.2], target: [-3.2, -0.7, 1.25] },
};

const COMP_COLORS: Record<string, number> = {
  start: 0x22c55e,
  stop: 0xef4444,
  estop: 0xdc2626,
  selector: 0xf59e0b,
  'float-no': 0x38bdf8,
  'float-nc': 0x0ea5e9,
};

const LAMP_HEX: Record<string, number> = {
  green: 0x22c55e,
  red: 0xef4444,
  amber: 0xf59e0b,
  blue: 0x3b82f6,
};

function makeLabelTexture(text: string, sub?: string, bg = '#151c24', fg = '#e6edf3', accent = '#3fb950'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, c.width, 8);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, c.width - 4, c.height - 4);
  ctx.fillStyle = fg;
  ctx.font = 'bold 40px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 10), c.width / 2, sub ? 42 : 52);
  if (sub) {
    ctx.fillStyle = '#9fb0c4';
    ctx.font = '600 20px Inter, sans-serif';
    ctx.fillText(sub.slice(0, 18), c.width / 2, 74);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeTrunkingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#343d48';
  ctx.fillRect(0, 0, 512, 64);
  ctx.fillStyle = '#262d36';
  ctx.fillRect(0, 0, 512, 6);
  ctx.fillRect(0, 58, 512, 6);
  ctx.fillStyle = '#141920';
  for (let x = 8; x < 512; x += 18) {
    ctx.fillRect(x, 12, 6, 40);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

/** Build a crisp Manhattan orthogonal CurvePath with subtle corner fillets for realistic panel wiring. */
function buildOrthoWireCurve(rawPts: THREE.Vector3[], radius = 0.08): THREE.CurvePath<THREE.Vector3> {
  // Remove consecutive duplicates / near-zero segments
  const pts: THREE.Vector3[] = [];
  for (const p of rawPts) {
    if (pts.length === 0 || pts[pts.length - 1].distanceTo(p) > 0.015) {
      pts.push(p.clone());
    }
  }
  const path = new THREE.CurvePath<THREE.Vector3>();
  if (pts.length < 2) {
    const a = pts[0] ?? new THREE.Vector3();
    path.add(new THREE.LineCurve3(a, a.clone().add(new THREE.Vector3(0, 0.01, 0))));
    return path;
  }
  if (pts.length === 2) {
    path.add(new THREE.LineCurve3(pts[0], pts[1]));
    return path;
  }

  let cur = pts[0];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const corner = pts[i];
    const next = pts[i + 1];
    const d1 = corner.distanceTo(prev);
    const d2 = next.distanceTo(corner);
    const r = Math.min(radius, d1 * 0.42, d2 * 0.42);
    if (r < 0.01) {
      path.add(new THREE.LineCurve3(cur, corner));
      cur = corner;
      continue;
    }
    const dir1 = corner.clone().sub(prev).normalize();
    const dir2 = next.clone().sub(corner).normalize();
    const enter = corner.clone().sub(dir1.multiplyScalar(r));
    const exit = corner.clone().add(dir2.multiplyScalar(r));
    if (cur.distanceTo(enter) > 0.005) {
      path.add(new THREE.LineCurve3(cur, enter));
    }
    path.add(new THREE.QuadraticBezierCurve3(enter, corner, exit));
    cur = exit;
  }
  const last = pts[pts.length - 1];
  if (cur.distanceTo(last) > 0.005) {
    path.add(new THREE.LineCurve3(cur, last));
  }
  return path;
}

function makePeStripeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2fb857';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#facc15';
  for (let i = -64; i < 128; i += 24) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 11, 0);
    ctx.lineTo(i + 43, 64);
    ctx.lineTo(i + 32, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 1);
  return tex;
}

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer);
  } catch {
    return false;
  }
}

interface DynamicRefs {
  motorShafts: { id: string; group: THREE.Object3D; ringMat: THREE.MeshStandardMaterial }[];
  mcbHandles: { id: string; pivot: THREE.Object3D }[];
  contactorIndicators: {
    id: string;
    mat: THREE.MeshStandardMaterial;
    coilMat: THREE.MeshStandardMaterial;
    plunger: THREE.Object3D;
    energy: number;
    tripPulse: number;
  }[];
  timerHands: { id: string; pivot: THREE.Object3D; delayS: number }[];
  overloadIndicators: { id: string; mat: THREE.MeshStandardMaterial }[];
  lampMats: { id: string; mat: THREE.MeshStandardMaterial; light: THREE.PointLight; color: number }[];
  buttonCaps: { id: string; cap: THREE.Object3D; baseZ: number; variant: string }[];
  tankWater: THREE.Mesh | null;
  tankSurface: THREE.Mesh | null;
  tankFloatHigh: THREE.MeshStandardMaterial | null;
  tankFloatLow: THREE.MeshStandardMaterial | null;
  pumpImpeller: THREE.Object3D | null;
  trafficLenses: { key: 'hl1' | 'hl2' | 'hl3'; mat: THREE.MeshStandardMaterial; light: THREE.PointLight }[];
  convRollers: THREE.Object3D[];
  convBoxes: { mesh: THREE.Mesh; offset: number; bin: 'a' | 'b' }[];
  convDiverter: THREE.Object3D | null;
  liftCar: THREE.Object3D | null;
  craneTrolley: THREE.Object3D | null;
  animTime: number;
  selectionRing: THREE.Object3D | null;
  compRoots: Map<string, THREE.Object3D>;
  extraGlows: { id: string; mat: THREE.MeshStandardMaterial; baseColor: number; variant: string; kind: 'led' | 'rgb' | 'bulb' | 'buzzer' | 'digital' }[];
  extraRotors: { id: string; group: THREE.Object3D }[];
}

interface TermAnchor {
  pos: THREE.Vector3;
  isTop: boolean;
}

function layoutPositions(components: WBComp[]): {
  railPos: Map<string, THREE.Vector3>;
  opPos: Map<string, THREE.Vector3>;
  motorPos: Map<string, THREE.Vector3>;
  benchPos: Map<string, THREE.Vector3>;
} {
  const railComps = components.filter((c) => ['supply', 'mcb', 'fuse', 'contactor'].includes(c.kit));
  const opComps = components.filter((c) => ['pushbutton', 'lamp'].includes(c.kit));
  const motorComps = components.filter((c) => c.kit === 'motor');

  const railOrder: Record<string, number> = { supply: 0, mcb: 1, fuse: 2, contactor: 3 };
  railComps.sort((a, b) => (railOrder[a.kit] ?? 9) - (railOrder[b.kit] ?? 9));

  const railPos = new Map<string, THREE.Vector3>();
  const spacing = railComps.length > 5 ? 1.15 : 1.48;
  const startX = -((railComps.length - 1) * spacing) / 2;
  railComps.forEach((c, i) => {
    railPos.set(c.id, new THREE.Vector3(startX + i * spacing, 1.35, 0.34));
  });

  // Mount each thermal overload directly under its matching contactor (realistic modular assembly)
  const contactors = railComps.filter((c) => c.kit === 'contactor');
  const overloads = components.filter((c) => c.kit === 'overload');
  overloads.forEach((ov, i) => {
    const host = contactors[i];
    if (host) {
      const cp = railPos.get(host.id)!;
      railPos.set(ov.id, new THREE.Vector3(cp.x, cp.y - 1.24, cp.z));
    } else {
      railPos.set(ov.id, new THREE.Vector3(1.8 + i * 1.1, 0.1, 0.34));
    }
  });

  const opPos = new Map<string, THREE.Vector3>();
  const opSpacing = opComps.length > 5 ? 0.92 : 1.12;
  const opStart = -((opComps.length - 1) * opSpacing) / 2 - 0.6;
  opComps.forEach((c, i) => {
    opPos.set(c.id, new THREE.Vector3(opStart + i * opSpacing, -1.02, 0.24));
  });

  const motorPos = new Map<string, THREE.Vector3>();
  motorComps.forEach((m, i) => {
    motorPos.set(m.id, new THREE.Vector3(2.15 + i * 1.7, -1.68, 1.55));
  });

  const dcMachines = components.filter((c) => c.kit === 'dc_machine');
  dcMachines.forEach((m, i) => {
    motorPos.set(m.id, new THREE.Vector3(2.15 + (motorComps.length + i) * 1.7, -1.68, 1.55));
  });

  const benchPos = new Map<string, THREE.Vector3>();
  const benchComps = components.filter((c) => ALL_EXTRA_KITS.includes(c.kit) && c.kit !== 'dc_machine');
  const cols = Math.min(6, Math.max(1, benchComps.length));
  const dx = cols > 4 ? 1.18 : 1.38;
  benchComps.forEach((c, i) => {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const x = (col - (Math.min(6, benchComps.length) - 1) / 2) * dx;
    const y = railComps.length > 0 ? 0.15 - row * 1.15 : 1.15 - row * 1.18;
    benchPos.set(c.id, new THREE.Vector3(x, y, 0.34));
  });

  return { railPos, opPos, motorPos, benchPos };
}

function disposeObject(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const m of mats) {
      const sm = m as THREE.MeshStandardMaterial;
      if (sm.map) sm.map.dispose();
      sm.dispose();
    }
  });
}

export function Panel3D({
  project,
  runtime,
  solved,
  selected,
  tankLevel,
  arCameraActive = false,
  onSelectComp,
  onToggleMcb,
  onPressButton,
  onToggleSwitch,
  onResetOverload,
  onResetContactor,
}: Panel3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [preset, setPreset] = useState<CamPreset>('iso');
  const [contextLost, setContextLost] = useState(false);

  const stateRef = useRef({ runtime, solved, selected, tankLevel, project });
  stateRef.current = { runtime, solved, selected, tankLevel, project };

  const callbacksRef = useRef({ onSelectComp, onToggleMcb, onPressButton, onToggleSwitch, onResetOverload, onResetContactor });
  callbacksRef.current = { onSelectComp, onToggleMcb, onPressButton, onToggleSwitch, onResetOverload, onResetContactor };

  const targetCamRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const wireGroupRef = useRef<THREE.Group | null>(null);
  const wireMatMapRef = useRef<Map<string, { mat: THREE.MeshStandardMaterial; baseHex: number; isPe: boolean }>>(new Map());
  const termMapRef = useRef<Map<string, TermAnchor>>(new Map());
  const dynamicRef = useRef<DynamicRefs>({
    motorShafts: [],
    mcbHandles: [],
    contactorIndicators: [],
    timerHands: [],
    overloadIndicators: [],
    lampMats: [],
    buttonCaps: [],
    tankWater: null,
    tankSurface: null,
    tankFloatHigh: null,
    tankFloatLow: null,
    pumpImpeller: null,
    trafficLenses: [],
    convRollers: [],
    convBoxes: [],
    convDiverter: null,
    liftCar: null,
    craneTrolley: null,
    animTime: 0,
    selectionRing: null,
    compRoots: new Map(),
    extraGlows: [],
    extraRotors: [],
  });
  const peTexRef = useRef<THREE.CanvasTexture | null>(null);

  const goPreset = (p: CamPreset) => {
    setPreset(p);
    const cfg = PRESETS[p];
    targetCamRef.current = {
      pos: new THREE.Vector3(...cfg.pos),
      target: new THREE.Vector3(...cfg.target),
    };
  };

  // Structural scene setup — rebuilt only when project component list/wires/machine changes
  const structureKey = `${project.machine ?? 'std'}|${project.components.map((c) => `${c.id}:${c.kit}:${c.variant}:${c.label}`).join(',')}|${project.wires.map((w) => `${w.id}:${w.from.comp}:${w.from.term}:${w.to.comp}:${w.to.term}:${w.color}`).join(',')}`;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const width = Math.max(host.clientWidth, 320);
    const height = Math.max(host.clientHeight, 260);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    const isSoftwareGl = detectSoftwareGl(renderer.getContext());
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = arCameraActive ? null : new THREE.Color('#0b0f14');
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.62;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    camera.position.set(...PRESETS.iso.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.target.set(...PRESETS.iso.target);
    controls.minDistance = 2.8;
    controls.maxDistance = 18;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.update();

    const cancelPreset = () => { targetCamRef.current = null; };
    controls.addEventListener('start', cancelPreset);

    // Studio lighting: soft sky fill, warm key with soft shadows, cool rim and a low front fill.
    const hemi = new THREE.HemisphereLight(0xe4efff, 0x1a222c, 0.85);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff4e6, 1.95);
    key.position.set(5.5, 8.5, 10.5);
    if (!isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.02;
      key.shadow.camera.near = 2;
      key.shadow.camera.far = 28;
      key.shadow.camera.left = -7;
      key.shadow.camera.right = 7;
      key.shadow.camera.top = 5;
      key.shadow.camera.bottom = -5;
    }
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x9cc8ff, 0.95);
    rim.position.set(-7, 4.5, -6);
    scene.add(rim);
    const fill = new THREE.DirectionalLight(0xc9dcf5, 0.42);
    fill.position.set(-4, -3, 9);
    scene.add(fill);

    // Reusable procedural textures
    const trunkTex = makeTrunkingTexture();
    const peTex = makePeStripeTexture();
    peTexRef.current = peTex;

    // Industrial control panel backplate & base deck
    const panelGroup = new THREE.Group();
    scene.add(panelGroup);

    const backplateMat = new THREE.MeshStandardMaterial({ color: 0x6e7a87, metalness: 0.3, roughness: 0.58 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x232a33, metalness: 0.58, roughness: 0.44 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xb8c3ce, metalness: 0.85, roughness: 0.28 });
    const trunkMat = new THREE.MeshStandardMaterial({ map: trunkTex, roughness: 0.78, metalness: 0.05 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x181e26, metalness: 0.22, roughness: 0.68 });

    // Mounting enclosure backplate
    const backplate = new THREE.Mesh(new THREE.BoxGeometry(8.6, 4.9, 0.14), backplateMat);
    backplate.position.set(0, 0.15, -0.07);
    backplate.receiveShadow = true;
    panelGroup.add(backplate);

    // Enclosure outer bezel frame
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(9.0, 5.25, 0.22), frameMat);
    bezel.position.set(0, 0.15, -0.22);
    panelGroup.add(bezel);

    // Corner mounting bolts
    const boltGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.06, 6);
    const boltMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.9, roughness: 0.25 });
    [[-4.05, 2.35], [4.05, 2.35], [-4.05, -2.05], [4.05, -2.05]].forEach(([bx, by]) => {
      const bolt = new THREE.Mesh(boltGeo, boltMat);
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(bx, by, 0.02);
      panelGroup.add(bolt);
    });

    // Workbench steel deck floor
    const deck = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.18, 4.2), deckMat);
    deck.position.set(0, -2.42, 1.5);
    deck.receiveShadow = true;
    panelGroup.add(deck);

    // Top & bottom slotted PVC cable trunking ducts
    const topTrunk = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.34, 0.34), trunkMat);
    topTrunk.position.set(0, 2.15, 0.17);
    topTrunk.castShadow = true;
    panelGroup.add(topTrunk);

    const midTrunk = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.28, 0.28), trunkMat);
    midTrunk.position.set(0, -0.34, 0.14);
    panelGroup.add(midTrunk);

    const botTrunk = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.3, 0.3), trunkMat);
    botTrunk.position.set(0, -1.78, 0.15);
    panelGroup.add(botTrunk);

    // 35 mm slotted DIN rail (top-hat profile)
    const dinBar = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.32, 0.05), railMat);
    dinBar.position.set(0, 1.35, 0.03);
    panelGroup.add(dinBar);
    const dinLipTop = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.05, 0.14), railMat);
    dinLipTop.position.set(0, 1.5, 0.07);
    panelGroup.add(dinLipTop);
    const dinLipBot = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.05, 0.14), railMat);
    dinLipBot.position.set(0, 1.2, 0.07);
    panelGroup.add(dinLipBot);
    // Slotted rail holes so the DIN rail reads as a real 35 mm top-hat rail.
    const slotMat = new THREE.MeshStandardMaterial({ color: 0x3a4552, roughness: 0.7, metalness: 0.3 });
    for (let i = 0; i < 13; i++) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.012), slotMat);
      slot.position.set(-3.3 + i * 0.55, 1.35, 0.057);
      panelGroup.add(slot);
    }
    // Galvanised DIN rail end clamps.
    const clampMat = new THREE.MeshStandardMaterial({ color: 0x8d99a6, metalness: 0.8, roughness: 0.32 });
    [-3.82, 3.82].forEach((cx) => {
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.62, 0.24), clampMat);
      clamp.position.set(cx, 1.35, 0.12);
      clamp.castShadow = true;
      panelGroup.add(clamp);
    });

    // Lower operator escutcheon strip for pushbuttons / lamps
    const opStrip = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.96, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x26303c, metalness: 0.35, roughness: 0.55 }),
    );
    opStrip.position.set(-0.6, -1.04, 0.08);
    panelGroup.add(opStrip);

    // Ground/PE copper busbar along lower right inside panel
    const peBar = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.12, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.9, roughness: 0.25 }),
    );
    peBar.position.set(2.5, -1.04, 0.08);
    panelGroup.add(peBar);

    const dyn: DynamicRefs = {
      motorShafts: [],
      mcbHandles: [],
      contactorIndicators: [],
      timerHands: [],
      overloadIndicators: [],
      lampMats: [],
      buttonCaps: [],
      tankWater: null,
      tankSurface: null,
      tankFloatHigh: null,
      tankFloatLow: null,
      pumpImpeller: null,
      trafficLenses: [],
      convRollers: [],
      convBoxes: [],
      convDiverter: null,
      liftCar: null,
      craneTrolley: null,
      animTime: 0,
      selectionRing: null,
      compRoots: new Map(),
      extraGlows: [],
      extraRotors: [],
    };
    dynamicRef.current = dyn;

    const termMap = new Map<string, TermAnchor>();
    termMapRef.current = termMap;
    const interactiveMeshes: THREE.Object3D[] = [];
    const { railPos, opPos, motorPos, benchPos } = layoutPositions(project.components);

    // Shared green PCB under all bench electronics parts (breadboard / board look).
    const benchComps = project.components.filter((c) => benchPos.has(c.id));
    if (benchComps.length > 0) {
      const xs = benchComps.map((c) => benchPos.get(c.id)!.x);
      const ys = benchComps.map((c) => benchPos.get(c.id)!.y);
      const minX = Math.min(...xs) - 0.62;
      const maxX = Math.max(...xs) + 0.62;
      const minY = Math.min(...ys) - 0.52;
      const maxY = Math.max(...ys) + 0.52;
      const bw = maxX - minX;
      const bh = maxY - minY;
      const pcbMat = new THREE.MeshStandardMaterial({ color: 0x0b6b3a, roughness: 0.42, metalness: 0.2 });
      const board = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.06), pcbMat);
      board.position.set((minX + maxX) / 2, (minY + maxY) / 2, 0.02);
      board.receiveShadow = true;
      panelGroup.add(board);
      const traceMat = new THREE.MeshStandardMaterial({ color: 0x2f9e5a, roughness: 0.35, metalness: 0.45 });
      const rows = Math.max(1, Math.round(bh / 1.15));
      for (let r = 0; r < rows * 3; r++) {
        const t = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.5, 0.028, 0.012), traceMat);
        t.position.set((minX + maxX) / 2, minY + 0.28 + r * ((bh - 0.56) / Math.max(1, rows * 3 - 1)), 0.056);
        panelGroup.add(t);
      }
      const holeMat = new THREE.MeshStandardMaterial({ color: 0xd9e2ec, metalness: 0.85, roughness: 0.25 });
      [[minX + 0.22, maxY - 0.2], [maxX - 0.22, maxY - 0.2], [minX + 0.22, minY + 0.2], [maxX - 0.22, minY + 0.2]].forEach(([hx, hy]) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 8, 18), holeMat);
        ring.position.set(hx, hy, 0.055);
        panelGroup.add(ring);
      });
    }

    const addTag = (parent: THREE.Object3D, label: string, sub: string | undefined, x: number, y: number, z: number, w = 0.72, h = 0.27, accent = '#3fb950') => {
      const tex = makeLabelTexture(label, sub, '#10161d', '#e6edf3', accent);
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.05 }),
      );
      plane.position.set(x, y, z);
      parent.add(plane);
    };

    const screwMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.92, roughness: 0.22 });
    const addScrew = (parent: THREE.Object3D, x: number, y: number, z: number) => {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.04, 12), screwMat);
      s.rotation.x = Math.PI / 2;
      s.position.set(x, y, z);
      parent.add(s);
    };

    for (const comp of project.components) {
      const root = new THREE.Group();
      root.userData.compId = comp.id;
      dyn.compRoots.set(comp.id, root);

      if (comp.kit === 'supply') {
        const p = railPos.get(comp.id)!;
        root.position.copy(p);
        const is1Ph = comp.variant === '230V-1P' || comp.variant === '120V-1P';
        const vTxt = is1Ph ? `${comp.props.dcV ?? (comp.variant === '120V-1P' ? 120 : 230)}V 1~` : '415V';
        const rows = is1Ph
          ? [
              { id: 'L1', color: 0xb4692f, tx: -0.24 },
              { id: 'N', color: 0x2563eb, tx: 0 },
              { id: 'PE', color: 0x22c55e, tx: 0.24 },
            ]
          : [
              { id: 'L1', color: 0xb4692f, tx: -0.36 },
              { id: 'L2', color: 0x2d333b, tx: -0.18 },
              { id: 'L3', color: 0x8b949e, tx: 0 },
              { id: 'N', color: 0x2563eb, tx: 0.18 },
              { id: 'PE', color: 0x22c55e, tx: 0.36 },
            ];
        rows.forEach(({ id: t, color, tx }) => {
          const block = new THREE.Mesh(
            new THREE.BoxGeometry(is1Ph ? 0.2 : 0.16, 0.86, 0.46),
            new THREE.MeshStandardMaterial({ color, roughness: 0.52, metalness: 0.08 }),
          );
          block.position.set(tx, 0, -0.02);
          block.castShadow = true;
          block.userData.compId = comp.id;
          root.add(block);
          interactiveMeshes.push(block);
          addScrew(root, tx, 0.31, 0.22);
          addScrew(root, tx, -0.31, 0.22);
          termMap.set(`${comp.id}:${t}`, { pos: new THREE.Vector3(p.x + tx, p.y + (t === 'N' || t === 'PE' ? -0.38 : 0.38), p.z + 0.24), isTop: t !== 'N' && t !== 'PE' });
        });
        addTag(root, vTxt, is1Ph ? 'L · N · PE' : 'L1 L2 L3 N PE', 0, 0.02, 0.24, 0.86, 0.3, '#60a5fa');
      } else if (comp.kit === 'mcb') {
        const p = railPos.get(comp.id)!;
        root.position.copy(p);
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(0.92, 1.02, 0.58),
          new THREE.MeshStandardMaterial({ color: 0xe6eaf0, roughness: 0.42, metalness: 0.05 }),
        );
        body.castShadow = true;
        body.userData.compId = comp.id;
        root.add(body);
        interactiveMeshes.push(body);
        // Dark toggle recess
        const recess = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.26, 0.08),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 }),
        );
        recess.position.set(0, -0.02, 0.28);
        root.add(recess);
        const pivot = new THREE.Group();
        pivot.position.set(0, -0.02, 0.32);
        const handle = new THREE.Mesh(
          new THREE.BoxGeometry(0.64, 0.12, 0.24),
          new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.35 }),
        );
        handle.position.set(0, 0.08, 0.08);
        handle.userData.compId = comp.id;
        handle.userData.action = 'mcb';
        pivot.add(handle);
        interactiveMeshes.push(handle);
        root.add(pivot);
        dyn.mcbHandles.push({ id: comp.id, pivot });
        // DIN clip at the back and a printed rating band across the front.
        const clip = new THREE.Mesh(
          new THREE.BoxGeometry(0.34, 0.12, 0.07),
          new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.3 }),
        );
        clip.position.set(0, -0.5, -0.22);
        root.add(clip);
        const brandBand = new THREE.Mesh(
          new THREE.BoxGeometry(0.8, 0.13, 0.02),
          new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5 }),
        );
        brandBand.position.set(0, 0.37, 0.292);
        root.add(brandBand);
        [-0.28, 0, 0.28].forEach((tx, idx) => {
          addScrew(root, tx, 0.39, 0.29);
          addScrew(root, tx, -0.39, 0.29);
          termMap.set(`${comp.id}:${1 + idx * 2}`, { pos: new THREE.Vector3(p.x + tx, p.y + 0.45, p.z + 0.28), isTop: true });
          termMap.set(`${comp.id}:${2 + idx * 2}`, { pos: new THREE.Vector3(p.x + tx, p.y - 0.45, p.z + 0.28), isTop: false });
        });
        addTag(root, comp.label, `C${comp.props.ratedA ?? 16} 3P`, 0, 0.23, 0.3, 0.68, 0.22, '#3fb950');
      } else if (comp.kit === 'fuse') {
        const p = railPos.get(comp.id)!;
        root.position.copy(p);
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(0.46, 0.92, 0.5),
          new THREE.MeshStandardMaterial({ color: 0x2f3742, roughness: 0.48, metalness: 0.12 }),
        );
        body.castShadow = true;
        body.userData.compId = comp.id;
        root.add(body);
        interactiveMeshes.push(body);
        const holder = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.46, 0.12),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 }),
        );
        holder.position.set(0, 0, 0.27);
        root.add(holder);
        addScrew(root, 0, 0.35, 0.26);
        addScrew(root, 0, -0.35, 0.26);
        termMap.set(`${comp.id}:1`, { pos: new THREE.Vector3(p.x, p.y + 0.42, p.z + 0.25), isTop: true });
        termMap.set(`${comp.id}:2`, { pos: new THREE.Vector3(p.x, p.y - 0.42, p.z + 0.25), isTop: false });
        addTag(root, comp.label, `${comp.props.ratedA ?? 2} A`, 0, 0, 0.34, 0.4, 0.2, '#f0b429');
      } else if (comp.kit === 'contactor') {
        const p = railPos.get(comp.id)!;
        root.position.copy(p);
        const isTimer = comp.props.role === 'timer';
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(isTimer ? 0.88 : 1.04, 1.08, 0.72),
          new THREE.MeshStandardMaterial({ color: isTimer ? 0x3b2f16 : 0x252d38, roughness: 0.42, metalness: 0.18 }),
        );
        body.castShadow = true;
        body.userData.compId = comp.id;
        body.userData.action = 'contactor';
        root.add(body);
        interactiveMeshes.push(body);
        if (isTimer) {
          const dial = new THREE.Mesh(
            new THREE.CylinderGeometry(0.24, 0.24, 0.08, 20),
            new THREE.MeshStandardMaterial({ color: 0x0f141b, roughness: 0.35, metalness: 0.3 }),
          );
          dial.rotation.x = Math.PI / 2;
          dial.position.set(0, 0.04, 0.38);
          const rim = new THREE.Mesh(
            new THREE.TorusGeometry(0.24, 0.025, 10, 24),
            new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0x78350f, emissiveIntensity: 0.35 }),
          );
          rim.position.set(0, 0.04, 0.39);
          const ptrPivot = new THREE.Group();
          ptrPivot.position.set(0, 0.04, 0.42);
          const ptr = new THREE.Mesh(
            new THREE.BoxGeometry(0.035, 0.18, 0.05),
            new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xf59e0b, emissiveIntensity: 0.4 }),
          );
          ptr.position.set(0, 0.08, 0);
          ptrPivot.add(ptr);
          ptrPivot.rotation.z = 0.75;
          root.add(dial, rim, ptrPivot);
          dyn.timerHands.push({ id: comp.id, pivot: ptrPivot, delayS: comp.props.delayS ?? 5 });
        }
        // White top/bottom terminal shields
        const topSh = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.2, 0.68), new THREE.MeshStandardMaterial({ color: 0xd9e1ea, roughness: 0.42 }));
        topSh.position.set(0, 0.44, 0.02);
        root.add(topSh);
        const botSh = topSh.clone();
        botSh.position.y = -0.44;
        root.add(botSh);
        // Magnetic coil glow band around the contactor waist (energize / de-energize visual)
        const coilMat = new THREE.MeshStandardMaterial({
          color: 0x334155,
          emissive: 0x000000,
          emissiveIntensity: 0,
          roughness: 0.25,
          metalness: 0.15,
        });
        const coilBand = new THREE.Mesh(new THREE.BoxGeometry(1.07, 0.14, 0.74), coilMat);
        coilBand.position.set(0, -0.02, 0.01);
        root.add(coilBand);
        // Side A1-A2 energized indicator bars
        const ledLeft = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.08), coilMat);
        ledLeft.position.set(-0.49, 0, 0.34);
        root.add(ledLeft);
        const ledRight = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.08), coilMat);
        ledRight.position.set(0.49, 0, 0.34);
        root.add(ledRight);
        // Recessed armature plunger track bezel
        const trackBezel = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.24, 0.06),
          new THREE.MeshStandardMaterial({ color: 0x0f151d, roughness: 0.6 }),
        );
        trackBezel.position.set(0, -0.11, 0.35);
        root.add(trackBezel);
        // Moving armature plunger window
        const indMat = new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.3 });
        const plunger = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.17, 0.16), indMat);
        plunger.position.set(0, -0.11, 0.38);
        root.add(plunger);
        dyn.contactorIndicators.push({ id: comp.id, mat: indMat, coilMat, plunger, energy: 0, tripPulse: 0 });
        [-0.3, 0, 0.3].forEach((tx, idx) => {
          addScrew(root, tx, 0.44, 0.37);
          addScrew(root, tx, -0.44, 0.37);
          termMap.set(`${comp.id}:${1 + idx * 2}`, { pos: new THREE.Vector3(p.x + tx, p.y + 0.52, p.z + 0.34), isTop: true });
          termMap.set(`${comp.id}:${2 + idx * 2}`, { pos: new THREE.Vector3(p.x + tx, p.y - 0.52, p.z + 0.34), isTop: false });
        });
        // Aux & Coil terminals (IEC 60947: A1/A2 left, 13/14 + 33/34 NO right, 21/22 + 41/42 NC outer)
        termMap.set(`${comp.id}:A1`, { pos: new THREE.Vector3(p.x - 0.44, p.y + 0.32, p.z + 0.34), isTop: true });
        termMap.set(`${comp.id}:A2`, { pos: new THREE.Vector3(p.x - 0.44, p.y - 0.32, p.z + 0.34), isTop: false });
        termMap.set(`${comp.id}:21`, { pos: new THREE.Vector3(p.x - 0.48, p.y + 0.16, p.z + 0.34), isTop: true });
        termMap.set(`${comp.id}:22`, { pos: new THREE.Vector3(p.x - 0.48, p.y - 0.16, p.z + 0.34), isTop: false });
        termMap.set(`${comp.id}:41`, { pos: new THREE.Vector3(p.x - 0.51, p.y + 0.06, p.z + 0.34), isTop: true });
        termMap.set(`${comp.id}:42`, { pos: new THREE.Vector3(p.x - 0.51, p.y - 0.06, p.z + 0.34), isTop: false });
        termMap.set(`${comp.id}:13`, { pos: new THREE.Vector3(p.x + 0.44, p.y + 0.30, p.z + 0.34), isTop: true });
        termMap.set(`${comp.id}:14`, { pos: new THREE.Vector3(p.x + 0.44, p.y - 0.30, p.z + 0.34), isTop: false });
        termMap.set(`${comp.id}:33`, { pos: new THREE.Vector3(p.x + 0.48, p.y + 0.14, p.z + 0.34), isTop: true });
        termMap.set(`${comp.id}:34`, { pos: new THREE.Vector3(p.x + 0.48, p.y - 0.14, p.z + 0.34), isTop: false });
        addTag(
          root,
          comp.label,
          isTimer ? `${comp.props.delayS ?? 5}s TON` : `${comp.props.ratedA ?? 12}A AC-3`,
          0,
          0.15,
          0.37,
          0.78,
          0.26,
          isTimer ? '#fbbf24' : '#3fb950',
        );
      } else if (comp.kit === 'overload') {
        const p = railPos.get(comp.id)!;
        root.position.copy(p);
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(0.98, 0.68, 0.62),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.05 }),
        );
        body.castShadow = true;
        body.userData.compId = comp.id;
        body.userData.action = 'overload';
        root.add(body);
        interactiveMeshes.push(body);
        // Dial + blue reset button
        const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 20), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 }));
        dial.rotation.x = Math.PI / 2;
        dial.position.set(-0.2, 0.04, 0.32);
        root.add(dial);
        const rMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x000000, roughness: 0.3 });
        const resetBtn = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.14), rMat);
        resetBtn.position.set(0.24, 0.04, 0.34);
        resetBtn.userData.compId = comp.id;
        resetBtn.userData.action = 'overload';
        root.add(resetBtn);
        interactiveMeshes.push(resetBtn);
        dyn.overloadIndicators.push({ id: comp.id, mat: rMat });
        [-0.28, 0, 0.28].forEach((tx, idx) => {
          addScrew(root, tx, -0.24, 0.32);
          termMap.set(`${comp.id}:${1 + idx * 2}`, { pos: new THREE.Vector3(p.x + tx, p.y + 0.36, p.z + 0.3), isTop: true });
          termMap.set(`${comp.id}:${2 + idx * 2}`, { pos: new THREE.Vector3(p.x + tx, p.y - 0.36, p.z + 0.3), isTop: false });
        });
        termMap.set(`${comp.id}:95`, { pos: new THREE.Vector3(p.x - 0.42, p.y + 0.1, p.z + 0.32), isTop: true });
        termMap.set(`${comp.id}:96`, { pos: new THREE.Vector3(p.x - 0.42, p.y - 0.1, p.z + 0.32), isTop: false });
        addTag(root, comp.label, `${(comp.props.overloadSet ?? 6.8).toFixed(1)} A`, 0, -0.19, 0.32, 0.72, 0.2, '#f0b429');
      } else if (comp.kit === 'pushbutton') {
        const p = opPos.get(comp.id)!;
        root.position.copy(p);
        const bezelMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.32, 0.12, 24),
          new THREE.MeshStandardMaterial({ color: 0xbac6d4, metalness: 0.85, roughness: 0.24 }),
        );
        bezelMesh.rotation.x = Math.PI / 2;
        root.add(bezelMesh);
        // Chrome collar ring and legend plate behind the operator, like a real panel button.
        const collar = new THREE.Mesh(
          new THREE.TorusGeometry(0.3, 0.035, 10, 28),
          new THREE.MeshStandardMaterial({ color: 0xdbe3ec, metalness: 0.92, roughness: 0.2 }),
        );
        collar.position.z = 0.07;
        root.add(collar);
        if (comp.variant === 'estop') {
          const halo = new THREE.Mesh(
            new THREE.CylinderGeometry(0.3, 0.3, 0.04, 28),
            new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42 }),
          );
          halo.rotation.x = Math.PI / 2;
          halo.position.z = 0.06;
          root.add(halo);
        }
        const col = COMP_COLORS[comp.variant] ?? 0x22c55e;
        const capGeo = comp.variant === 'selector'
          ? new THREE.BoxGeometry(0.11, 0.38, 0.18)
          : new THREE.CylinderGeometry(comp.variant === 'estop' ? 0.26 : 0.21, 0.21, 0.16, 24);
        const cap = new THREE.Mesh(capGeo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.32, metalness: 0.08 }));
        if (comp.variant !== 'selector') cap.rotation.x = Math.PI / 2;
        cap.position.z = 0.14;
        cap.userData.compId = comp.id;
        cap.userData.action = comp.variant === 'start' || comp.variant === 'stop' ? 'push' : 'toggle';
        root.add(cap);
        interactiveMeshes.push(cap);
        dyn.buttonCaps.push({ id: comp.id, cap, baseZ: 0.14, variant: comp.variant });
        addTag(root, comp.label, comp.tag ?? comp.variant, 0, -0.36, 0.12, 0.76, 0.23, comp.variant === 'float-no' || comp.variant === 'float-nc' ? '#38bdf8' : '#f0b429');
        const terms = comp.variant === 'start' ? ['3', '4'] : comp.variant === 'float-no' || comp.variant === 'selector' ? ['13', '14'] : comp.variant === 'float-nc' ? ['11', '12'] : ['1', '2'];
        termMap.set(`${comp.id}:${terms[0]}`, { pos: new THREE.Vector3(p.x - 0.12, p.y + 0.26, p.z - 0.02), isTop: true });
        termMap.set(`${comp.id}:${terms[1]}`, { pos: new THREE.Vector3(p.x + 0.12, p.y - 0.26, p.z - 0.02), isTop: false });
      } else if (comp.kit === 'lamp') {
        const p = opPos.get(comp.id)!;
        root.position.copy(p);
        const bezelMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.25, 0.29, 0.1, 24),
          new THREE.MeshStandardMaterial({ color: 0xbac6d4, metalness: 0.88, roughness: 0.22 }),
        );
        bezelMesh.rotation.x = Math.PI / 2;
        root.add(bezelMesh);
        const color = LAMP_HEX[comp.variant] ?? 0x22c55e;
        // Chrome retaining ring and reflector cup behind the lens.
        const lampRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.27, 0.04, 10, 28),
          new THREE.MeshStandardMaterial({ color: 0xdbe3ec, metalness: 0.94, roughness: 0.18 }),
        );
        lampRing.position.z = 0.07;
        root.add(lampRing);
        const cup = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.16, 0.12, 24, 1, true),
          new THREE.MeshStandardMaterial({ color: 0xcfd8e3, metalness: 0.85, roughness: 0.22, side: THREE.DoubleSide }),
        );
        cup.rotation.x = Math.PI / 2;
        cup.position.z = 0.09;
        root.add(cup);
        const lensMat = new THREE.MeshPhysicalMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.06,
          roughness: 0.12,
          metalness: 0.02,
          clearcoat: 1,
          transparent: true,
          opacity: 0.94,
        });
        const lens = new THREE.Mesh(new THREE.SphereGeometry(0.19, 22, 16), lensMat);
        lens.scale.z = 0.68;
        lens.position.z = 0.1;
        lens.userData.compId = comp.id;
        root.add(lens);
        interactiveMeshes.push(lens);
        const light = new THREE.PointLight(color, 0, 2.2);
        light.position.set(0, 0, 0.55);
        root.add(light);
        dyn.lampMats.push({ id: comp.id, mat: lensMat, light, color });
        addTag(root, comp.label, comp.tag ?? 'Lamp', 0, -0.36, 0.12, 0.72, 0.23, '#3fb950');
        termMap.set(`${comp.id}:X1`, { pos: new THREE.Vector3(p.x - 0.1, p.y + 0.26, p.z - 0.02), isTop: true });
        termMap.set(`${comp.id}:X2`, { pos: new THREE.Vector3(p.x + 0.1, p.y - 0.26, p.z - 0.02), isTop: false });
      } else if (comp.kit === 'motor') {
        const p = motorPos.get(comp.id)!;
        root.position.copy(p);
        const motorBodyMat = new THREE.MeshStandardMaterial({ color: 0x36526d, metalness: 0.72, roughness: 0.34 });
        const stator = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.28, 28), motorBodyMat);
        stator.rotation.z = Math.PI / 2;
        stator.castShadow = true;
        stator.userData.compId = comp.id;
        root.add(stator);
        interactiveMeshes.push(stator);
        // 16 radial cooling fins
        for (let i = 0; i < 16; i++) {
          const fin = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.032, 0.14), motorBodyMat);
          const ang = (i / 16) * Math.PI * 2;
          fin.position.set(0, Math.cos(ang) * 0.65, Math.sin(ang) * 0.65);
          fin.rotation.x = ang;
          root.add(fin);
        }
        // Endbells & feet
        const bellMat = new THREE.MeshStandardMaterial({ color: 0x2a4056, metalness: 0.75, roughness: 0.32 });
        [-0.68, 0.68].forEach((bx) => {
          const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.62, 0.14, 24), bellMat);
          bell.rotation.z = Math.PI / 2;
          bell.position.x = bx;
          root.add(bell);
        });
        const foot = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.14, 0.92), bellMat);
        foot.position.y = -0.62;
        foot.castShadow = true;
        root.add(foot);
        // Terminal junction box on top
        const tbox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.42), new THREE.MeshStandardMaterial({ color: 0x2a4056, metalness: 0.65, roughness: 0.38 }));
        tbox.position.set(-0.08, 0.72, 0);
        root.add(tbox);
        // Rotating shaft with prominent high-contrast machined collar & pointer fin
        const runRingMat = new THREE.MeshStandardMaterial({
          color: 0x334155,
          emissive: 0x22c55e,
          emissiveIntensity: 0,
          roughness: 0.3,
          metalness: 0.5,
        });
        const runRing = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.032, 12, 32), runRingMat);
        runRing.rotation.y = Math.PI / 2;
        runRing.position.set(0.75, 0, 0);
        root.add(runRing);

        const shaftGroup = new THREE.Group();
        shaftGroup.position.set(0.76, 0, 0);
        const steelMat = new THREE.MeshStandardMaterial({ color: 0xdbe5ef, metalness: 0.92, roughness: 0.18 });
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.62, 20), steelMat);
        shaft.rotation.z = Math.PI / 2;
        shaft.position.x = 0.28;
        shaftGroup.add(shaft);

        // Keyway bar along shaft barrel
        const keyway = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.045, 0.05),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.45, roughness: 0.3 }),
        );
        keyway.position.set(0.24, 0.1, 0);
        shaftGroup.add(keyway);

        // Flanged machined collar mounted on shaft end ("kidude kwenye shaft")
        const collar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.2, 0.14, 24),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.28 }),
        );
        collar.rotation.z = Math.PI / 2;
        collar.position.x = 0.52;
        shaftGroup.add(collar);

        // Prominent safety-orange radial pointer blade extending past collar
        const orangeMat = new THREE.MeshStandardMaterial({
          color: 0xf97316,
          emissive: 0xea580c,
          emissiveIntensity: 0.25,
          roughness: 0.28,
          metalness: 0.18,
        });
        const pointerBlade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.46, 0.085), orangeMat);
        pointerBlade.position.set(0.55, 0.2, 0);
        shaftGroup.add(pointerBlade);

        // Opposite bright cyan counterweight vane so rotation reads as a crisp sweep
        const cyanMat = new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.22,
          roughness: 0.28,
          metalness: 0.25,
        });
        const counterBlade = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.26, 0.075), cyanMat);
        counterBlade.position.set(0.55, -0.14, 0);
        shaftGroup.add(counterBlade);

        // Tip disc cap so end-on views also show a bright orbiting marker dot
        const tipDot = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), orangeMat);
        tipDot.position.set(0.58, 0.41, 0);
        shaftGroup.add(tipDot);

        root.add(shaftGroup);
        dyn.motorShafts.push({ id: comp.id, group: shaftGroup, ringMat: runRingMat });
        addTag(root, comp.label, `${comp.props.kw ?? 3} kW · 3~`, 0, 0.74, 0.24, 0.84, 0.26, '#3fb950');
        termMap.set(`${comp.id}:U`, { pos: new THREE.Vector3(p.x - 0.22, p.y + 0.86, p.z), isTop: true });
        termMap.set(`${comp.id}:V`, { pos: new THREE.Vector3(p.x - 0.08, p.y + 0.86, p.z), isTop: true });
        termMap.set(`${comp.id}:W`, { pos: new THREE.Vector3(p.x + 0.06, p.y + 0.86, p.z), isTop: true });
        termMap.set(`${comp.id}:PE`, { pos: new THREE.Vector3(p.x + 0.22, p.y + 0.7, p.z + 0.22), isTop: true });
      } else if (comp.kit === 'dc_machine') {
        const p = motorPos.get(comp.id)!;
        root.position.copy(p);
        const dcShellMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.45, roughness: 0.36 });
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 1.25, 24), dcShellMat);
        barrel.rotation.z = Math.PI / 2;
        barrel.castShadow = true;
        barrel.userData.compId = comp.id;
        interactiveMeshes.push(barrel);
        root.add(barrel);

        const tBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.7, 0.26, 0.48),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.25 }),
        );
        tBox.position.set(0, 0.68, 0);
        tBox.userData.compId = comp.id;
        root.add(tBox);
        [-0.24, -0.08, 0.08, 0.24].forEach((tx, idx) => {
          addScrew(root, tx, 0.82, 0);
          termMap.set(`${comp.id}:${['A1', 'A2', 'F1', 'F2'][idx]}`, {
            pos: new THREE.Vector3(p.x + tx, p.y + 0.84, p.z),
            isTop: true,
          });
        });
        termMap.set(`${comp.id}:PE`, { pos: new THREE.Vector3(p.x + 0.36, p.y + 0.68, p.z + 0.18), isTop: true });

        const runRingMat = new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x22c55e, emissiveIntensity: 0, roughness: 0.3 });
        const runRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.032, 10, 28), runRingMat);
        runRing.rotation.y = Math.PI / 2;
        runRing.position.x = -0.64;
        root.add(runRing);

        const shaftGroup = new THREE.Group();
        shaftGroup.position.x = -0.64;
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.56, 16), screwMat);
        shaft.rotation.z = Math.PI / 2;
        shaft.position.x = -0.22;
        shaftGroup.add(shaft);
        const comm = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 16), new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.78, roughness: 0.25 }));
        comm.rotation.z = Math.PI / 2;
        comm.position.x = -0.06;
        shaftGroup.add(comm);
        const marker = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.06), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 }));
        marker.position.set(-0.36, 0.09, 0);
        shaftGroup.add(marker);
        root.add(shaftGroup);
        dyn.motorShafts.push({ id: comp.id, group: shaftGroup, ringMat: runRingMat });
        addTag(root, comp.label, `${comp.props.kw ?? 2.2}kW DC`, 0, 0.7, 0.26, 0.84, 0.26, '#38bdf8');
      } else if (ALL_EXTRA_KITS.includes(comp.kit)) {
        const p = benchPos.get(comp.id);
        if (p) {
          root.position.copy(p);
          const w = comp.kit === 'daq_block' || comp.kit === 'dc_supply' || comp.kit === 'digital_msi' ? 0.96 : 0.78;
          const h = comp.kit === 'resistor' || comp.kit === 'diode' || comp.kit === 'gnd' ? 0.44 : 0.66;
          const isLit =
            !!solved.analog[comp.id]?.ledOn ||
            !!solved.digital[comp.id]?.active ||
            !!solved.analog[comp.id]?.active;
          const ledCol =
            comp.variant === 'led-red' ? 0xef4444
              : comp.variant === 'led-blue' ? 0x3b82f6
                : comp.variant === 'led-yellow' ? 0xeab308
                  : comp.variant === 'led-white' ? 0xf8fafc
                    : comp.variant === 'rgb-led' ? 0xf472b6
                      : comp.variant === 'bulb' ? 0xfde047
                        : 0x22c55e;

          const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd9e2ec, metalness: 0.94, roughness: 0.2 });
          const leadMat = new THREE.MeshStandardMaterial({ color: 0xc3ccd6, metalness: 0.9, roughness: 0.28 });
          const blackPlastic = new THREE.MeshStandardMaterial({ color: 0x14181f, roughness: 0.44, metalness: 0.08 });
          // Every part gets an invisible pick plate so tapping it selects it, like the big devices.
          const pick = new THREE.Mesh(
            new THREE.BoxGeometry(0.68, 0.58, 0.12),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
          );
          pick.position.z = 0.14;
          pick.userData.compId = comp.id;
          root.add(pick);
          interactiveMeshes.push(pick);
          const put = (mesh: THREE.Mesh, x = 0, y = 0, z = 0.16) => {
            mesh.position.set(x, y, z);
            mesh.castShadow = true;
            mesh.userData.compId = comp.id;
            root.add(mesh);
            interactiveMeshes.push(mesh);
            return mesh;
          };
          // Thin vertical component leg from y1 to y2.
          const legAt = (x: number, y1: number, y2: number, z = 0.1) => {
            const len = Math.abs(y2 - y1);
            const legMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, len, 8), leadMat);
            legMesh.position.set(x, (y1 + y2) / 2, z);
            root.add(legMesh);
          };

          switch (comp.kit) {
            case 'resistor': {
              // Beige axial resistor with colour bands and two wire leads.
              const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd8bf8a, roughness: 0.48, metalness: 0.02 });
              put(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.32, 18), bodyMat), 0, 0, 0.17);
              [0x7c3aed, 0x111827, 0xdc2626, 0xd4a017].forEach((c, i) => {
                const band = new THREE.Mesh(new THREE.CylinderGeometry(0.089, 0.089, 0.034, 18), new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 }));
                band.position.set(0, 0.09 - i * 0.058, 0.17);
                root.add(band);
              });
              legAt(0, 0.16, 0.3);
              legAt(0, -0.16, -0.3);
              break;
            }
            case 'capacitor': {
              // Blue electrolytic can with silver top and polarity stripe.
              const canMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.28, metalness: 0.25 });
              put(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.34, 22), canMat), 0, 0, 0.18);
              const top = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.02, 22), chromeMat);
              top.position.set(0, 0.176, 0.18);
              root.add(top);
              const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.008), new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.5 }));
              stripe.position.set(-0.075, 0, 0.295);
              root.add(stripe);
              legAt(-0.05, -0.17, -0.3);
              legAt(0.05, -0.17, -0.3);
              break;
            }
            case 'inductor': {
              const coreMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5, metalness: 0.4 });
              const copper = new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.85, roughness: 0.3 });
              put(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.34, 16), coreMat), 0, 0, 0.17);
              [-0.09, 0, 0.09].forEach((y) => {
                const coil = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.03, 10, 20), copper);
                coil.rotation.x = Math.PI / 2;
                coil.position.set(0, y, 0.17);
                root.add(coil);
              });
              legAt(0, 0.17, 0.3);
              legAt(0, -0.17, -0.3);
              break;
            }
            case 'diode': {
              const isLed = comp.variant === 'led' || comp.variant.startsWith('led-') || comp.variant === 'rgb-led';
              if (isLed) {
                const lensMat = new THREE.MeshPhysicalMaterial({
                  color: isLit ? ledCol : comp.variant === 'rgb-led' ? 0x4c1d95 : 0x14532d,
                  emissive: ledCol,
                  emissiveIntensity: solved.analog[comp.id]?.ledOn ? 1.35 : 0.02,
                  roughness: 0.1,
                  metalness: 0.02,
                  clearcoat: 1,
                  transparent: true,
                  opacity: 0.93,
                });
                const dome = put(new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), lensMat), 0, 0.07, 0.22);
                dome.scale.y = 1.12;
                const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.05, 20), lensMat);
                flange.rotation.x = Math.PI / 2;
                flange.position.set(0, -0.05, 0.22);
                root.add(flange);
                legAt(-0.045, -0.05, -0.28, 0.09);
                legAt(0.045, -0.05, -0.24, 0.09);
                dyn.extraGlows.push({
                  id: comp.id,
                  mat: lensMat,
                  baseColor: ledCol,
                  variant: comp.variant,
                  kind: comp.variant === 'rgb-led' ? 'rgb' : 'led',
                });
              } else {
                // Black axial diode with a silver cathode band.
                put(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.26, 16), blackPlastic), 0, 0, 0.17);
                const band = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.04, 16), chromeMat);
                band.position.set(0, 0.075, 0.17);
                root.add(band);
                legAt(0, 0.13, 0.3);
                legAt(0, -0.13, -0.3);
              }
              break;
            }
            case 'transistor': {
              // TO-92 black package with a flat face and three legs.
              put(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.16), blackPlastic), 0, 0.02, 0.16);
              const face = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.15, 16, 1, false, -Math.PI / 2, Math.PI), blackPlastic);
              face.rotation.x = Math.PI / 2;
              face.position.set(0, 0.02, 0.1);
              root.add(face);
              [-0.07, 0, 0.07].forEach((x) => legAt(x, -0.08, -0.28));
              break;
            }
            case 'regulator': {
              // TO-220 package: black body, silver heat tab with hole, three legs.
              put(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.12), blackPlastic), 0, -0.04, 0.16);
              const tab = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.035), chromeMat);
              tab.position.set(0, 0.1, 0.23);
              root.add(tab);
              const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 12), blackPlastic);
              hole.rotation.x = Math.PI / 2;
              hole.position.set(0, 0.18, 0.24);
              root.add(hole);
              [-0.09, 0, 0.09].forEach((x) => legAt(x, -0.15, -0.3));
              break;
            }
            case 'opamp':
            case 'logic_gate':
            case 'flipflop':
            case 'digital_msi':
            case 'daq_block':
            case 'filter_block':
            case 'cond_block':
            case 'bridge_rect': {
              // DIP integrated circuit: black body, notch, pin-1 dot, silver legs on both sides.
              const iw = comp.kit === 'daq_block' || comp.kit === 'digital_msi' ? 0.5 : 0.36;
              const ih = comp.kit === 'daq_block' ? 0.44 : 0.32;
              put(new THREE.Mesh(new THREE.BoxGeometry(iw, ih, 0.14), blackPlastic), 0, 0.02, 0.15);
              const notch = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.15, 12), new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 0.6 }));
              notch.position.set(-iw / 2 + 0.01, 0.02, 0.15);
              root.add(notch);
              const dot = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), chromeMat);
              dot.position.set(-iw / 2 + 0.075, ih / 2 - 0.075, 0.228);
              root.add(dot);
              const pinCount = 4;
              for (let i = 0; i < pinCount; i++) {
                const ly = ih / 2 - 0.06 - i * ((ih - 0.12) / (pinCount - 1));
                [-1, 1].forEach((side) => {
                  const pin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.028, 0.04), leadMat);
                  pin.position.set(side * (iw / 2 + 0.022), ly, 0.08);
                  pin.rotation.z = side * 0.5;
                  root.add(pin);
                });
              }
              const mark = new THREE.Mesh(new THREE.BoxGeometry(iw * 0.66, 0.035, 0.008), new THREE.MeshStandardMaterial({ color: 0x9aa5b1, roughness: 0.5 }));
              mark.position.set(0, 0.04, 0.224);
              root.add(mark);
              if (comp.kit === 'digital_msi' || comp.kit === 'daq_block') {
                for (let i = 0; i < 3; i++) {
                  const led = new THREE.Mesh(
                    new THREE.SphereGeometry(0.026, 8, 8),
                    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: isLit ? 1 : 0.06 }),
                  );
                  led.position.set(-iw / 2 + 0.09 + i * 0.08, -ih / 2 + 0.075, 0.228);
                  root.add(led);
                }
              }
              break;
            }
            case 'digital_display': {
              put(new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.36, 0.1), blackPlastic), 0, 0, 0.14);
              const lensMat = new THREE.MeshStandardMaterial({
                color: isLit ? 0x991b1b : 0x08120e,
                emissive: ledCol === 0x22c55e ? 0xef4444 : ledCol,
                emissiveIntensity: isLit ? 1.1 : 0.02,
                roughness: 0.2,
              });
              put(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.03), lensMat), 0, 0, 0.2);
              for (let i = 0; i < 4; i++) {
                const seg = new THREE.Mesh(
                  new THREE.BoxGeometry(0.045, 0.14, 0.012),
                  new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: isLit ? 1.5 : 0.1 }),
                );
                seg.position.set(-0.15 + i * 0.1, 0, 0.222);
                root.add(seg);
              }
              dyn.extraGlows.push({ id: comp.id, mat: lensMat, baseColor: 0xef4444, variant: comp.variant, kind: 'digital' });
              break;
            }
            case 'digital_io': {
              put(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.12), new THREE.MeshStandardMaterial({ color: 0x0f5f56, roughness: 0.42 })), 0, 0, 0.14);
              if (comp.variant === 'logic-out') {
                const lensMat = new THREE.MeshStandardMaterial({ color: isLit ? ledCol : 0x14532d, emissive: ledCol, emissiveIntensity: isLit ? 1.2 : 0.03, roughness: 0.2 });
                put(new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 12), lensMat), 0, 0.04, 0.24);
                dyn.extraGlows.push({ id: comp.id, mat: lensMat, baseColor: ledCol, variant: comp.variant, kind: 'digital' });
              } else {
                for (let i = 0; i < 4; i++) addScrew(root, -0.15 + i * 0.1, -0.06, 0.22);
              }
              break;
            }
            case 'transformer': {
              // Iron core with two copper windings.
              const iron = new THREE.MeshStandardMaterial({ color: 0x5b6672, metalness: 0.7, roughness: 0.45 });
              const copper = new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.85, roughness: 0.3 });
              [-0.24, 0.24].forEach((x) => put(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.26), iron), x, 0.02, 0.17));
              [-0.25, 0.29].forEach((y) => {
                const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.09, 0.26), iron);
                yoke.position.set(0, y, 0.17);
                root.add(yoke);
              });
              [-0.24, 0.24].forEach((x) => {
                [-0.11, 0.02, 0.15].forEach((y) => {
                  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.045, 10, 20), copper);
                  coil.rotation.x = Math.PI / 2;
                  coil.position.set(x, y, 0.17);
                  root.add(coil);
                });
                legAt(x, -0.26, -0.38);
              });
              break;
            }
            case 'dc_supply':
            case 'sig_source': {
              // Bench instrument: display, two knobs, red and black binding posts.
              const boxMat = new THREE.MeshStandardMaterial({ color: comp.kit === 'dc_supply' ? 0x2b3440 : 0x322b4a, roughness: 0.42, metalness: 0.35 });
              put(new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.66, 0.34), boxMat), 0, 0.02, 0.2);
              const scrMat = new THREE.MeshStandardMaterial({
                color: 0x0b1a24,
                emissive: comp.kit === 'dc_supply' ? 0x38bdf8 : 0xfbbf24,
                emissiveIntensity: isLit ? 0.9 : 0.4,
                roughness: 0.2,
              });
              const scr = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, 0.02), scrMat);
              scr.position.set(-0.14, 0.14, 0.375);
              root.add(scr);
              [-0.02, 0.24].forEach((kx) => {
                const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.1, 16), blackPlastic);
                knob.rotation.x = Math.PI / 2;
                knob.position.set(kx, 0.04, 0.39);
                root.add(knob);
                const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), chromeMat);
                cap.rotation.x = Math.PI / 2;
                cap.position.set(kx, 0.04, 0.45);
                root.add(cap);
              });
              ([[-0.26, 0xdc2626], [0.26, 0x111827]] as [number, number][]).forEach(([bx, c]) => {
                const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 14), new THREE.MeshStandardMaterial({ color: c, roughness: 0.35 }));
                post.rotation.x = Math.PI / 2;
                post.position.set(bx, -0.22, 0.39);
                root.add(post);
                const ring = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.015, 8, 18), chromeMat);
                ring.position.set(bx, -0.22, 0.36);
                root.add(ring);
              });
              break;
            }
            case 'gnd': {
              const brass = new THREE.MeshStandardMaterial({ color: 0xc08a3e, metalness: 0.9, roughness: 0.3 });
              put(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 16), brass), 0, 0.06, 0.16).rotation.x = Math.PI / 2;
              const lug = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.05), brass);
              lug.position.set(0.02, -0.1, 0.16);
              root.add(lug);
              put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 12), chromeMat), 0, 0.06, 0.2).rotation.x = Math.PI / 2;
              break;
            }
            case 'sensor': {
              if (comp.variant === 'shutoff-valve') {
                const closed = comp.props.valveOpen === false;
                put(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.2), new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.4 })), 0, 0, 0.16);
                const handle = put(
                  new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.08), new THREE.MeshStandardMaterial({ color: closed ? 0xef4444 : 0x22c55e, roughness: 0.3 })),
                  0, 0, 0.3,
                );
                handle.rotation.z = closed ? Math.PI / 2 : 0;
              } else {
                // Metal probe body with a coloured sensing bead at the tip.
                put(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.36, 18), new THREE.MeshStandardMaterial({ color: 0x9aa5b1, metalness: 0.8, roughness: 0.3 })), 0, 0, 0.2).rotation.x = Math.PI / 2;
                const bead = new THREE.Mesh(
                  new THREE.SphereGeometry(0.075, 14, 12),
                  new THREE.MeshStandardMaterial({ color: comp.variant.toLowerCase().includes('ldr') ? 0xf59e0b : 0x1e293b, roughness: 0.3 }),
                );
                bead.position.set(0, 0, 0.37);
                root.add(bead);
              }
              break;
            }
            case 'el_comp': {
              put(new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.54, 0.04), new THREE.MeshStandardMaterial({ color: 0x0b6b3a, roughness: 0.45 })), 0, 0, 0.12);
              [-0.2, 0.02].forEach((x) => {
                const c = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.2, 16), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.3 }));
                c.rotation.x = Math.PI / 2;
                c.position.set(x, 0.02, 0.24);
                root.add(c);
              });
              const ic = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.08), blackPlastic);
              ic.position.set(0.22, 0.08, 0.18);
              root.add(ic);
              const res = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.05), new THREE.MeshStandardMaterial({ color: 0xd8bf8a, roughness: 0.5 }));
              res.position.set(0.2, -0.14, 0.16);
              root.add(res);
              break;
            }
            case 'el_switch': {
              if (comp.variant === 'bulb') {
                const bulbMat = new THREE.MeshPhysicalMaterial({
                  color: 0xe5e7eb,
                  emissive: 0xfacc15,
                  emissiveIntensity: solved.analog[comp.id]?.ledOn ? 1.6 : 0.03,
                  roughness: 0.08,
                  clearcoat: 1,
                  transparent: true,
                  opacity: 0.88,
                });
                put(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 16), chromeMat), 0, -0.1, 0.17);
                put(new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 16), bulbMat), 0, 0.06, 0.22);
                dyn.extraGlows.push({ id: comp.id, mat: bulbMat, baseColor: 0xfde047, variant: comp.variant, kind: 'bulb' });
              } else if (comp.variant === 'buzzer') {
                const buzzMat = new THREE.MeshStandardMaterial({ color: 0x111827, emissive: 0xf59e0b, emissiveIntensity: 0, roughness: 0.35 });
                put(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.16, 20), buzzMat), 0, 0, 0.18).rotation.x = Math.PI / 2;
                const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), blackPlastic);
                hole.rotation.x = Math.PI / 2;
                hole.position.set(0, 0, 0.27);
                root.add(hole);
                dyn.extraGlows.push({ id: comp.id, mat: buzzMat, baseColor: 0xf59e0b, variant: comp.variant, kind: 'buzzer' });
              } else {
                legAt(-0.08, -0.08, -0.26);
                legAt(0.08, -0.08, -0.26);
                put(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.12), new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 })), 0, 0.02, 0.16);
              }
              break;
            }
            case 'dc_part': {
              // Small bench DC machine: blue barrel, silver shaft, spinning pointer.
              put(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.5, 20), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.5, roughness: 0.35 })), 0, 0.02, 0.2).rotation.z = Math.PI / 2;
              const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 10), chromeMat);
              shaft.rotation.z = Math.PI / 2;
              shaft.position.set(0.38, 0.02, 0.2);
              root.add(shaft);
              const rotor = new THREE.Group();
              rotor.position.set(0.54, 0.02, 0.22);
              const rBar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.24, 0.035), new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3 }));
              const rBar2 = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.24), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3 }));
              rotor.add(rBar, rBar2);
              root.add(rotor);
              dyn.extraRotors.push({ id: comp.id, group: rotor });
              break;
            }
            default: {
              put(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.14), blackPlastic), 0, 0, 0.15);
              break;
            }
          }

          if ((comp.variant === 'dc-gen' || comp.variant === 'ac-gen') && !dyn.extraRotors.some((r) => r.id === comp.id)) {
            const rotor = new THREE.Group();
            rotor.position.set(0, 0, 0.28);
            const rBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.04), new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3 }));
            const rBar2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.32, 0.04), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3 }));
            rotor.add(rBar, rBar2);
            root.add(rotor);
            dyn.extraRotors.push({ id: comp.id, group: rotor });
          }

          addTag(root, comp.label, comp.variant.slice(0, 12), 0, -h * 0.64, 0.08, w * 0.86, 0.22, '#38bdf8');
          const tDefs = extraTerminalDefs(comp);
          tDefs.forEach((t) => {
            const tx = Math.max(-0.42, Math.min(0.42, (t.x / 68) * 0.42));
            const ty = Math.max(-0.34, Math.min(0.34, -(t.y / 66) * 0.34));
            addScrew(root, tx, ty, 0.04);
            termMap.set(`${comp.id}:${t.term}`, {
              pos: new THREE.Vector3(p.x + tx, p.y + ty, p.z + 0.06),
              isTop: ty >= 0,
            });
          });
        }
      }

      panelGroup.add(root);
    }

    // Authentic cutaway acrylic water tank when project.machine === 'tank'
    if (project.machine === 'tank') {
      const tankGroup = new THREE.Group();
      tankGroup.position.set(-3.15, -1.18, 1.55);
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.2,
        roughness: 0.1,
        metalness: 0.05,
        depthWrite: false,
      });
      const tankShell = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.2, 1.2), glassMat);
      tankGroup.add(tankShell);
      // Frame edges
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(1.76, 2.21, 1.21)),
        new THREE.LineBasicMaterial({ color: 0x94a3b8 }),
      );
      tankGroup.add(edges);
      // Water volume (scaled vertically by tankLevel)
      const waterMat = new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        emissive: 0x0369a1,
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.68,
        roughness: 0.15,
      });
      const water = new THREE.Mesh(new THREE.BoxGeometry(1.66, 1.98, 1.12), waterMat);
      water.position.y = -1.04 + 0.99 * 0.2;
      water.scale.y = 0.2;
      tankGroup.add(water);
      const surface = new THREE.Mesh(
        new THREE.PlaneGeometry(1.66, 1.12),
        new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 0.35, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
      );
      surface.rotation.x = -Math.PI / 2;
      surface.position.y = -0.64;
      tankGroup.add(surface);
      // Float sensors S2 (High) and S3 (Low)
      const fHighMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.2, roughness: 0.25 });
      const fHigh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), fHighMat);
      fHigh.position.set(-0.62, 0.85, 0.48);
      tankGroup.add(fHigh);
      const fLowMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.2, roughness: 0.25 });
      const fLow = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), fLowMat);
      fLow.position.set(-0.62, -0.52, 0.48);
      tankGroup.add(fLow);
      // Base stand
      const stand = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.12, 1.32), frameMat);
      stand.position.y = -1.14;
      tankGroup.add(stand);
      // External centrifugal pump & feed pipe coupled beside tank
      const pumpGroup = new THREE.Group();
      pumpGroup.position.set(1.25, -0.78, 0);
      const pumpVolute = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.28, 22),
        new THREE.MeshStandardMaterial({ color: 0x0f766e, metalness: 0.55, roughness: 0.32 }),
      );
      pumpVolute.rotation.x = Math.PI / 2;
      pumpGroup.add(pumpVolute);
      const impGroup = new THREE.Group();
      impGroup.position.z = 0.16;
      const bladeMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, metalness: 0.7, roughness: 0.25 });
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.05), bladeMat);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.05), bladeMat);
      impGroup.add(b1, b2);
      pumpGroup.add(impGroup);
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 1.35, 12),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.4, roughness: 0.35 }),
      );
      pipe.position.set(-0.35, 0.52, 0);
      pipe.rotation.z = 0.28;
      pumpGroup.add(pipe);
      dyn.pumpImpeller = impGroup;
      tankGroup.add(pumpGroup);
      addTag(tankGroup, 'TANK', 'S2 HI · S3 LO', 0, 1.24, 0.62, 1.1, 0.28, '#38bdf8');
      dyn.tankWater = water;
      dyn.tankSurface = surface;
      dyn.tankFloatHigh = fHighMat;
      dyn.tankFloatLow = fLowMat;
      panelGroup.add(tankGroup);
    }

    // 3D Traffic Light signal mast (no motor!)
    if (project.machine === 'traffic') {
      const tl = new THREE.Group();
      tl.position.set(2.85, -0.35, 1.45);
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x18202c, roughness: 0.42, metalness: 0.45 });
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.35, 0.68), darkMat);
      housing.castShadow = true;
      tl.add(housing);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.65, 16), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.72, roughness: 0.35 }));
      pole.position.y = -1.7;
      tl.add(pole);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.16, 20), darkMat);
      base.position.y = -2.48;
      tl.add(base);
      const lensDefs: { key: 'hl1' | 'hl2' | 'hl3'; y: number; hex: number }[] = [
        { key: 'hl1', y: 0.72, hex: 0xef4444 },
        { key: 'hl2', y: 0, hex: 0xf59e0b },
        { key: 'hl3', y: -0.72, hex: 0x22c55e },
      ];
      for (const ld of lensDefs) {
        const lMat = new THREE.MeshStandardMaterial({ color: ld.hex, emissive: ld.hex, emissiveIntensity: 0.06, roughness: 0.2, metalness: 0.1 });
        const lens = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), lMat);
        lens.scale.z = 0.45;
        lens.position.set(0, ld.y, 0.34);
        tl.add(lens);
        const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.26, 20, 1, true, 0, Math.PI), darkMat);
        visor.rotation.z = Math.PI / 2;
        visor.rotation.y = Math.PI / 2;
        visor.position.set(0, ld.y + 0.04, 0.42);
        tl.add(visor);
        const ptLight = new THREE.PointLight(ld.hex, 0, 3.8);
        ptLight.position.set(0, ld.y, 0.7);
        tl.add(ptLight);
        dyn.trafficLenses.push({ key: ld.key, mat: lMat, light: ptLight });
      }
      addTag(tl, 'TRAFFIC', 'R · A · G', 0, 1.4, 0.36, 1.05, 0.28, '#fbbf24');
      panelGroup.add(tl);
    }

    // 3D Conveyor Sorting line with rollers, animated parcels, diverter arm & sorting bins
    if (project.machine === 'conveyor') {
      const conv = new THREE.Group();
      conv.position.set(-2.65, -1.65, 1.55);
      const steel = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.38 });
      const belt = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 0.92), new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.85 }));
      conv.add(belt);
      [-1.35, 1.35].forEach((lx) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.75, 0.8), steel);
        leg.position.set(lx, -0.44, 0);
        conv.add(leg);
      });
      for (let i = 0; i < 6; i++) {
        const r = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.98, 14), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 }));
        r.rotation.x = Math.PI / 2;
        r.position.set(-1.35 + i * 0.54, 0, 0);
        conv.add(r);
        dyn.convRollers.push(r);
      }
      // Diverter gate & optical sensor arch
      const arch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 1.05), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.4, roughness: 0.35 }));
      arch.position.set(0.45, 0.42, 0);
      conv.add(arch);
      const divPivot = new THREE.Group();
      divPivot.position.set(0.65, 0.24, -0.42);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.88), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.32 }));
      arm.position.set(0, 0, 0.4);
      divPivot.add(arm);
      conv.add(divPivot);
      dyn.convDiverter = divPivot;
      // Two sorting bins
      const binA = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.55), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 }));
      binA.position.set(0.65, -0.42, 0.85);
      const binB = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.55), new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.4 }));
      binB.position.set(1.5, -0.42, 0.0);
      conv.add(binA, binB);
      // Animated boxes
      for (let i = 0; i < 2; i++) {
        const isA = i === 0;
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.28, 0.32),
          new THREE.MeshStandardMaterial({ color: isA ? 0x38bdf8 : 0xfbbf24, roughness: 0.35 }),
        );
        box.position.set(-1.3 + i * 1.4, 0.22, 0);
        conv.add(box);
        dyn.convBoxes.push({ mesh: box, offset: i * 0.5, bin: isA ? 'a' : 'b' });
      }
      addTag(conv, 'CONVEYOR', 'SORTING · S3', 0, 0.96, 0.48, 1.25, 0.28, '#4ade80');
      panelGroup.add(conv);
    }

    // 3D Elevator / Lift shaft
    if (project.machine === 'lift') {
      const lift = new THREE.Group();
      lift.position.set(-2.95, -0.65, 1.5);
      const shaftFrame = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(1.35, 3.0, 1.15)),
        new THREE.LineBasicMaterial({ color: 0x64748b }),
      );
      lift.add(shaftFrame);
      [-1.0, 0.0, 1.0].forEach((fy) => {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 1.22), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 }));
        slab.position.y = fy - 0.44;
        lift.add(slab);
      });
      const car = new THREE.Group();
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.78, 0.88), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.32 }));
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.66, 0.06), new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0369a1, emissiveIntensity: 0.25, roughness: 0.2 }));
      door.position.z = 0.43;
      car.add(cab, door);
      car.position.y = -1.0;
      lift.add(car);
      dyn.liftCar = car;
      addTag(lift, 'LIFT', '3 FLOORS', 0, 1.72, 0.55, 1.0, 0.28, '#4ade80');
      panelGroup.add(lift);
    }

    // 3D Overhead Gantry Crane
    if (project.machine === 'crane') {
      const crane = new THREE.Group();
      crane.position.set(-2.85, -0.9, 1.5);
      const yellow = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.35, roughness: 0.4 });
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.28), yellow);
      legL.position.set(-1.15, 0, 0);
      const legR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.28), yellow);
      legR.position.set(1.15, 0, 0);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.2, 0.32), yellow);
      beam.position.set(0, 1.05, 0);
      crane.add(legL, legR, beam);
      const trolley = new THREE.Group();
      trolley.position.set(-0.7, 0.9, 0);
      const carr = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 0.42), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 }));
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 8), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85 }));
      cable.position.y = -0.55;
      const load = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.38), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 }));
      load.position.y = -1.1;
      trolley.add(carr, cable, load);
      crane.add(trolley);
      dyn.craneTrolley = trolley;
      // Mounted -SQ2 (Left/REV) & -SQ1 (Right/FWD) roller-lever limit switches on gantry ends
      const swMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 });
      const rolMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.45, roughness: 0.25 });
      const mkLimit = (xPos: number, dir: number, tag: string) => {
        const g = new THREE.Group();
        g.position.set(xPos, 1.05, 0.22);
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.2), swMat);
        const lever = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.04), rolMat);
        lever.position.set(dir * 0.16, -0.06, 0);
        lever.rotation.z = dir * -0.4;
        const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 12), rolMat);
        roller.rotation.x = Math.PI / 2;
        roller.position.set(dir * 0.26, -0.1, 0);
        g.add(box, lever, roller);
        addTag(g, tag, dir > 0 ? 'REV' : 'FWD', 0, 0.28, 0.06, 0.56, 0.22, '#fbbf24');
        return g;
      };
      crane.add(mkLimit(-1.12, 1, '-SQ2'), mkLimit(1.12, -1, '-SQ1'));
      addTag(crane, 'CRANE', '-SQ2 ↔ -SQ1', 0, 1.48, 0.32, 1.25, 0.28, '#fbbf24');
      panelGroup.add(crane);
    }

    // Clean orthogonal Manhattan wires routed inside separated slotted trunking lanes
    const wireGroup = new THREE.Group();
    wireGroupRef.current = wireGroup;
    const wireMatMap = new Map<string, { mat: THREE.MeshStandardMaterial; baseHex: number; isPe: boolean }>();
    wireMatMapRef.current = wireMatMap;

    const compById = new Map(project.components.map((c) => [c.id, c]));

    project.wires.forEach((w, idx) => {
      const a = termMap.get(`${w.from.comp}:${w.from.term}`);
      const b = termMap.get(`${w.to.comp}:${w.to.term}`);
      if (!a || !b) return;
      const ca = compById.get(w.from.comp);
      const cb = compById.get(w.to.comp);
      const isPe = w.color === 'pe';
      const isMotorLink = ca?.kit === 'motor' || cb?.kit === 'motor' || ca?.kit === 'dc_machine' || cb?.kit === 'dc_machine';
      const isKmOlDirect =
        ((ca?.kit === 'contactor' && cb?.kit === 'overload') || (cb?.kit === 'contactor' && ca?.kit === 'overload')) &&
        Math.abs(a.pos.x - b.pos.x) < 0.14 &&
        Math.abs(a.pos.y - b.pos.y) < 0.55;
      const isOpWire =
        ca?.kit === 'pushbutton' || ca?.kit === 'lamp' || cb?.kit === 'pushbutton' || cb?.kit === 'lamp';

      // Separate non-overlapping lanes inside each trunking duct
      const laneIdx = idx % 6;
      const laneY = (laneIdx - 2.5) * 0.042;
      const laneZ = 0.24 + (idx % 4) * 0.028;

      const pts: THREE.Vector3[] = [];
      const add = (x: number, y: number, z: number) => pts.push(new THREE.Vector3(x, y, z));

      add(a.pos.x, a.pos.y, a.pos.z);

      if (isKmOlDirect) {
        // Direct rigid copper U-link straight from contactor bottom to overload top
        const bridgeZ = Math.max(a.pos.z, b.pos.z) + 0.045;
        add(a.pos.x, a.pos.y, bridgeZ);
        add(b.pos.x, b.pos.y, bridgeZ);
      } else if (isPe) {
        // Earth conductor drops cleanly to bottom duct & runs to PE bar / motor gland
        const botY = -1.78 + (idx % 3) * 0.036;
        const dropZ = 0.36;
        add(a.pos.x, a.pos.y, dropZ);
        add(a.pos.x, botY, dropZ);
        add(b.pos.x, botY, dropZ);
        if (isMotorLink) {
          add(b.pos.x, botY, b.pos.z);
        }
      } else if (isMotorLink) {
        // Power cable leaves overload bottom → bottom trunking → right cable gland → motor terminal box
        const botY = -1.78 + laneY * 0.7;
        const cableZ = 0.44 + (idx % 3) * 0.04;
        const src = ca?.kit === 'motor' ? b : a;
        const dst = ca?.kit === 'motor' ? a : b;
        const srcFirst = ca?.kit !== 'motor';
        const viaX = dst.pos.x;
        const pathPts: THREE.Vector3[] = [
          new THREE.Vector3(src.pos.x, src.pos.y, cableZ),
          new THREE.Vector3(src.pos.x, botY, cableZ),
          new THREE.Vector3(3.45 + (idx % 3) * 0.055, botY, cableZ),
          new THREE.Vector3(3.45 + (idx % 3) * 0.055, dst.pos.y + 0.14, cableZ),
          new THREE.Vector3(viaX, dst.pos.y + 0.14, dst.pos.z),
          new THREE.Vector3(dst.pos.x, dst.pos.y, dst.pos.z),
        ];
        if (!srcFirst) pathPts.reverse();
        pts.push(...pathPts);
      } else if (isOpWire) {
        // Control wires enter middle duct cleanly from operator escutcheon strip
        const aDuctY = a.pos.y > 0.3 ? (a.isTop ? 2.15 : -0.34) : -0.34;
        const bDuctY = b.pos.y > 0.3 ? (b.isTop ? 2.15 : -0.34) : -0.34;
        const ya = aDuctY + laneY;
        const yb = bDuctY + laneY;
        const z = 0.36 + (idx % 4) * 0.025;
        add(a.pos.x, a.pos.y, z);
        add(a.pos.x, ya, z);
        if (Math.abs(ya - yb) > 0.12) {
          // Drop vertically along left or right side channel outside the DIN devices
          const sideX = (a.pos.x + b.pos.x) / 2 < 0 ? -3.62 + (idx % 4) * 0.048 : 3.62 - (idx % 4) * 0.048;
          add(sideX, ya, z);
          add(sideX, yb, z);
        }
        add(b.pos.x, yb, z);
        add(b.pos.x, b.pos.y, z);
      } else {
        // DIN rail interconnects route neatly inside top or middle slotted duct
        const aDuctY = (a.isTop ? 2.15 : -0.34) + laneY;
        const bDuctY = (b.isTop ? 2.15 : -0.34) + laneY;
        const z = laneZ + 0.2;
        add(a.pos.x, a.pos.y, z);
        add(a.pos.x, aDuctY, z);
        if (Math.abs(aDuctY - bDuctY) > 0.12) {
          const midX = a.pos.x < b.pos.x ? -3.68 + (idx % 3) * 0.045 : 3.68 - (idx % 3) * 0.045;
          add(midX, aDuctY, z);
          add(midX, bDuctY, z);
        }
        add(b.pos.x, bDuctY, z);
        add(b.pos.x, b.pos.y, z);
      }

      add(b.pos.x, b.pos.y, b.pos.z);

      const curve = buildOrthoWireCurve(pts, isKmOlDirect ? 0.04 : 0.085);
      const segments = Math.max(20, pts.length * 8);
      const geo = new THREE.TubeGeometry(curve, segments, isPe ? 0.024 : 0.022, 6, false);
      const wireHexStr = w.color === 'black' ? '#2c333d' : w.color === 'brown' ? '#b4692f' : w.color === 'grey' ? '#9aa5b1' : w.color === 'blue' ? '#3b82f6' : w.color === 'red' ? '#dc4c46' : WIRE_COLORS[w.color].stroke;
      const baseHex = new THREE.Color(wireHexStr).getHex();
      const mat = new THREE.MeshStandardMaterial({
        color: isPe ? 0xffffff : baseHex,
        map: isPe ? peTex : null,
        roughness: 0.48,
        metalness: 0.06,
        emissive: 0x000000,
        emissiveIntensity: 0,
      });
      const mesh = new THREE.Mesh(geo, mat);
      wireGroup.add(mesh);
      // Coloured wire ferrules (sleeves) at both terminal ends, like a real panel wire.
      const ferruleMat = new THREE.MeshStandardMaterial({ color: isPe ? 0x22c55e : baseHex, roughness: 0.5, metalness: 0.05 });
      const ferruleGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.1, 10);
      [a, b].forEach((anchor) => {
        const sleeve = new THREE.Mesh(ferruleGeo, ferruleMat);
        sleeve.rotation.x = Math.PI / 2;
        sleeve.position.set(anchor.pos.x, anchor.pos.y, anchor.pos.z - 0.02);
        wireGroup.add(sleeve);
      });
      wireMatMap.set(w.id, { mat, baseHex, isPe });
    });
    scene.add(wireGroup);

    // Selection highlight ring
    const selRing = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 0.64, 32),
      new THREE.MeshBasicMaterial({ color: 0x3fb950, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    );
    selRing.visible = false;
    scene.add(selRing);
    dyn.selectionRing = selRing;

    // Pointer raycasting for clicking 3D components / toggling MCB / pressing buttons
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let activePushId: string | null = null;

    const hitAt = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      return hits[0]?.object ?? null;
    };

    const onPointerDown = (ev: PointerEvent) => {
      downX = ev.clientX;
      downY = ev.clientY;
      const obj = hitAt(ev);
      if (obj?.userData.action === 'push') {
        const id = String(obj.userData.compId);
        activePushId = id;
        controls.enabled = false;
        callbacksRef.current.onPressButton(id, true);
      }
    };

    const releaseActivePush = () => {
      if (activePushId) {
        callbacksRef.current.onPressButton(activePushId, false);
        activePushId = null;
        controls.enabled = true;
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (activePushId) {
        releaseActivePush();
        return;
      }
      if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 6) return;
      const obj = hitAt(ev);
      if (!obj || !obj.userData.compId) return;
      const id = String(obj.userData.compId);
      callbacksRef.current.onSelectComp(id);
      if (obj.userData.action === 'mcb') callbacksRef.current.onToggleMcb(id);
      else if (obj.userData.action === 'toggle') callbacksRef.current.onToggleSwitch(id);
      else if (obj.userData.action === 'overload') callbacksRef.current.onResetOverload(id);
      else if (obj.userData.action === 'contactor') callbacksRef.current.onResetContactor(id);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', releaseActivePush);

    const onCtxLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onCtxRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onCtxLost);
    renderer.domElement.addEventListener('webglcontextrestored', onCtxRestored);

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 200);
        const h = Math.max(entry.contentRect.height, 200);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    });
    ro.observe(host);

    let rafId = 0;
    let alive = true;
    let lastT = performance.now();

    const animate = () => {
      if (!alive) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      const { runtime: rt, solved: slv, selected: sel, tankLevel: lvl, project: prj } = stateRef.current;

      // Smooth preset camera lerp
      const tCam = targetCamRef.current;
      if (tCam) {
        camera.position.lerp(tCam.pos, 0.12);
        controls.target.lerp(tCam.target, 0.12);
        if (camera.position.distanceTo(tCam.pos) < 0.04 && controls.target.distanceTo(tCam.target) < 0.04) {
          targetCamRef.current = null;
        }
      }
      controls.update();

      // Update live mechanical states
      for (const m of dyn.motorShafts) {
        const st = slv.motors[m.id];
        const ast = slv.analog[m.id];
        const on = !!st?.on || (!!ast?.active && (ast.rpm ?? 0) > 10);
        const rpm = st?.on ? st.rpm : ast?.rpm ?? 0;
        const isRev = on && (st ? st.dir < 0 : (ast?.dir ?? 1) < 0);
        const targetRing = on ? 0.55 + 0.25 * Math.sin(now * 0.008) : 0;
        m.ringMat.emissiveIntensity += (targetRing - m.ringMat.emissiveIntensity) * Math.min(1, dt * 8);
        m.ringMat.color.setHex(isRev ? 0xf59e0b : on ? 0x4ade80 : 0x334155);
        m.ringMat.emissive.setHex(isRev ? 0xf59e0b : 0x22c55e);
        if (on) {
          const omega = Math.max(1.2, ((rpm || 1450) / 1450) * 5.6);
          m.group.rotation.x += dt * omega * (isRev ? -1 : 1);
        }
      }
      for (const h of dyn.mcbHandles) {
        const targetRot = rt.mcbOpen[h.id] ? 0.85 : -0.35;
        h.pivot.rotation.x += (targetRot - h.pivot.rotation.x) * 0.25;
      }
      for (const ci of dyn.contactorIndicators) {
        const on = !!slv.coils[ci.id] && !rt.contactorTripped[ci.id];
        const trip = !!rt.contactorTripped[ci.id];
        const target = on ? 1 : 0;
        ci.energy += (target - ci.energy) * Math.min(1, dt * 9);
        ci.tripPulse = trip ? 0.55 + 0.45 * Math.sin(now * 0.011) : 0;

        // Smooth mechanical armature pull-in (z=0.38 released -> z=0.295 latched)
        ci.plunger.position.z = 0.38 - ci.energy * 0.085;

        if (trip) {
          ci.mat.color.setHex(0xef4444);
          ci.mat.emissive.setHex(0xef4444);
          ci.mat.emissiveIntensity = 0.85 * ci.tripPulse;
          ci.coilMat.color.setHex(0xdc2626);
          ci.coilMat.emissive.setHex(0xef4444);
          ci.coilMat.emissiveIntensity = 0.75 * ci.tripPulse;
        } else {
          const hum = 0.86 + 0.14 * Math.sin(now * 0.014);
          ci.mat.color.setRGB(
            0.2 + ci.energy * (0.13 - 0.2),
            0.25 + ci.energy * (0.77 - 0.25),
            0.33 + ci.energy * (0.37 - 0.33),
          );
          ci.mat.emissive.setHex(0x22c55e);
          ci.mat.emissiveIntensity = ci.energy * 0.95 * hum;
          ci.coilMat.color.setRGB(
            0.2 + ci.energy * 0.05,
            0.25 + ci.energy * 0.65,
            0.33 + ci.energy * 0.05,
          );
          ci.coilMat.emissive.setHex(0x22c55e);
          ci.coilMat.emissiveIntensity = ci.energy * 0.85 * hum;
        }
      }
      for (const th of dyn.timerHands) {
        const on = !!slv.coils[th.id] && !rt.contactorTripped[th.id];
        if (!on) {
          th.pivot.rotation.z = 0.85;
        } else if (rt.timerPhase === 'delta') {
          th.pivot.rotation.z = -0.85;
        } else {
          th.pivot.rotation.z = Math.max(-0.85, th.pivot.rotation.z - (dt / Math.max(0.5, th.delayS)) * 1.7);
        }
      }
      for (const ov of dyn.overloadIndicators) {
        const trip = !!rt.overloadTripped[ov.id];
        ov.mat.color.setHex(trip ? 0xef4444 : 0x2563eb);
        ov.mat.emissive.setHex(trip ? 0xef4444 : 0x000000);
        ov.mat.emissiveIntensity = trip ? 0.65 : 0;
      }
      for (const lm of dyn.lampMats) {
        const on = !!slv.lamps[lm.id];
        lm.mat.emissiveIntensity = on ? 1.85 : 0.05;
        lm.light.intensity = on ? 1.4 : 0;
      }
      for (const eg of dyn.extraGlows) {
        const an = slv.analog[eg.id];
        const dg = slv.digital[eg.id];
        if (eg.kind === 'led' || eg.kind === 'bulb') {
          const on = !!an?.ledOn;
          eg.mat.emissiveIntensity = on ? (eg.kind === 'bulb' ? 0.95 : 1.15) : 0;
          eg.mat.color.setHex(on ? eg.baseColor : (eg.kind === 'bulb' ? 0x3f3f46 : 0x1e293b));
        } else if (eg.kind === 'rgb') {
          const on = !!an?.ledOn;
          const ch = (an?.physicalText ?? '').toUpperCase();
          const mix = on
            ? (((ch.includes('R') ? 0xff : 0x18) << 16) | ((ch.includes('G') ? 0xff : 0x18) << 8) | (ch.includes('B') ? 0xff : 0x18))
            : 0x1e293b;
          eg.mat.color.setHex(mix);
          eg.mat.emissive.setHex(on ? mix : 0x000000);
          eg.mat.emissiveIntensity = on ? 1.1 : 0;
        } else if (eg.kind === 'buzzer') {
          const on = !!an?.active;
          eg.mat.emissiveIntensity = on ? 0.55 + 0.45 * Math.sin(now * 0.028) : 0;
        } else {
          const on = !!dg?.active || !!an?.active;
          eg.mat.emissiveIntensity = on ? 0.9 : 0;
          eg.mat.color.setHex(on ? eg.baseColor : 0x1e293b);
        }
      }
      for (const er of dyn.extraRotors) {
        if (slv.analog[er.id]?.active) er.group.rotation.z -= dt * 4.5;
      }
      for (const b of dyn.buttonCaps) {
        const pressed = !!rt.pressed[b.id];
        if (b.variant === 'selector') {
          b.cap.rotation.z = pressed ? -0.68 : 0.68;
        } else {
          b.cap.position.z = b.baseZ - (pressed ? 0.055 : 0);
        }
      }
      if (dyn.tankWater && dyn.tankSurface) {
        const frac = Math.max(0.03, Math.min(1, lvl / 100));
        dyn.tankWater.scale.y = frac;
        dyn.tankWater.position.y = -1.04 + 0.99 * frac;
        dyn.tankSurface.position.y = -1.04 + 1.98 * frac;
        if (dyn.tankFloatHigh) dyn.tankFloatHigh.emissiveIntensity = lvl >= 96 ? 1.5 : 0.12;
        if (dyn.tankFloatLow) dyn.tankFloatLow.emissiveIntensity = lvl <= 26 ? 1.5 : 0.12;
      }
      const anyActive = Object.values(slv.motors).some((m) => m.on) || Object.values(slv.coils).some(Boolean) || Object.values(slv.analog).some((a) => a.active);
      if (anyActive) dyn.animTime += dt;
      if (dyn.pumpImpeller && anyActive) {
        dyn.pumpImpeller.rotation.z -= dt * 8.5;
      }
      for (const tl of dyn.trafficLenses) {
        const on = !!slv.lamps[tl.key];
        tl.mat.emissiveIntensity = on ? 2.1 : 0.05;
        tl.light.intensity = on ? 2.2 : 0;
      }
      if (dyn.convRollers.length > 0 && anyActive) {
        for (const r of dyn.convRollers) r.rotation.y += dt * 4.2;
      }
      if (dyn.convDiverter) {
        dyn.convDiverter.rotation.y = anyActive ? Math.sin(dyn.animTime * 1.9) * 0.65 : 0;
      }
      for (const bx of dyn.convBoxes) {
        const u = (dyn.animTime * 0.28 + bx.offset) % 1;
        if (u < 0.72) {
          bx.mesh.position.x = -1.35 + (u / 0.72) * 2.0;
          bx.mesh.position.z = 0;
          bx.mesh.position.y = 0.22;
        } else {
          const v = (u - 0.72) / 0.28;
          if (bx.bin === 'a') {
            bx.mesh.position.x = 0.65;
            bx.mesh.position.z = v * 0.85;
          } else {
            bx.mesh.position.x = 0.65 + v * 0.85;
            bx.mesh.position.z = 0;
          }
          bx.mesh.position.y = 0.22 - v * 0.42;
        }
      }
      if (dyn.liftCar) {
        dyn.liftCar.position.y = Math.sin(dyn.animTime * 0.65) * 1.0;
      }
      if (dyn.craneTrolley) {
        dyn.craneTrolley.position.x = Math.sin(dyn.animTime * 0.75) * 0.85;
      }
      // Soft emissive tint on live conductors so true insulation colors remain legible
      for (const w of prj.wires) {
        const wm = wireMatMap.get(w.id);
        if (!wm || wm.isPe) continue;
        const st = netState(slv, w.from.comp, w.from.term);
        if (st === 'live') {
          wm.mat.emissive.setHex(wm.baseHex);
          wm.mat.emissiveIntensity = 0.14;
        } else if (st === 'neutral') {
          wm.mat.emissive.setHex(0x2563eb);
          wm.mat.emissiveIntensity = 0.1;
        } else {
          wm.mat.emissive.setHex(0x000000);
          wm.mat.emissiveIntensity = 0;
        }
      }
      if (dyn.selectionRing) {
        const root = sel ? dyn.compRoots.get(sel) : null;
        if (root) {
          dyn.selectionRing.visible = true;
          dyn.selectionRing.position.set(root.position.x, root.position.y, root.position.z + 0.44);
          dyn.selectionRing.lookAt(camera.position);
          dyn.selectionRing.scale.setScalar(1 + 0.05 * Math.sin(now * 0.006));
        } else {
          dyn.selectionRing.visible = false;
        }
      }

      renderer.render(scene, camera);
      if (alive) {
        if (isSoftwareGl) {
          setTimeout(() => { rafId = requestAnimationFrame(animate); }, 25);
        } else {
          rafId = requestAnimationFrame(animate);
        }
      }
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('start', cancelPreset);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', releaseActivePush);
      renderer.domElement.removeEventListener('webglcontextlost', onCtxLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onCtxRestored);
      disposeObject(scene);
      envTex.dispose();
      pmrem.dispose();
      trunkTex.dispose();
      peTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, [structureKey, arCameraActive]);

  const fieldLabel = project.machine === 'traffic'
    ? 'Signal'
    : project.machine === 'tank'
      ? 'Tank'
      : project.machine === 'conveyor'
        ? 'Belt'
        : project.machine === 'lift'
          ? 'Lift'
          : project.machine === 'crane'
            ? 'Crane'
            : 'Motor';

  return (
    <div className="wb-panel3d">
      <div ref={hostRef} className="wb-panel3d-canvas" />
      <div className="wb-panel3d-presets" role="group" aria-label="3D camera views">
        {(['iso', 'front', 'motor'] as CamPreset[]).map((p) => (
          <button key={p} type="button" className={preset === p ? 'on' : ''} onClick={() => goPreset(p)}>
            {p === 'iso' ? 'Iso' : p === 'front' ? 'Front' : fieldLabel}
          </button>
        ))}
        {project.machine === 'tank' && (
          <button type="button" className={preset === 'tank' ? 'on' : ''} onClick={() => goPreset('tank')}>Tank</button>
        )}
      </div>
      {contextLost && (
        <div className="wb-panel3d-lost">WebGL context interrupted — restoring 3D panel…</div>
      )}
    </div>
  );
}
