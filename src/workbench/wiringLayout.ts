/* Real-world proportional 2D control-panel layout for Wiring view.
   Coordinates are inside a 1200 × 760 panel drawing space with:
   - Powder-coated steel enclosure (x: 40..900, y: 40..690)
   - Top slotted PVC trunking duct (y: 92..136)
   - 35 mm DIN rail (y: 224) with modular DIN devices + direct-mounted overload
   - Middle slotted PVC trunking duct (y: 382..424)
   - Operator escutcheon door strip (y: 472..578) for pushbuttons / selector / lamps
   - Bottom slotted PVC trunking duct (y: 616..654) & copper PE earth busbar
   - External field zone (x: 930..1160) for 3~ motor and optional water tank */

import { type Kit, type WBComp, type WBProject, type WireDef } from './model';
import { ALL_EXTRA_KITS, EXTRA_BOX_SPEC, EXTRA_WIRING_SIZE, extraTerminalDefs } from './electronicsData';

export interface PanelGeom {
  enclosure: { x: number; y: number; w: number; h: number };
  topDuct: { x: number; y: number; w: number; h: number };
  midDuct: { x: number; y: number; w: number; h: number };
  botDuct: { x: number; y: number; w: number; h: number };
  leftDuct: { x: number; y: number; w: number; h: number };
  rightDuct: { x: number; y: number; w: number; h: number };
  dinRailY: number;
  dinRail: { x: number; y: number; w: number; h: number };
  opStrip: { x: number; y: number; w: number; h: number };
  peBar: { x: number; y: number; w: number; h: number };
}

export const PANEL_GEOM: PanelGeom = {
  enclosure: { x: 40, y: 40, w: 860, h: 668 },
  topDuct: { x: 76, y: 74, w: 788, h: 48 },
  midDuct: { x: 76, y: 368, w: 788, h: 48 },
  botDuct: { x: 76, y: 616, w: 788, h: 48 },
  leftDuct: { x: 52, y: 74, w: 24, h: 590 },
  rightDuct: { x: 864, y: 74, w: 24, h: 590 },
  dinRailY: 222,
  dinRail: { x: 88, y: 200, w: 764, h: 44 },
  opStrip: { x: 92, y: 460, w: 586, h: 112 },
  peBar: { x: 702, y: 500, w: 148, h: 28 },
};

/** Realistic proportional 2D panel footprint (roughly scaled to 18 mm IEC module ≈ 22 px). */
export const WIRING_SIZE: Record<Kit, { w: number; h: number }> = {
  supply: { w: 108, h: 98 },
  mcb: { w: 72, h: 114 },
  fuse: { w: 36, h: 94 },
  contactor: { w: 84, h: 106 },
  overload: { w: 80, h: 74 },
  pushbutton: { w: 62, h: 62 },
  lamp: { w: 52, h: 52 },
  motor: { w: 138, h: 136 },
  multimeter: { w: 96, h: 124 },
  oscilloscope: { w: 142, h: 98 },
  clampmeter: { w: 92, h: 112 },
  logicanalyzer: { w: 128, h: 88 },
  lib_symbol: { w: 96, h: 96 },
  ...EXTRA_WIRING_SIZE,
} as Record<Kit, { w: number; h: number }>;

export interface WiringPlacement {
  x: number;
  y: number;
  zone: 'din' | 'overload' | 'operator' | 'field' | 'instrument';
}

/** Deterministic, collision-free panel layout for any project's components. */
export function computeWiringLayout(project: WBProject): Map<string, WiringPlacement> {
  const map = new Map<string, WiringPlacement>();
  const comps = project.components;

  // Put Supply -> MCB -> Fuse -> Main Contactors -> Timer Relays left-to-right on DIN rail
  const dinOrder = (c: WBComp) => {
    if (c.kit === 'supply') return 0;
    if (c.kit === 'mcb') return 1;
    if (c.kit === 'fuse') return 2;
    if (c.kit === 'contactor' && c.props.role === 'timer') return 4;
    return 3;
  };
  const dinComps = comps
    .filter((c) => c.kit === 'supply' || c.kit === 'mcb' || c.kit === 'fuse' || c.kit === 'contactor')
    .sort((a, b) => dinOrder(a) - dinOrder(b) || a.label.localeCompare(b.label));

  const gap = 42;
  const totalDinW = dinComps.reduce((s, c) => s + WIRING_SIZE[c.kit].w, 0) + Math.max(0, dinComps.length - 1) * gap;
  const dinCenterX = PANEL_GEOM.dinRail.x + PANEL_GEOM.dinRail.w / 2;
  const maxDinW = PANEL_GEOM.dinRail.w - 30;
  const effectiveGap = totalDinW > maxDinW && dinComps.length > 1
    ? Math.max(18, Math.floor((maxDinW - dinComps.reduce((s, c) => s + WIRING_SIZE[c.kit].w, 0)) / (dinComps.length - 1)))
    : gap;
  const effTotalW = dinComps.reduce((s, c) => s + WIRING_SIZE[c.kit].w, 0) + Math.max(0, dinComps.length - 1) * effectiveGap;

  let curX = dinCenterX - effTotalW / 2;
  let firstContactorPos: { x: number; y: number } | null = null;
  for (const c of dinComps) {
    const w = WIRING_SIZE[c.kit].w;
    const cx = Math.round(curX + w / 2);
    const cy = PANEL_GEOM.dinRailY;
    map.set(c.id, { x: cx, y: cy, zone: 'din' });
    if (c.kit === 'contactor' && c.props.role !== 'timer' && !firstContactorPos) {
      firstContactorPos = { x: cx, y: cy };
    }
    curX += w + effectiveGap;
  }

  // Mount each thermal overload relay directly under its matching power contactor
  const contactors = dinComps.filter((c) => c.kit === 'contactor' && c.props.role !== 'timer');
  const overloads = comps.filter((c) => c.kit === 'overload');
  overloads.forEach((ov, i) => {
    const host = contactors[i] ? map.get(contactors[i].id) : firstContactorPos;
    if (host) {
      const y = host.y + WIRING_SIZE.contactor.h / 2 + WIRING_SIZE.overload.h / 2 + 12;
      map.set(ov.id, { x: host.x, y, zone: 'overload' });
    } else {
      map.set(ov.id, { x: 640 + i * 100, y: 314, zone: 'overload' });
    }
  });

  // Operator door controls (Stop/Start/Selector/Limit/Float/Lamps) ordered cleanly left-to-right
  const opOrder = (c: WBComp) => {
    if (c.kit === 'pushbutton' && c.props.role === 'limit') return 2;
    if (c.kit === 'pushbutton') return 0;
    return 1;
  };
  const opComps = comps
    .filter((c) => c.kit === 'pushbutton' || c.kit === 'lamp')
    .sort((a, b) => opOrder(a) - opOrder(b) || a.label.localeCompare(b.label));
  const opStrip = PANEL_GEOM.opStrip;
  const baseSlot = (c: WBComp) => WIRING_SIZE[c.kit].w + 10;
  const sumSlots = opComps.reduce((s, c) => s + baseSlot(c), 0);
  const availOpW = opStrip.w - 28;
  const opGap = opComps.length > 1
    ? Math.max(6, Math.min(26, Math.floor((availOpW - sumSlots) / (opComps.length - 1))))
    : 0;
  const totalOpW = sumSlots + Math.max(0, opComps.length - 1) * opGap;
  const slotScale = totalOpW > availOpW && opComps.length > 0 ? availOpW / totalOpW : 1;
  let ox = opStrip.x + opStrip.w / 2 - (totalOpW * slotScale) / 2;
  for (const c of opComps) {
    const slotW = baseSlot(c) * slotScale;
    map.set(c.id, { x: Math.round(ox + slotW / 2), y: opStrip.y + opStrip.h / 2 - 4, zone: 'operator' });
    ox += slotW + opGap * slotScale;
  }

  // Field devices (motors & DC machines) in the external machine zone on the right.
  const motors = comps.filter((c) => c.kit === 'motor' || c.kit === 'dc_machine');
  const hasMachine = !!project.machine && project.machine !== 'traffic';
  motors.forEach((m, i) => {
    const my = hasMachine
      ? 548 + i * 138
      : motors.length === 1
        ? 470
        : motors.length === 2
          ? 290 + i * 210
          : 190 + i * 185;
    map.set(m.id, { x: 1044, y: my, zone: 'field' });
  });

  // Extended electronics / sensors / DAQ / DC-part / Digital IC modules arranged in clean bench rows inside/beside panel
  const extraSet = new Set(ALL_EXTRA_KITS);
  const extraPower = comps.filter(
    (c) =>
      extraSet.has(c.kit) &&
      (c.kit === 'dc_supply' || c.kit === 'sig_source' || c.kit === 'gnd' || c.kit === 'transformer' || c.kit === 'bridge_rect' || c.kit === 'regulator'),
  );
  const extraBoard = comps.filter(
    (c) =>
      (extraSet.has(c.kit) || c.kit === 'lib_symbol') &&
      c.kit !== 'dc_supply' &&
      c.kit !== 'sig_source' &&
      c.kit !== 'gnd' &&
      c.kit !== 'transformer' &&
      c.kit !== 'bridge_rect' &&
      c.kit !== 'regulator' &&
      c.kit !== 'dc_machine' &&
      c.kit !== 'sensor' &&
      c.kit !== 'dc_part',
  );
  const extraField = comps.filter((c) => c.kit === 'sensor' || c.kit === 'dc_part');

  const dinOccupied = dinComps.length > 0;
  extraPower.forEach((c, i) => {
    const x = dinOccupied ? 140 + (i % 5) * 145 : 155 + (i % 5) * 154;
    const y = dinOccupied ? 156 + Math.floor(i / 5) * 112 : 178 + Math.floor(i / 5) * 112;
    map.set(c.id, { x, y, zone: 'din' });
  });

  const opOccupied = opComps.length > 0;
  extraBoard.forEach((c, i) => {
    const col = i % 5;
    const row = Math.floor(i / 5);
    const x = 152 + col * 154;
    const y = (opOccupied ? 326 : 332) + row * 124;
    map.set(c.id, { x, y: y > 375 && y < 440 ? 492 : y, zone: 'operator' });
  });

  extraField.forEach((c, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    map.set(c.id, { x: 966 + col * 136, y: 222 + row * 124, zone: 'field' });
  });

  // Optional test instruments sit cleanly near the top-right
  const insts = comps.filter((c) => c.kit === 'multimeter' || c.kit === 'oscilloscope' || c.kit === 'clampmeter' || c.kit === 'logicanalyzer');
  insts.forEach((inst, i) => {
    map.set(inst.id, { x: 1044, y: (extraField.length > 0 ? 440 : 120) + i * 140, zone: 'instrument' });
  });

  return map;
}

/** Local screw-terminal offsets inside each proportional 2D panel component. */
export function wiringLocalTerms(comp: WBComp): WireDef[] {
  const out: WireDef[] = [];
  const sz = WIRING_SIZE[comp.kit];
  switch (comp.kit) {
    case 'supply': {
      const is1Ph = comp.variant === '230V-1P' || comp.variant === '120V-1P';
      if (is1Ph) {
        const rows: [string, string, number, boolean][] = [
          ['L1', 'L', -24, false],
          ['N', 'N', 0, true],
          ['PE', 'PE', 24, true],
        ];
        rows.forEach(([t, lbl, x, isBot]) => {
          out.push({ comp: comp.id, term: t, label: lbl, x, y: isBot ? sz.h / 2 - 2 : -sz.h / 2 + 2, ox: 0, oy: isBot ? 1 : -1 });
        });
      } else {
        const labels = ['L1', 'L2', 'L3', 'N', 'PE'];
        labels.forEach((t, i) => {
          const x = -40 + i * 20;
          const isBot = t === 'N' || t === 'PE';
          out.push({ comp: comp.id, term: t, label: t, x, y: isBot ? sz.h / 2 - 2 : -sz.h / 2 + 2, ox: 0, oy: isBot ? 1 : -1 });
        });
      }
      break;
    }
    case 'mcb': {
      [-20, 0, 20].forEach((x, i) => {
        out.push({ comp: comp.id, term: String(1 + i * 2), label: String(1 + i * 2), x, y: -sz.h / 2 + 2, ox: 0, oy: -1 });
        out.push({ comp: comp.id, term: String(2 + i * 2), label: String(2 + i * 2), x, y: sz.h / 2 - 2, ox: 0, oy: 1 });
      });
      break;
    }
    case 'fuse': {
      out.push({ comp: comp.id, term: '1', label: '1', x: 0, y: -sz.h / 2 + 2, ox: 0, oy: -1 });
      out.push({ comp: comp.id, term: '2', label: '2', x: 0, y: sz.h / 2 - 2, ox: 0, oy: 1 });
      break;
    }
    case 'contactor': {
      // Main poles L1/L2/L3 (1-3-5 top, 2-4-6 bottom)
      [-22, 0, 22].forEach((x, i) => {
        out.push({ comp: comp.id, term: String(1 + i * 2), label: String(1 + i * 2), x, y: -sz.h / 2 + 2, ox: 0, oy: -1 });
        out.push({ comp: comp.id, term: String(2 + i * 2), label: String(2 + i * 2), x, y: sz.h / 2 - 2, ox: 0, oy: 1 });
      });
      // Coil A1 / A2 at left shoulder (clearly offset for clean duct entry)
      out.push({ comp: comp.id, term: 'A1', label: 'A1', x: -sz.w / 2 + 2, y: -28, ox: -1, oy: 0 });
      out.push({ comp: comp.id, term: 'A2', label: 'A2', x: -sz.w / 2 + 2, y: 28, ox: -1, oy: 0 });
      // Auxiliary contacts on right shoulder (clean pitch, no collisions)
      const aux = comp.props.aux ?? '1NO1NC';
      if (aux !== 'none') {
        out.push({ comp: comp.id, term: '13', label: '13', x: sz.w / 2 - 2, y: -28, ox: 1, oy: 0 });
        out.push({ comp: comp.id, term: '14', label: '14', x: sz.w / 2 - 2, y: -10, ox: 1, oy: 0 });
      }
      if (aux === '1NO1NC' || aux === '2NO2NC') {
        out.push({ comp: comp.id, term: '21', label: '21', x: sz.w / 2 - 2, y: 10, ox: 1, oy: 0 });
        out.push({ comp: comp.id, term: '22', label: '22', x: sz.w / 2 - 2, y: 28, ox: 1, oy: 0 });
      }
      if (aux === '2NO2NC') {
        out.push({ comp: comp.id, term: '33', label: '33', x: sz.w / 2 - 2, y: -42, ox: 1, oy: 0 });
        out.push({ comp: comp.id, term: '34', label: '34', x: sz.w / 2 - 2, y: 42, ox: 1, oy: 0 });
        out.push({ comp: comp.id, term: '41', label: '41', x: -sz.w / 2 + 2, y: -10, ox: -1, oy: 0 });
        out.push({ comp: comp.id, term: '42', label: '42', x: -sz.w / 2 + 2, y: 10, ox: -1, oy: 0 });
      }
      break;
    }
    case 'overload': {
      [-22, 0, 22].forEach((x, i) => {
        out.push({ comp: comp.id, term: String(1 + i * 2), label: String(1 + i * 2), x, y: -sz.h / 2 + 2, ox: 0, oy: -1 });
        out.push({ comp: comp.id, term: String(2 + i * 2), label: String(2 + i * 2), x, y: sz.h / 2 - 2, ox: 0, oy: 1 });
      });
      out.push({ comp: comp.id, term: '95', label: '95', x: -sz.w / 2 + 2, y: -14, ox: -1, oy: 0 });
      out.push({ comp: comp.id, term: '96', label: '96', x: -sz.w / 2 + 2, y: 14, ox: -1, oy: 0 });
      break;
    }
    case 'pushbutton': {
      const pair: [string, string] =
        comp.variant === 'start' ? ['3', '4']
          : comp.variant === 'float-no' || comp.variant === 'selector' ? ['13', '14']
            : comp.variant === 'float-nc' ? ['11', '12']
              : ['1', '2'];
      out.push({ comp: comp.id, term: pair[0], label: pair[0], x: -12, y: -sz.h / 2 - 2, ox: 0, oy: -1 });
      out.push({ comp: comp.id, term: pair[1], label: pair[1], x: 12, y: sz.h / 2 + 2, ox: 0, oy: 1 });
      break;
    }
    case 'lamp': {
      out.push({ comp: comp.id, term: 'X1', label: 'X1', x: -10, y: -sz.h / 2 - 2, ox: 0, oy: -1 });
      out.push({ comp: comp.id, term: 'X2', label: 'X2', x: 10, y: sz.h / 2 + 2, ox: 0, oy: 1 });
      break;
    }
    case 'motor': {
      [-20, 0, 20].forEach((x, i) => {
        out.push({ comp: comp.id, term: ['U', 'V', 'W'][i], label: ['U', 'V', 'W'][i], x, y: -sz.h / 2 - 4, ox: 0, oy: -1 });
      });
      out.push({ comp: comp.id, term: 'PE', label: 'PE', x: -sz.w / 2 - 4, y: 24, ox: -1, oy: 0 });
      break;
    }
    case 'multimeter': {
      out.push({ comp: comp.id, term: 'V', label: 'V', x: -18, y: sz.h / 2 + 2, ox: 0, oy: 1 });
      out.push({ comp: comp.id, term: 'COM', label: 'COM', x: 18, y: sz.h / 2 + 2, ox: 0, oy: 1 });
      break;
    }
    case 'oscilloscope': {
      [-40, -14, 14, 40].forEach((x, i) => {
        out.push({ comp: comp.id, term: ['CH1', 'GND1', 'CH2', 'GND2'][i], label: ['CH1', 'GND', 'CH2', 'GND'][i], x, y: sz.h / 2 + 2, ox: 0, oy: 1 });
      });
      break;
    }
    case 'clampmeter': {
      out.push({ comp: comp.id, term: 'JAW', label: 'JAW', x: 0, y: sz.h / 2 + 2, ox: 0, oy: 1 });
      break;
    }
    case 'logicanalyzer': {
      [-40, -20, 0, 20, 40].forEach((x, i) => {
        out.push({ comp: comp.id, term: ['D0', 'D1', 'D2', 'D3', 'GND'][i], label: ['D0', 'D1', 'D2', 'D3', 'GND'][i], x, y: sz.h / 2 + 2, ox: 0, oy: 1 });
      });
      break;
    }
    default: {
      if (ALL_EXTRA_KITS.includes(comp.kit)) {
        const box = EXTRA_BOX_SPEC[comp.kit] ?? sz;
        const sx = sz.w / box.w;
        const sy = sz.h / box.h;
        return extraTerminalDefs(comp).map((t) => ({
          ...t,
          x: Math.round(t.x * sx),
          y: Math.round(t.y * sy),
        }));
      }
      break;
    }
  }
  return out;
}

export function wiringTermPos(layout: Map<string, WiringPlacement>, comp: WBComp, term: string): WireDef | null {
  const pos = layout.get(comp.id);
  if (!pos) return null;
  const local = wiringLocalTerms(comp).find((t) => t.term === term);
  if (!local) return null;
  return {
    ...local,
    x: pos.x + local.x,
    y: pos.y + local.y,
  };
}

/** Orthogonal wire path routed cleanly inside the panel's slotted horizontal & vertical PVC trunking ducts.
 *  Every wire gets its own distinct lane offset (never stacked mod 5), respects user bendX/bendY/route,
 *  and exits side terminals horizontally into the inter-device gutter without crossing device faces. */
export function buildDuctWirePts(
  a: { x: number; y: number; ox: number; oy: number },
  b: { x: number; y: number; ox: number; oy: number },
  laneIndex: number,
  color: string,
  fromCompKit?: Kit,
  toCompKit?: Kit,
  totalWires = 20,
  opts?: { bendX?: number; bendY?: number; route?: 'auto' | 'hv' | 'vh' },
): { x: number; y: number }[] {
  const { topDuct, midDuct, botDuct, leftDuct, rightDuct, enclosure } = PANEL_GEOM;
  const bxOff = opts?.bendX ?? 0;
  const byOff = opts?.bendY ?? 0;
  const route = opts?.route ?? 'auto';

  // Unique lane spread across the full interior height of each 48 px horizontal duct (38 px usable)
  const norm = totalWires > 1 ? laneIndex / (totalWires - 1) - 0.5 : 0;
  const laneY = Math.round(norm * 32) + byOff;
  // Color-grouped vertical spacing inside the 24 px side vertical trunking ducts
  const vLane = Math.round(((laneIndex % 9) - 4) * 2.1);

  const clampY = (y: number, duct: { y: number; h: number }) =>
    byOff !== 0 ? y : Math.max(duct.y + 6, Math.min(duct.y + duct.h - 6, y));

  const topY = clampY(topDuct.y + topDuct.h / 2 + laneY, topDuct);
  const midY = clampY(midDuct.y + midDuct.h / 2 + laneY, midDuct);
  const botY = clampY(botDuct.y + botDuct.h / 2 + laneY, botDuct);

  // Direct short vertical link between contactor (2/4/6) and overload (1/3/5) directly underneath
  const isKmOlDirect =
    ((fromCompKit === 'contactor' && toCompKit === 'overload') ||
      (fromCompKit === 'overload' && toCompKit === 'contactor')) &&
    Math.abs(a.x - b.x) < 6 &&
    Math.abs(a.y - b.y) < 38;
  if (isKmOlDirect && Math.abs(bxOff) < 2 && Math.abs(byOff) < 2) {
    return [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
  }

  // Exit side terminals cleanly into inter-device gutter (staggered per wire so parallel exits never stack)
  const sideStub = 8 + (laneIndex % 3) * 3.5;
  const ax = Math.abs(a.ox) > 0.5 ? a.x + a.ox * sideStub : a.x;
  const bx = Math.abs(b.ox) > 0.5 ? b.x + b.ox * sideStub : b.x;

  // Motor PE goes neatly along bottom duct straight out panel gland
  if (color === 'pe') {
    const exitX = enclosure.x + enclosure.w + 22 + bxOff;
    return [
      { x: a.x, y: a.y },
      { x: ax, y: a.y },
      { x: ax, y: botY },
      { x: exitX, y: botY },
      { x: exitX, y: b.y },
      { x: b.x, y: b.y },
    ];
  }

  // External motor / field devices leave the enclosure side wall cleanly via gland aligned with duct
  const aField = a.x > enclosure.x + enclosure.w;
  const bField = b.x > enclosure.x + enclosure.w;
  if (aField || bField) {
    const inside = aField ? b : a;
    const insideStubX = aField ? bx : ax;
    const field = aField ? a : b;
    const ductY = inside.y > 320 ? midY : topY;
    const glandX = enclosure.x + enclosure.w + 18 + (laneIndex % 4) * 7 + bxOff;
    const approachY = field.y - 26 - (laneIndex % 3) * 8 + byOff;
    const pts = [
      { x: inside.x, y: inside.y },
      ...(Math.abs(insideStubX - inside.x) > 1 ? [{ x: insideStubX, y: inside.y }] : []),
      { x: insideStubX, y: ductY },
      { x: glandX, y: ductY },
      { x: glandX, y: approachY },
      { x: field.x, y: approachY },
      { x: field.x, y: field.y },
    ];
    return aField ? pts.reverse() : pts;
  }

  // Choose horizontal trunking duct nearest each terminal (respecting terminal exit direction)
  const pickDuctY = (y: number, oy: number) => {
    if (y < 205 || (oy < -0.5 && y < 275)) return topY;
    if (y < 515) return midY;
    return botY;
  };

  // Explicit user alignment override (Horizontal-first or Vertical-first)
  if (route === 'hv') {
    const midX = (ax + bx) / 2 + bxOff;
    return [
      { x: a.x, y: a.y },
      { x: midX, y: a.y + byOff },
      { x: midX, y: b.y },
      { x: b.x, y: b.y },
    ];
  }
  if (route === 'vh') {
    const midYCustom = (a.y + b.y) / 2 + byOff;
    return [
      { x: a.x, y: a.y },
      { x: a.x + bxOff, y: midYCustom },
      { x: b.x, y: midYCustom },
      { x: b.x, y: b.y },
    ];
  }

  const dyA = pickDuctY(a.y, a.oy);
  const dyB = pickDuctY(b.y, b.oy);

  const pts: { x: number; y: number }[] = [{ x: a.x, y: a.y }];
  if (Math.abs(ax - a.x) > 1) pts.push({ x: ax, y: a.y });
  pts.push({ x: ax, y: dyA });

  if (Math.abs(dyA - dyB) > 2) {
    // Power / neutral / control travel neatly inside the nearest visible vertical slotted trunking duct
    const avgX = (ax + bx) / 2;
    const useLeft = color === 'blue' || avgX < enclosure.x + enclosure.w * 0.52;
    const baseSideX = useLeft ? leftDuct.x + leftDuct.w / 2 : rightDuct.x + rightDuct.w / 2;
    const sideX = baseSideX + vLane + bxOff;
    pts.push({ x: sideX, y: dyA });
    pts.push({ x: sideX, y: dyB });
  } else if (Math.abs(bxOff) > 1) {
    const midX = (ax + bx) / 2 + bxOff;
    pts.push({ x: midX, y: dyA });
    pts.push({ x: midX, y: dyB });
  }

  pts.push({ x: bx, y: dyB });
  if (Math.abs(bx - b.x) > 1) pts.push({ x: bx, y: b.y });
  pts.push({ x: b.x, y: b.y });
  return pts;
}

export function roundedPolyPath(pts: { x: number; y: number }[], radius = 7): string {
  const clean: { x: number; y: number }[] = [];
  for (const p of pts) {
    const prev = clean[clean.length - 1];
    if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 0.6) clean.push(p);
  }
  if (clean.length === 0) return '';
  if (clean.length === 1) return `M ${clean[0].x} ${clean[0].y}`;
  let d = `M ${clean[0].x.toFixed(1)} ${clean[0].y.toFixed(1)}`;
  for (let i = 1; i < clean.length - 1; i++) {
    const p0 = clean[i - 1];
    const p1 = clean[i];
    const p2 = clean[i + 1];
    const l1 = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    const l2 = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const rr = Math.min(radius, l1 / 2, l2 / 2);
    const c1 = { x: p1.x + ((p0.x - p1.x) / (l1 || 1)) * rr, y: p1.y + ((p0.y - p1.y) / (l1 || 1)) * rr };
    const c2 = { x: p1.x + ((p2.x - p1.x) / (l2 || 1)) * rr, y: p1.y + ((p2.y - p1.y) / (l2 || 1)) * rr };
    d += ` L ${c1.x.toFixed(1)} ${c1.y.toFixed(1)} Q ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)}`;
  }
  const last = clean[clean.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

/** Exact arc-length midpoint along an orthogonal polyline (for ferrule badges & drag handles). */
export function polylineMidpoint(pts: { x: number; y: number }[]): { x: number; y: number } {
  if (pts.length === 0) return { x: 0, y: 0 };
  if (pts.length === 1) return pts[0];
  let total = 0;
  const segs: number[] = [];
  for (let i = 1; i < pts.length; i++) {
    const len = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    segs.push(len);
    total += len;
  }
  let need = total / 2;
  for (let i = 0; i < segs.length; i++) {
    if (need <= segs[i] || i === segs.length - 1) {
      const t = segs[i] > 0 ? Math.min(1, need / segs[i]) : 0;
      return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * t, y: pts[i].y + (pts[i + 1].y - pts[i].y) * t };
    }
    need -= segs[i];
  }
  return pts[Math.floor(pts.length / 2)];
}
