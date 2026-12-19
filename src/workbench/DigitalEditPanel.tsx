/* Property & stimulus editor for expanded Sources, Waveforms, Switches,
   Timers, Logic Gates, Flip-Flops, MSI ICs, Memory, and Displays. */

import type { WBComp, WBCompProps, WBSolved } from './model';

interface Props {
  comp: WBComp;
  solved: WBSolved;
  onUpdate: (patch: Partial<WBCompProps>) => void;
  onChangeVariant: (variant: string, patch: Partial<WBCompProps>) => void;
}

const num = (val: string, fallback: number) => {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
};

export function DigitalEditPanel({ comp, solved, onUpdate, onChangeVariant }: Props) {
  const p = comp.props;
  const rdA = solved.analog[comp.id];
  const rdD = solved.digital[comp.id];

  return (
    <>
      {comp.kit === 'gnd' && (
        <p className="wb-prop-note">
          0 V circuit reference node. Connect return paths, − terminals, COM, and GND pins here.
        </p>
      )}

      {comp.kit === 'sig_source' && (
        <>
          <label className="wb-field">
            <span>Source / waveform type</span>
            <select
              value={comp.variant}
              onChange={(e) => {
                const v = e.target.value;
                const patch: Partial<WBCompProps> = {};
                if (v === 'battery') patch.dcV = 9;
                else if (v === 'vcc-rail') patch.dcV = 5;
                else if (v === 'dc-source') patch.dcV = 12;
                else if (v === 'dc-gen') { patch.dcV = 24; patch.ratedRpm = 1500; }
                else if (v === 'ac-source') { patch.vpp = 24; patch.freqHz = 50; }
                else if (v === 'ac-gen') { patch.vpp = 325; patch.freqHz = 50; patch.ratedRpm = 1500; }
                else if (v === 'current-source') { patch.currentMa = 20; patch.dcV = 12; }
                else if (v === 'sig-square') { patch.vpp = 10; patch.freqHz = 1000; patch.dutyPct = 50; patch.waveform = 'square'; }
                else if (v === 'sig-pulse') { patch.vpp = 5; patch.freqHz = 500; patch.dutyPct = 25; patch.waveform = 'pulse'; }
                else if (v === 'sig-triangle') { patch.vpp = 10; patch.freqHz = 1000; patch.waveform = 'triangle'; }
                else if (v === 'sig-sawtooth') { patch.vpp = 10; patch.freqHz = 1000; patch.waveform = 'sawtooth'; }
                else if (v === 'sig-noise') { patch.vpp = 2; patch.freqHz = 5000; patch.waveform = 'noise'; }
                else if (v === 'sig-am') { patch.vpp = 10; patch.freqHz = 2000; patch.modDepth = 60; patch.waveform = 'am'; }
                else if (v === 'sig-fm') { patch.vpp = 10; patch.freqHz = 2000; patch.modDepth = 50; patch.waveform = 'fm'; }
                else if (v === 'sig-freq') { patch.vpp = 5; patch.freqHz = 100; patch.dutyPct = 50; patch.waveform = 'square'; }
                onChangeVariant(v, patch);
              }}
            >
              <option value="dc-source">DC Voltage Source</option>
              <option value="ac-source">AC Voltage Source (Sine)</option>
              <option value="battery">Battery Cell / Pack</option>
              <option value="vcc-rail">+ Voltage Rail (+V)</option>
              <option value="current-source">Constant Current Source</option>
              <option value="dc-gen">DC Generator (Dynamo)</option>
              <option value="ac-gen">AC Alternator (Synchronous)</option>
              <option value="sig-square">Square Wave Generator</option>
              <option value="sig-pulse">Pulse / PWM Generator</option>
              <option value="sig-triangle">Triangle Wave Generator</option>
              <option value="sig-sawtooth">Sawtooth Ramp Generator</option>
              <option value="sig-noise">White Noise Source</option>
              <option value="sig-am">AM Modulated Source</option>
              <option value="sig-fm">FM Modulated Source</option>
              <option value="sig-freq">Frequency Oscillator</option>
            </select>
          </label>

          {(comp.variant === 'dc-source' || comp.variant === 'battery' || comp.variant === 'vcc-rail' || comp.variant === 'dc-gen') && (
            <>
              <div className="wb-num-row">
                <label className="wb-field">
                  <span>Output voltage (V)</span>
                  <input
                    type="number"
                    min={0}
                    max={600}
                    step={0.5}
                    value={p.dcV ?? (comp.variant === 'battery' ? 9 : comp.variant === 'vcc-rail' ? 5 : 12)}
                    onChange={(e) => onUpdate({ dcV: Math.max(0, num(e.target.value, 12)) })}
                  />
                </label>
                {comp.variant === 'dc-gen' && (
                  <label className="wb-field">
                    <span>Shaft speed (RPM)</span>
                    <input
                      type="number"
                      min={0}
                      max={6000}
                      step={50}
                      value={p.ratedRpm ?? 1500}
                      onChange={(e) => onUpdate({ ratedRpm: Math.max(0, num(e.target.value, 1500)) })}
                    />
                  </label>
                )}
              </div>
              <div className="wb-preset-row">
                {(comp.variant === 'vcc-rail' ? [3.3, 5, 12, 24] : comp.variant === 'battery' ? [1.5, 3, 9, 12, 24] : [5, 12, 24, 48]).map((v) => (
                  <button key={v} type="button" className={`wb-mini-btn ${(p.dcV ?? 12) === v ? 'on' : ''}`} onClick={() => onUpdate({ dcV: v })}>
                    +{v}V
                  </button>
                ))}
              </div>
            </>
          )}

          {comp.variant === 'current-source' && (
            <div className="wb-num-row">
              <label className="wb-field">
                <span>Constant current (mA)</span>
                <input type="number" min={0.1} max={10000} step={1} value={p.currentMa ?? 20} onChange={(e) => onUpdate({ currentMa: Math.max(0.1, num(e.target.value, 20)) })} />
              </label>
              <label className="wb-field">
                <span>Max compliance (V)</span>
                <input type="number" min={1} max={240} step={1} value={p.dcV ?? 12} onChange={(e) => onUpdate({ dcV: Math.max(1, num(e.target.value, 12)) })} />
              </label>
            </div>
          )}

          {(comp.variant === 'ac-source' || comp.variant === 'ac-gen' || comp.variant.startsWith('sig-')) && (
            <>
              <div className="wb-num-row">
                <label className="wb-field">
                  <span>Amplitude (Vpp)</span>
                  <input type="number" min={0.1} max={1000} step={0.5} value={p.vpp ?? 10} onChange={(e) => onUpdate({ vpp: Math.max(0.1, num(e.target.value, 10)) })} />
                </label>
                <label className="wb-field">
                  <span>Frequency (Hz)</span>
                  <input type="number" min={0.5} max={10000000} step={10} value={p.freqHz ?? 1000} onChange={(e) => onUpdate({ freqHz: Math.max(0.5, num(e.target.value, 1000)) })} />
                </label>
              </div>
              {(comp.variant === 'sig-square' || comp.variant === 'sig-pulse' || comp.variant === 'sig-freq') && (
                <label className="wb-field range">
                  <span>Duty cycle <b>{p.dutyPct ?? (comp.variant === 'sig-pulse' ? 25 : 50)}%</b></span>
                  <input type="range" min={5} max={95} step={1} value={p.dutyPct ?? (comp.variant === 'sig-pulse' ? 25 : 50)} onChange={(e) => onUpdate({ dutyPct: num(e.target.value, 50) })} />
                </label>
              )}
              {(comp.variant === 'sig-am' || comp.variant === 'sig-fm') && (
                <label className="wb-field range">
                  <span>Modulation depth <b>{p.modDepth ?? 60}%</b></span>
                  <input type="range" min={5} max={100} step={5} value={p.modDepth ?? 60} onChange={(e) => onUpdate({ modDepth: num(e.target.value, 60) })} />
                </label>
              )}
              {comp.variant === 'ac-gen' && (
                <label className="wb-field">
                  <span>Alternator speed (RPM)</span>
                  <input type="number" min={100} max={3600} step={50} value={p.ratedRpm ?? 1500} onChange={(e) => onUpdate({ ratedRpm: Math.max(100, num(e.target.value, 1500)) })} />
                </label>
              )}
            </>
          )}
        </>
      )}

      {comp.kit === 'el_comp' && (
        <>
          {comp.variant === 'varistor' && (
            <label className="wb-field">
              <span>Clamping voltage (V)</span>
              <input type="number" min={5} max={1000} step={5} value={p.zenerV ?? 275} onChange={(e) => onUpdate({ zenerV: Math.max(5, num(e.target.value, 275)) })} />
            </label>
          )}
          {comp.variant === 'rgb-led' && (
            <label className="wb-field">
              <span>Forward threshold Vf (V)</span>
              <input type="number" min={1.2} max={5} step={0.1} value={p.zenerV ?? 2.0} onChange={(e) => onUpdate({ zenerV: Math.max(1.2, num(e.target.value, 2.0)) })} />
            </label>
          )}
          {comp.variant === 'crystal' && (
            <>
              <label className="wb-field">
                <span>Resonant frequency (Hz)</span>
                <input type="number" min={32768} max={100000000} step={100000} value={p.freqHz ?? 16000000} onChange={(e) => onUpdate({ freqHz: Math.max(1, num(e.target.value, 16000000)) })} />
              </label>
              <div className="wb-preset-row">
                {[
                  { lbl: '32.768 kHz', f: 32768 },
                  { lbl: '4 MHz', f: 4000000 },
                  { lbl: '8 MHz', f: 8000000 },
                  { lbl: '16 MHz', f: 16000000 },
                ].map((q) => (
                  <button key={q.f} type="button" className={`wb-mini-btn ${(p.freqHz ?? 16000000) === q.f ? 'on' : ''}`} onClick={() => onUpdate({ freqHz: q.f })}>
                    {q.lbl}
                  </button>
                ))}
              </div>
            </>
          )}
          {comp.variant === 'ic-555' && (
            <>
              <div className="wb-num-row">
                <label className="wb-field">
                  <span>Output freq (Hz)</span>
                  <input type="number" min={0.2} max={100000} step={0.5} value={p.freqHz ?? 2} onChange={(e) => onUpdate({ freqHz: Math.max(0.2, num(e.target.value, 2)) })} />
                </label>
                <label className="wb-field">
                  <span>Fallback VCC (V)</span>
                  <input type="number" min={3} max={15} step={1} value={p.dcV ?? 5} onChange={(e) => onUpdate({ dcV: Math.max(3, num(e.target.value, 5)) })} />
                </label>
              </div>
              <label className="wb-field range">
                <span>Astable duty cycle <b>{p.dutyPct ?? 50}%</b></span>
                <input type="range" min={10} max={90} step={5} value={p.dutyPct ?? 50} onChange={(e) => onUpdate({ dutyPct: num(e.target.value, 50) })} />
              </label>
            </>
          )}
          {comp.variant === 'timer-delay' && (
            <label className="wb-field">
              <span>Delay duration (s)</span>
              <input type="number" min={0.1} max={120} step={0.1} value={p.delayS ?? 2.0} onChange={(e) => onUpdate({ delayS: Math.max(0.1, num(e.target.value, 2.0)) })} />
            </label>
          )}
          {comp.variant === 'optocoupler' && (
            <p className="wb-prop-note">Galvanically isolated IR LED (A/K) coupled to phototransistor (C/E). Drive A–K ≥ 1.2 V to turn C–E ON.</p>
          )}
          {comp.variant === 'wattmeter' && (
            <p className="wb-prop-note">Measures series branch current (I+ → I−) and shunt voltage (V+ → V−) to compute active power W.</p>
          )}
        </>
      )}

      {comp.kit === 'el_switch' && (
        <>
          {comp.variant === 'el-switch' && (
            <button type="button" className="wb-btn primary-wide" onClick={() => onUpdate({ switchClosed: !p.switchClosed })}>
              {p.switchClosed ? 'Switch is CLOSED (ON) · Click to Open' : 'Switch is OPEN (OFF) · Click to Close'}
            </button>
          )}
          {comp.variant === 'dpdt-switch' && (
            <button type="button" className="wb-btn primary-wide" onClick={() => onUpdate({ dpdtPos: p.dpdtPos ? 0 : 1 })}>
              {p.dpdtPos ? 'Position B (COM → NO) · Switch to NC' : 'Position A (COM → NC) · Switch to NO'}
            </button>
          )}
          {comp.variant === 'el-relay' && (
            <label className="wb-field">
              <span>Nominal coil voltage (V)</span>
              <input type="number" min={3} max={240} step={1} value={p.coilV ?? 12} onChange={(e) => onUpdate({ coilV: Math.max(3, num(e.target.value, 12)) })} />
            </label>
          )}
          {comp.variant === 'el-fuse' && (
            <label className="wb-field">
              <span>Fuse current rating (A)</span>
              <input type="number" min={0.05} max={100} step={0.25} value={p.ratedA ?? 1.5} onChange={(e) => onUpdate({ ratedA: Math.max(0.05, num(e.target.value, 1.5)) })} />
            </label>
          )}
          {comp.variant === 'bulb' && (
            <div className="wb-num-row">
              <label className="wb-field">
                <span>Rated lamp (V)</span>
                <input type="number" min={1.5} max={240} step={0.5} value={p.dcV ?? 12} onChange={(e) => onUpdate({ dcV: Math.max(1.5, num(e.target.value, 12)) })} />
              </label>
              <label className="wb-field">
                <span>Cold filament (Ω)</span>
                <input type="number" min={1} max={2000} step={2} value={p.resistance ?? 48} onChange={(e) => onUpdate({ resistance: Math.max(1, num(e.target.value, 48)) })} />
              </label>
            </div>
          )}
          {comp.variant === 'buzzer' && (
            <div className="wb-num-row">
              <label className="wb-field">
                <span>Rated drive (V)</span>
                <input type="number" min={1.5} max={48} step={0.5} value={p.dcV ?? 5} onChange={(e) => onUpdate({ dcV: Math.max(1.5, num(e.target.value, 5)) })} />
              </label>
              <label className="wb-field">
                <span>Tone frequency (Hz)</span>
                <input type="number" min={200} max={8000} step={100} value={p.freqHz ?? 2400} onChange={(e) => onUpdate({ freqHz: Math.max(200, num(e.target.value, 2400)) })} />
              </label>
            </div>
          )}
          {comp.variant === 'el-pushbutton' && (
            <p className="wb-prop-note">Momentary normally-open tact switch. Hold directly on the canvas to close pins 1–2.</p>
          )}
        </>
      )}

      {comp.kit === 'logic_gate' && (
        <label className="wb-field">
          <span>Gate function</span>
          <select value={comp.variant} onChange={(e) => onChangeVariant(e.target.value, {})}>
            <option value="and">AND (Y = A · B)</option>
            <option value="or">OR (Y = A + B)</option>
            <option value="not">NOT Inverter (Y = A̅)</option>
            <option value="nand">NAND (Y = (A · B)̅)</option>
            <option value="nor">NOR (Y = (A + B)̅)</option>
            <option value="xor">XOR (Y = A ⊕ B)</option>
            <option value="xnor">XNOR (Y = (A ⊕ B)̅)</option>
            <option value="buffer">Buffer (Y = A)</option>
          </select>
        </label>
      )}

      {comp.kit === 'digital_io' && (
        <>
          {comp.variant === 'clock' && (
            <label className="wb-field range">
              <span>Clock rate <b>{(p.freqHz ?? 1).toFixed(1)} Hz</b></span>
              <input type="range" min={0.2} max={10} step={0.2} value={p.freqHz ?? 1} onChange={(e) => onUpdate({ freqHz: num(e.target.value, 1) })} />
            </label>
          )}
          {comp.variant === 'seg7-switch' && (
            <div className="wb-field">
              <span>Hex output nibble (Q3..Q0)</span>
              <div className="wb-seg-grid">
                {Array.from({ length: 16 }, (_, n) => (
                  <button
                    key={n}
                    type="button"
                    className={`wb-mini-btn ${(p.segDigit ?? 0) === n ? 'on' : ''}`}
                    onClick={() => onUpdate({ segDigit: n })}
                  >
                    {n.toString(16).toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          )}
          {(comp.variant === 'sender-switch' || comp.variant === 'sender-button') && (
            <p className="wb-prop-note">
              {comp.variant === 'sender-switch'
                ? 'Switch to Run mode and click the sender on the canvas to toggle 0 / 1.'
                : 'Press and hold on the canvas to pulse logic HIGH (1).'}
            </p>
          )}
        </>
      )}

      {comp.kit === 'flipflop' && (
        <label className="wb-field">
          <span>Latch / Flip-Flop architecture</span>
          <select value={comp.variant} onChange={(e) => onChangeVariant(e.target.value, {})}>
            <option value="sr-latch">SR Latch (Async Set/Reset)</option>
            <option value="sr-gated">SR Gated Latch (EN-gated)</option>
            <option value="d-latch">D Latch (Transparent)</option>
            <option value="jk-latch">JK Latch (Level-enabled)</option>
            <option value="t-latch">T Latch (Level-enabled)</option>
            <option value="d-ff">D Flip-Flop (Rising Edge CLK)</option>
            <option value="t-ff">T Flip-Flop (Rising Edge CLK)</option>
            <option value="jk-ff">JK Flip-Flop (Rising Edge CLK)</option>
          </select>
        </label>
      )}

      {comp.kit === 'digital_msi' && (comp.variant === 'pla' || comp.variant === 'pal' || comp.variant === 'prom') && (
        <label className="wb-field">
          <span>8-entry Hex Truth Table (addr 0..7)</span>
          <input
            type="text"
            value={p.hexLut ?? (comp.variant === 'prom' ? '0,1,2,4,8,C,E,F' : '6,9,C,3,5,A,F,0')}
            maxLength={48}
            onChange={(e) => onUpdate({ hexLut: e.target.value })}
          />
        </label>
      )}

      {(rdD || rdA) && (
        <div className="wb-live-grid">
          <div>
            <span>Live status</span>
            <b className={rdA?.warning ? 'bad' : (rdD?.active || rdA?.active) ? 'ok' : ''}>
              {rdD?.statusText ?? rdA?.statusText}
            </b>
          </div>
          {rdD?.hexText !== undefined && (
            <div><span>Decoded value</span><b>{rdD.hexText}</b></div>
          )}
          {rdA?.vOut !== undefined && rdD?.hexText === undefined && (
            <div><span>Output level</span><b>{rdA.vOut.toFixed(2)} V</b></div>
          )}
          {rdA?.powerMw !== undefined && (
            <div><span>True power</span><b>{rdA.powerMw >= 1000 ? `${(rdA.powerMw / 1000).toFixed(2)} W` : `${rdA.powerMw.toFixed(1)} mW`}</b></div>
          )}
        </div>
      )}
    </>
  );
}
