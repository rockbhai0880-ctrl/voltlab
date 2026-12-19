/* Engineering Tools Modals:
   1. BOM & Netlist Inspector (CSV BOM + JSON Netlist export)
   2. Electronics Calculators (Ohm's Law, Divider, RC Cutoff, 555 Astable, LED Series R) */

import { useState } from 'react';
import { Calculator, Download, FileSpreadsheet, X } from 'lucide-react';
import type { WBProject, WBSolved } from './model';

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatSpec(c: WBProject['components'][number]): string {
  const p = c.props;
  if (p.resistance !== undefined) return `${p.resistance} Ω`;
  if (p.capUf !== undefined) return `${p.capUf} µF`;
  if (p.indMh !== undefined) return `${p.indMh} mH`;
  if (p.regV !== undefined) return `${p.regV} V reg`;
  if (p.dcV !== undefined) return `${p.dcV} V DC`;
  if (p.vpp !== undefined) return `${p.vpp} Vpp · ${p.freqHz ?? 1000} Hz`;
  if (p.freqHz !== undefined) return `${p.freqHz} Hz`;
  if (p.delayS !== undefined) return `${p.delayS} s delay`;
  if (p.kw !== undefined) return `${p.kw} kW`;
  if (p.ratedA !== undefined) return `${p.ratedA} A`;
  if (p.gain !== undefined) return `Av = ${p.gain}×`;
  if (p.fcHz !== undefined) return `fc = ${p.fcHz} Hz`;
  if (p.zenerV !== undefined) return `${p.zenerV} V`;
  return c.variant;
}

export function BomNetlistModal({
  project,
  solved,
  onClose,
  onSelectComp,
}: {
  project: WBProject;
  solved: WBSolved;
  onClose: () => void;
  onSelectComp: (id: string) => void;
}) {
  const exportCsv = () => {
    const rows = [
      ['Ref', 'Label', 'Kit', 'Variant', 'Specification', 'Connected Wires'].join(','),
      ...project.components.map((c) => {
        const ref = c.label.split(' ')[0];
        const wCount = project.wires.filter((w) => w.from.comp === c.id || w.to.comp === c.id).length;
        return [ref, c.label, c.kit, c.variant, formatSpec(c), String(wCount)]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(',');
      }),
    ];
    downloadText(`${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'circuit'}-bom.csv`, rows.join('\n'), 'text/csv');
  };

  const exportNetlist = () => {
    const nets: Record<string, string[]> = {};
    for (const [termKey, root] of Object.entries(solved.roots)) {
      if (!nets[root]) nets[root] = [];
      nets[root].push(termKey);
    }
    const payload = {
      project: project.name,
      componentCount: project.components.length,
      wireCount: project.wires.length,
      components: project.components.map((c) => ({
        id: c.id,
        label: c.label,
        kit: c.kit,
        variant: c.variant,
        spec: formatSpec(c),
        props: c.props,
      })),
      wires: project.wires.map((w) => ({
        number: w.number,
        from: `${w.from.comp}:${w.from.term}`,
        to: `${w.to.comp}:${w.to.term}`,
        color: w.color,
      })),
      nets: Object.entries(nets)
        .filter(([, pins]) => pins.length > 1)
        .map(([netId, pins]) => ({ netId, pins, vDc: solved.nodeV[netId] ?? null, vAcRms: solved.nodeAcV[netId] ?? null })),
    };
    downloadText(`${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'circuit'}-netlist.json`, JSON.stringify(payload, null, 2), 'application/json');
  };

  return (
    <div className="wb-modal-backdrop" onClick={onClose}>
      <div className="wb-modal wb-modal-wide" role="dialog" aria-modal="true" aria-label="BOM and Netlist" onClick={(e) => e.stopPropagation()}>
        <div className="wb-modal-head">
          <div>
            <span className="wb-kicker">DESIGN DOCUMENTATION</span>
            <h2>Bill of Materials &amp; Netlist</h2>
          </div>
          <button type="button" className="wb-modal-close" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="wb-modal-body wb-bom-body">
          <div className="wb-bom-top">
            <div className="wb-bom-stats">
              <span><b>{project.components.length}</b> Parts</span>
              <span><b>{project.wires.length}</b> Wires</span>
            </div>
            <div className="wb-bom-actions">
              <button type="button" className="wb-mini-btn" onClick={exportCsv} disabled={project.components.length === 0}>
                <FileSpreadsheet size={13} /> CSV BOM
              </button>
              <button type="button" className="wb-mini-btn" onClick={exportNetlist} disabled={project.components.length === 0}>
                <Download size={13} /> JSON Netlist
              </button>
            </div>
          </div>

          {project.components.length === 0 ? (
            <p className="wb-prop-note">No components placed yet. Add components to inspect BOM and netlist connectivity.</p>
          ) : (
            <div className="wb-bom-wrap">
              <table className="wb-bom-table">
                <thead>
                  <tr>
                    <th>Ref</th>
                    <th>Type / Variant</th>
                    <th>Rating / Value</th>
                    <th>Pins Wired</th>
                  </tr>
                </thead>
                <tbody>
                  {project.components.map((c) => {
                    const wireCount = project.wires.filter((w) => w.from.comp === c.id || w.to.comp === c.id).length;
                    return (
                      <tr key={c.id} onClick={() => { onSelectComp(c.id); onClose(); }}>
                        <td><code>{c.label}</code></td>
                        <td>{c.kit} · {c.variant}</td>
                        <td className="mono">{formatSpec(c)}</td>
                        <td className="mono">{wireCount}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------ Electronics Calculators ------------------------ */

type CalcTab = 'ohm' | 'divider' | 'rc' | 'timer555' | 'led';

const E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91];
function nearestE24(ohms: number): string {
  if (!Number.isFinite(ohms) || ohms <= 0) return '—';
  const exp = Math.floor(Math.log10(ohms)) - 1;
  const scale = Math.pow(10, exp);
  const norm = ohms / scale;
  let best = E24[0];
  let bestDiff = Infinity;
  for (const val of [...E24, 100]) {
    const d = Math.abs(val - norm);
    if (d < bestDiff) { bestDiff = d; best = val; }
  }
  const r = best * scale;
  if (r >= 1e6) return `${(r / 1e6).toFixed(2)} MΩ`;
  if (r >= 1e3) return `${(r / 1e3).toFixed(2)} kΩ`;
  return `${Math.round(r)} Ω`;
}

export function CalculatorsModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<CalcTab>('ohm');

  // Ohm's law
  const [ohmV, setOhmV] = useState(12);
  const [ohmR, setOhmR] = useState(470);
  const ohmI = ohmR > 0 ? ohmV / ohmR : 0;
  const ohmP = ohmV * ohmI;

  // Voltage divider
  const [divVin, setDivVin] = useState(12);
  const [divR1, setDivR1] = useState(10000);
  const [divR2, setDivR2] = useState(10000);
  const divVout = divR1 + divR2 > 0 ? divVin * (divR2 / (divR1 + divR2)) : 0;
  const divI = divR1 + divR2 > 0 ? (divVin / (divR1 + divR2)) * 1000 : 0;

  // RC filter
  const [rcR, setRcR] = useState(1000);
  const [rcCuf, setRcCuf] = useState(0.1);
  const rcTauMs = rcR * rcCuf * 1e-3;
  const rcFc = rcR > 0 && rcCuf > 0 ? 1 / (2 * Math.PI * rcR * rcCuf * 1e-6) : 0;

  // 555 astable
  const [t5R1, setT5R1] = useState(1000);
  const [t5R2, setT5R2] = useState(47000);
  const [t5Cuf, setT5Cuf] = useState(10);
  const t5Den = (t5R1 + 2 * t5R2) * t5Cuf * 1e-6;
  const t5Freq = t5Den > 0 ? 1.44 / t5Den : 0;
  const t5Duty = t5R1 + 2 * t5R2 > 0 ? ((t5R1 + t5R2) / (t5R1 + 2 * t5R2)) * 100 : 50;

  // LED series resistor
  const [ledVs, setLedVs] = useState(5);
  const [ledVf, setLedVf] = useState(2.0);
  const [ledMa, setLedMa] = useState(15);
  const ledR = ledMa > 0 ? Math.max(0, (ledVs - ledVf) / (ledMa / 1000)) : 0;
  const ledPw = Math.max(0, (ledVs - ledVf) * (ledMa / 1000) * 1000);

  return (
    <div className="wb-modal-backdrop" onClick={onClose}>
      <div className="wb-modal wb-modal-wide" role="dialog" aria-modal="true" aria-label="Electronics Calculators" onClick={(e) => e.stopPropagation()}>
        <div className="wb-modal-head">
          <div>
            <span className="wb-kicker">ENGINEERING BENCH</span>
            <h2><Calculator size={16} style={{ verticalAlign: '-2px', marginRight: 6 }} />Electronics Calculators</h2>
          </div>
          <button type="button" className="wb-modal-close" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="wb-modal-body wb-calc-body">
          <div className="wb-calc-tabs" role="tablist">
            {[
              { id: 'ohm', label: "Ohm's Law" },
              { id: 'divider', label: 'Divider' },
              { id: 'rc', label: 'RC Cutoff' },
              { id: 'timer555', label: '555 Timer' },
              { id: 'led', label: 'LED Resistor' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={tab === t.id ? 'on' : ''}
                onClick={() => setTab(t.id as CalcTab)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'ohm' && (
            <div className="wb-props">
              <div className="wb-num-row">
                <label className="wb-field"><span>Voltage V (V)</span><input type="number" step={0.5} value={ohmV} onChange={(e) => setOhmV(Number(e.target.value) || 0)} /></label>
                <label className="wb-field"><span>Resistance R (Ω)</span><input type="number" min={0.1} step={10} value={ohmR} onChange={(e) => setOhmR(Math.max(0.1, Number(e.target.value) || 0.1))} /></label>
              </div>
              <div className="wb-live-grid">
                <div><span>Current I = V / R</span><b className="ok">{ohmI >= 1 ? `${ohmI.toFixed(3)} A` : `${(ohmI * 1000).toFixed(2)} mA`}</b></div>
                <div><span>Power P = V · I</span><b>{ohmP >= 1 ? `${ohmP.toFixed(3)} W` : `${(ohmP * 1000).toFixed(1)} mW`}</b></div>
              </div>
            </div>
          )}

          {tab === 'divider' && (
            <div className="wb-props">
              <div className="wb-num-row">
                <label className="wb-field"><span>Input Vin (V)</span><input type="number" step={0.5} value={divVin} onChange={(e) => setDivVin(Number(e.target.value) || 0)} /></label>
                <label className="wb-field"><span>Top R1 (Ω)</span><input type="number" min={1} step={100} value={divR1} onChange={(e) => setDivR1(Math.max(1, Number(e.target.value) || 1))} /></label>
              </div>
              <label className="wb-field"><span>Bottom R2 (Ω)</span><input type="number" min={1} step={100} value={divR2} onChange={(e) => setDivR2(Math.max(1, Number(e.target.value) || 1))} /></label>
              <div className="wb-live-grid">
                <div><span>Output Vout</span><b className="ok">{divVout.toFixed(3)} V</b></div>
                <div><span>Bleed current</span><b>{divI.toFixed(2)} mA</b></div>
              </div>
            </div>
          )}

          {tab === 'rc' && (
            <div className="wb-props">
              <div className="wb-num-row">
                <label className="wb-field"><span>Resistance R (Ω)</span><input type="number" min={1} step={100} value={rcR} onChange={(e) => setRcR(Math.max(1, Number(e.target.value) || 1))} /></label>
                <label className="wb-field"><span>Capacitance C (µF)</span><input type="number" min={0.0001} step={0.01} value={rcCuf} onChange={(e) => setRcCuf(Math.max(0.0001, Number(e.target.value) || 0.001))} /></label>
              </div>
              <div className="wb-live-grid">
                <div><span>−3 dB Cutoff fc</span><b className="ok">{rcFc >= 1000 ? `${(rcFc / 1000).toFixed(2)} kHz` : `${rcFc.toFixed(2)} Hz`}</b></div>
                <div><span>Time constant τ = RC</span><b>{rcTauMs.toFixed(3)} ms</b></div>
              </div>
            </div>
          )}

          {tab === 'timer555' && (
            <div className="wb-props">
              <div className="wb-num-row">
                <label className="wb-field"><span>RA (Ω)</span><input type="number" min={100} step={100} value={t5R1} onChange={(e) => setT5R1(Math.max(100, Number(e.target.value) || 100))} /></label>
                <label className="wb-field"><span>RB (Ω)</span><input type="number" min={100} step={500} value={t5R2} onChange={(e) => setT5R2(Math.max(100, Number(e.target.value) || 100))} /></label>
              </div>
              <label className="wb-field"><span>Timing capacitor C (µF)</span><input type="number" min={0.001} step={0.1} value={t5Cuf} onChange={(e) => setT5Cuf(Math.max(0.001, Number(e.target.value) || 0.001))} /></label>
              <div className="wb-live-grid">
                <div><span>Astable frequency</span><b className="ok">{t5Freq >= 1000 ? `${(t5Freq / 1000).toFixed(2)} kHz` : `${t5Freq.toFixed(2)} Hz`}</b></div>
                <div><span>High duty cycle</span><b>{t5Duty.toFixed(1)}%</b></div>
              </div>
            </div>
          )}

          {tab === 'led' && (
            <div className="wb-props">
              <div className="wb-num-row">
                <label className="wb-field"><span>Supply Vs (V)</span><input type="number" min={1} step={0.5} value={ledVs} onChange={(e) => setLedVs(Math.max(1, Number(e.target.value) || 1))} /></label>
                <label className="wb-field"><span>LED Vf (V)</span><input type="number" min={1.2} max={4.5} step={0.1} value={ledVf} onChange={(e) => setLedVf(Math.max(1.2, Number(e.target.value) || 2))} /></label>
              </div>
              <label className="wb-field"><span>Target LED current (mA)</span><input type="number" min={1} max={100} step={1} value={ledMa} onChange={(e) => setLedMa(Math.max(1, Number(e.target.value) || 1))} /></label>
              <div className="wb-live-grid">
                <div><span>Exact R · Nearest E24</span><b className="ok">{Math.round(ledR)} Ω ({nearestE24(ledR)})</b></div>
                <div><span>Resistor power</span><b>{ledPw.toFixed(1)} mW</b></div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
