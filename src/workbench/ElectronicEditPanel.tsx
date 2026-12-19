/* Rich numerical & physical stimulus editor for Sensors, Measurement/DAQ,
   Analog Electronics, and DC Machine components in the Edit Properties modal. */

import type { WBComp, WBCompProps, WBSolved } from './model';
import { DIGITAL_KITS } from './digitalData';
import { DigitalEditPanel } from './DigitalEditPanel';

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

export function ElectronicEditPanel({ comp, solved, onUpdate, onChangeVariant }: Props) {
  if (DIGITAL_KITS.includes(comp.kit)) {
    return <DigitalEditPanel comp={comp} solved={solved} onUpdate={onUpdate} onChangeVariant={onChangeVariant} />;
  }

  const p = comp.props;
  const rd = solved.analog[comp.id];

  return (
    <>
      {comp.kit === 'dc_supply' && (
        <>
          <label className="wb-field">
            <span>Supply topology</span>
            <select
              value={comp.variant}
              onChange={(e) => {
                const v = e.target.value;
                onChangeVariant(v, v === 'dual-rail' ? { dcV: 12, negV: -12 } : v === 'ac-func' ? { vpp: 10, freqHz: 1000 } : { dcV: 5 });
              }}
            >
              <option value="single-rail">Single DC Rail (+V / GND)</option>
              <option value="dual-rail">Dual Split Rail (+V / GND / −V)</option>
              <option value="ac-func">AC Signal / Function Generator</option>
            </select>
          </label>
          {comp.variant === 'ac-func' ? (
            <div className="wb-num-row">
              <label className="wb-field">
                <span>Amplitude (Vpp)</span>
                <input type="number" min={0.1} max={100} step={0.5} value={p.vpp ?? 10} onChange={(e) => onUpdate({ vpp: Math.max(0.1, num(e.target.value, 10)) })} />
              </label>
              <label className="wb-field">
                <span>Frequency (Hz)</span>
                <input type="number" min={1} max={1000000} step={10} value={p.freqHz ?? 1000} onChange={(e) => onUpdate({ freqHz: Math.max(1, num(e.target.value, 1000)) })} />
              </label>
            </div>
          ) : (
            <div className="wb-num-row">
              <label className="wb-field">
                <span>Positive rail +V (V)</span>
                <input type="number" min={0} max={400} step={0.5} value={p.dcV ?? (comp.variant === 'dual-rail' ? 12 : 5)} onChange={(e) => onUpdate({ dcV: num(e.target.value, 5) })} />
              </label>
              {comp.variant === 'dual-rail' && (
                <label className="wb-field">
                  <span>Negative rail −V (V)</span>
                  <input type="number" min={-400} max={0} step={0.5} value={p.negV ?? -12} onChange={(e) => onUpdate({ negV: num(e.target.value, -12) })} />
                </label>
              )}
            </div>
          )}
        </>
      )}

      {comp.kit === 'resistor' && (
        <>
          <div className="wb-num-row">
            <label className="wb-field">
              <span>Resistance (Ω)</span>
              <input type="number" min={1} max={10000000} step={10} value={p.resistance ?? 1000} onChange={(e) => onUpdate({ resistance: Math.max(1, num(e.target.value, 1000)) })} />
            </label>
            <label className="wb-field">
              <span>Power rating (W)</span>
              <input type="number" min={0.05} max={500} step={0.05} value={p.powerW ?? 0.25} onChange={(e) => onUpdate({ powerW: Math.max(0.05, num(e.target.value, 0.25)) })} />
            </label>
          </div>
          {(comp.variant === 'potentiometer' || comp.variant === 'trimmer' || comp.variant === 'divider') && (
            <label className="wb-field range">
              <span>Wiper tap <b>{p.positionPct ?? 50}%</b></span>
              <input type="range" min={0} max={100} step={1} value={p.positionPct ?? 50} onChange={(e) => onUpdate({ positionPct: num(e.target.value, 50) })} />
            </label>
          )}
        </>
      )}

      {comp.kit === 'capacitor' && (
        <>
          <label className="wb-field">
            <span>Dielectric type</span>
            <select value={comp.variant} onChange={(e) => onChangeVariant(e.target.value, {})}>
              <option value="ceramic">Ceramic (non-polarized)</option>
              <option value="electrolytic">Aluminum Electrolytic (polarized)</option>
              <option value="tantalum">Tantalum (low-ESR polarized)</option>
            </select>
          </label>
          <div className="wb-num-row">
            <label className="wb-field">
              <span>Capacitance (µF)</span>
              <input type="number" min={0.0001} max={100000} step={0.1} value={p.capUf ?? 0.1} onChange={(e) => onUpdate({ capUf: Math.max(0.0001, num(e.target.value, 0.1)) })} />
            </label>
            <label className="wb-field">
              <span>Voltage rating (V)</span>
              <input type="number" min={3} max={1000} step={1} value={p.dcV ?? 50} onChange={(e) => onUpdate({ dcV: Math.max(1, num(e.target.value, 50)) })} />
            </label>
          </div>
        </>
      )}

      {comp.kit === 'inductor' && (
        <label className="wb-field">
          <span>Inductance (mH)</span>
          <input type="number" min={0.001} max={50000} step={0.5} value={p.indMh ?? 10} onChange={(e) => onUpdate({ indMh: Math.max(0.001, num(e.target.value, 10)) })} />
        </label>
      )}

      {comp.kit === 'transformer' && (
        <>
          <label className="wb-field">
            <span>Winding topology</span>
            <select value={comp.variant} onChange={(e) => onChangeVariant(e.target.value, {})}>
              <option value="step-down">Standard 2-Winding (P1/P2 → S1/S2)</option>
              <option value="center-tap">Center-Tap Secondary (S1 / CT / S2)</option>
            </select>
          </label>
          <div className="wb-num-row">
            <label className="wb-field">
              <span>Turns ratio (Ns / Np)</span>
              <input type="number" min={0.01} max={50} step={0.05} value={p.ratio ?? 0.1} onChange={(e) => onUpdate({ ratio: Math.max(0.01, num(e.target.value, 0.1)) })} />
            </label>
            <label className="wb-field">
              <span>Rated secondary (A)</span>
              <input type="number" min={0.1} max={200} step={0.5} value={p.ratedA ?? 2} onChange={(e) => onUpdate({ ratedA: Math.max(0.1, num(e.target.value, 2)) })} />
            </label>
          </div>
        </>
      )}

      {(comp.kit === 'diode' || comp.kit === 'transistor') && (
        <>
          {comp.kit === 'diode' && comp.variant.startsWith('led') && (
            <label className="wb-field">
              <span>LED color</span>
              <select
                value={comp.variant}
                onChange={(e) => {
                  const v = e.target.value;
                  const vf = v === 'led-blue' || v === 'led-white' ? 3.1 : v === 'led-green' ? 2.2 : 2.0;
                  onChangeVariant(v, { zenerV: vf });
                }}
              >
                <option value="led-red">Red LED (2.0 V)</option>
                <option value="led-green">Green LED (2.2 V)</option>
                <option value="led-blue">Blue LED (3.1 V)</option>
                <option value="led-yellow">Yellow LED (2.1 V)</option>
                <option value="led-white">White LED (3.1 V)</option>
                <option value="led">Standard Indicator LED</option>
              </select>
            </label>
          )}
          <div className="wb-num-row">
            {comp.kit === 'diode' && (
              <label className="wb-field">
                <span>{comp.variant === 'zener' || comp.variant === 'tvs' ? 'Breakdown / Clamp (V)' : 'Forward drop Vf (V)'}</span>
                <input type="number" min={0.2} max={100} step={0.1} value={p.zenerV ?? (comp.variant.startsWith('led') ? 2.0 : 5.1)} onChange={(e) => onUpdate({ zenerV: Math.max(0.2, num(e.target.value, 5.1)) })} />
              </label>
            )}
            {comp.kit === 'transistor' && (
              <>
                {(comp.variant === 'npn' || comp.variant === 'pnp') ? (
                  <label className="wb-field">
                    <span>Current gain hFE (β)</span>
                    <input type="number" min={10} max={1000} step={10} value={p.betaGain ?? 150} onChange={(e) => onUpdate({ betaGain: Math.max(10, num(e.target.value, 150)) })} />
                  </label>
                ) : (
                  <label className="wb-field">
                    <span>Gate threshold Vth (V)</span>
                    <input type="number" min={0.5} max={12} step={0.1} value={p.vth ?? 2.0} onChange={(e) => onUpdate({ vth: Math.max(0.5, num(e.target.value, 2.0)) })} />
                  </label>
                )}
              </>
            )}
          </div>
        </>
      )}

      {comp.kit === 'bridge_rect' && (
        <label className="wb-field">
          <span>Max rectified current (A)</span>
          <input type="number" min={0.5} max={100} step={0.5} value={p.ratedA ?? 4} onChange={(e) => onUpdate({ ratedA: Math.max(0.5, num(e.target.value, 4)) })} />
        </label>
      )}

      {comp.kit === 'opamp' && (
        <>
          <label className="wb-field">
            <span>Op-Amp / Amplifier mode</span>
            <select value={comp.variant} onChange={(e) => onChangeVariant(e.target.value, {})}>
              <option value="inverting">Inverting Amplifier</option>
              <option value="non-inverting">Non-Inverting Amplifier</option>
              <option value="differential">Differential Amplifier</option>
              <option value="inamp">Instrumentation Amplifier (INA)</option>
              <option value="charge-amp">Charge Amplifier (Piezo)</option>
              <option value="integrator">Integrator</option>
              <option value="differentiator">Differentiator</option>
              <option value="comparator">Open-Loop Comparator</option>
              <option value="schmitt">Schmitt Trigger (Hysteresis)</option>
            </select>
          </label>
          <div className="wb-num-row">
            <label className="wb-field">
              <span>Closed-loop gain (Av)</span>
              <input type="number" min={0.1} max={10000} step={0.5} value={p.gain ?? 10} onChange={(e) => onUpdate({ gain: Math.max(0.1, num(e.target.value, 10)) })} />
            </label>
            <label className="wb-field">
              <span>Supply rails (±V)</span>
              <input type="number" min={3} max={36} step={1} value={p.dcV ?? 12} onChange={(e) => { const v = Math.max(3, num(e.target.value, 12)); onUpdate({ dcV: v, negV: comp.variant === 'schmitt' ? 0 : -v }); }} />
            </label>
          </div>
          <label className="wb-field">
            <span>Supply rail mode</span>
            <select value={p.idealRails === false ? 'wired' : 'ideal'} onChange={(e) => onUpdate({ idealRails: e.target.value === 'ideal' })}>
              <option value="ideal">Internal ±{p.dcV ?? 12} V rails (easy bench)</option>
              <option value="wired">Require wired V+ / V− supply pins</option>
            </select>
          </label>
        </>
      )}

      {comp.kit === 'filter_block' && (
        <div className="wb-num-row">
          <label className="wb-field">
            <span>Cutoff frequency fc (Hz)</span>
            <input type="number" min={0.5} max={500000} step={10} value={p.fcHz ?? 1000} onChange={(e) => onUpdate({ fcHz: Math.max(0.5, num(e.target.value, 1000)) })} />
          </label>
          <label className="wb-field">
            <span>Q factor / damping</span>
            <input type="number" min={0.2} max={50} step={0.1} value={p.qFactor ?? 0.707} onChange={(e) => onUpdate({ qFactor: Math.max(0.2, num(e.target.value, 0.707)) })} />
          </label>
        </div>
      )}

      {comp.kit === 'regulator' && (
        <>
          <label className="wb-field">
            <span>Regulator series</span>
            <select
              value={comp.variant}
              onChange={(e) => {
                const v = e.target.value;
                onChangeVariant(v, { regV: v === 'lm337' || v === '79xx' ? -5 : 5 });
              }}
            >
              <option value="lm317">LM317 Adjustable (+)</option>
              <option value="lm337">LM337 Adjustable (−)</option>
              <option value="78xx">78xx Fixed Positive (+5..+15 V)</option>
              <option value="79xx">79xx Fixed Negative (−5..−15 V)</option>
            </select>
          </label>
          {(comp.variant === '78xx' || comp.variant === '79xx') ? (
            <div className="wb-preset-row">
              {(comp.variant === '79xx' ? [-5, -9, -12, -15] : [5, 9, 12, 15]).map((v) => (
                <button key={v} type="button" className={`wb-mini-btn ${(p.regV ?? (comp.variant === '79xx' ? -5 : 5)) === v ? 'on' : ''}`} onClick={() => onUpdate({ regV: v })}>
                  {comp.variant === '79xx' ? `79${String(Math.abs(v)).padStart(2, '0')} (${v}V)` : `78${String(v).padStart(2, '0')} (+${v}V)`}
                </button>
              ))}
            </div>
          ) : (
            <label className="wb-field">
              <span>Target output voltage (V)</span>
              <input type="number" min={-37} max={37} step={0.1} value={p.regV ?? (comp.variant === 'lm337' ? -5 : 5)} onChange={(e) => onUpdate({ regV: num(e.target.value, 5) })} />
            </label>
          )}
        </>
      )}

      {comp.kit === 'cond_block' && (
        <>
          {(comp.variant === 'isolator' || comp.variant === 'i2v' || comp.variant === 'v2i' || comp.variant === 'demodulator') && (
            <label className="wb-field">
              <span>{comp.variant === 'v2i' ? 'Full-scale span (V)' : comp.variant === 'i2v' ? 'Transimpedance (V/A · Ω)' : 'Transfer gain'}</span>
              <input type="number" min={0.01} max={10000} step={0.5} value={p.gain ?? 1} onChange={(e) => onUpdate({ gain: Math.max(0.01, num(e.target.value, 1)) })} />
            </label>
          )}
          {comp.variant === 'mux' && (
            <label className="wb-field">
              <span>Active input channel</span>
              <select value={String(p.muxCh ?? 0)} onChange={(e) => onUpdate({ muxCh: Number(e.target.value) })}>
                {[0, 1, 2, 3].map((ch) => <option key={ch} value={ch}>Channel I{ch}</option>)}
              </select>
            </label>
          )}
          {comp.variant === 'sample-hold' && (
            <button type="button" className="wb-btn primary-wide" onClick={() => onUpdate({ holdMode: !p.holdMode, holdV: rd?.vIn ?? p.holdV ?? 0 })}>
              {p.holdMode ? 'Switch to TRACK mode' : `HOLD current input (${(rd?.vIn ?? 0).toFixed(2)} V)`}
            </button>
          )}
          {comp.variant === 'oscillator' && (
            <div className="wb-num-row">
              <label className="wb-field">
                <span>Frequency (Hz)</span>
                <input type="number" min={1} max={100000} step={10} value={p.freqHz ?? 1000} onChange={(e) => onUpdate({ freqHz: Math.max(1, num(e.target.value, 1000)) })} />
              </label>
              <label className="wb-field">
                <span>Output (Vpp)</span>
                <input type="number" min={0.5} max={24} step={0.5} value={p.vpp ?? 10} onChange={(e) => onUpdate({ vpp: Math.max(0.5, num(e.target.value, 10)) })} />
              </label>
            </div>
          )}
          {comp.variant === 'ov-oc-guard' && (
            <div className="wb-num-row">
              <label className="wb-field">
                <span>Trip threshold (V)</span>
                <input type="number" min={1} max={250} step={0.5} value={p.regV ?? 24} onChange={(e) => onUpdate({ regV: Math.max(1, num(e.target.value, 24)) })} />
              </label>
              <label className="wb-field">
                <span>Max current (A)</span>
                <input type="number" min={0.1} max={100} step={0.1} value={p.ratedA ?? 2} onChange={(e) => onUpdate({ ratedA: Math.max(0.1, num(e.target.value, 2)) })} />
              </label>
            </div>
          )}
        </>
      )}

      {comp.kit === 'sensor' && (
        <>
          {(comp.variant === 'thermistor-ntc' || comp.variant === 'thermistor-ptc' || comp.variant === 'ph-electrode') && (
            <label className="wb-field range">
              <span>Temperature <b>{p.tempC ?? 25} °C</b></span>
              <input type="range" min={-40} max={150} step={1} value={p.tempC ?? 25} onChange={(e) => onUpdate({ tempC: num(e.target.value, 25) })} />
            </label>
          )}
          {(comp.variant === 'ldr' || comp.variant === 'pmt') && (
            <label className="wb-field range">
              <span>Illumination <b>{p.lightLux ?? 500} lux</b></span>
              <input type="range" min={1} max={2000} step={10} value={p.lightLux ?? 500} onChange={(e) => onUpdate({ lightLux: num(e.target.value, 500) })} />
            </label>
          )}
          {comp.variant === 'potentiometer' && (
            <label className="wb-field range">
              <span>Shaft position <b>{p.positionPct ?? 50}%</b></span>
              <input type="range" min={0} max={100} step={1} value={p.positionPct ?? 50} onChange={(e) => onUpdate({ positionPct: num(e.target.value, 50) })} />
            </label>
          )}
          {comp.variant === 'lvdt' && (
            <label className="wb-field range">
              <span>Core displacement <b>{(p.dispMm ?? 2.5).toFixed(1)} mm</b></span>
              <input type="range" min={-10} max={10} step={0.2} value={p.dispMm ?? 2.5} onChange={(e) => onUpdate({ dispMm: num(e.target.value, 2.5) })} />
            </label>
          )}
          {comp.variant === 'accelerometer' && (
            <label className="wb-field range">
              <span>Acceleration axis <b>{(p.accelG ?? 1.0).toFixed(2)} g</b></span>
              <input type="range" min={-5} max={5} step={0.1} value={p.accelG ?? 1.0} onChange={(e) => onUpdate({ accelG: num(e.target.value, 1.0) })} />
            </label>
          )}
          {comp.variant === 'ph-electrode' && (
            <label className="wb-field range">
              <span>Solution pH <b>{(p.phVal ?? 7.0).toFixed(1)}</b></span>
              <input type="range" min={0} max={14} step={0.1} value={p.phVal ?? 7.0} onChange={(e) => onUpdate({ phVal: num(e.target.value, 7.0) })} />
            </label>
          )}
          {comp.variant === 'pmt' && (
            <label className="wb-field">
              <span>Dynode HV Bias (V)</span>
              <input type="number" min={200} max={1500} step={50} value={p.hvV ?? 800} onChange={(e) => onUpdate({ hvV: num(e.target.value, 800) })} />
            </label>
          )}
          {comp.variant === 'shutoff-valve' && (
            <button type="button" className="wb-btn primary-wide" onClick={() => onUpdate({ valveOpen: comp.props.valveOpen === false })}>
              {comp.props.valveOpen === false ? 'Open shut-off valve' : 'Close shut-off valve (isolate)'}
            </button>
          )}
          {(comp.variant === 'sensor-nut' || comp.variant === 'sensor-nipple' || comp.variant === 'sensor-plug' || comp.variant === 'protective-cover') && (
            <label className="wb-field">
              <span>Process fitting specification</span>
              <input type="text" value={p.threadSpec ?? 'G1/2 · SS316'} maxLength={32} onChange={(e) => onUpdate({ threadSpec: e.target.value })} />
            </label>
          )}
        </>
      )}

      {comp.kit === 'daq_block' && (
        <>
          <div className="wb-num-row">
            <label className="wb-field">
              <span>Reference Vref (V)</span>
              <input type="number" min={1} max={100} step={0.5} value={p.vref ?? 5} onChange={(e) => onUpdate({ vref: Math.max(0.5, num(e.target.value, 5)) })} />
            </label>
            {(comp.variant === 'adc' || comp.variant === 'dac' || comp.variant === 'mcu') && (
              <label className="wb-field">
                <span>Resolution (bits)</span>
                <input type="number" min={4} max={24} step={2} value={p.bits ?? 12} onChange={(e) => onUpdate({ bits: Math.max(4, Math.min(24, num(e.target.value, 12))) })} />
              </label>
            )}
          </div>
          {comp.variant === 'dac' && (
            <label className="wb-field range">
              <span>DAC input code <b>{p.dacCode ?? 2048}</b></span>
              <input type="range" min={0} max={(1 << (p.bits ?? 12)) - 1} step={1} value={p.dacCode ?? 2048} onChange={(e) => onUpdate({ dacCode: num(e.target.value, 2048) })} />
            </label>
          )}
        </>
      )}

      {comp.kit === 'dc_machine' && (
        <>
          <label className="wb-field">
            <span>DC machine excitation</span>
            <select value={comp.variant} onChange={(e) => onChangeVariant(e.target.value, {})}>
              <option value="shunt">DC Shunt Machine</option>
              <option value="series">DC Series Machine</option>
              <option value="compound">DC Compound Machine</option>
              <option value="separately-excited">Separately Excited DC</option>
            </select>
          </label>
          <div className="wb-num-row">
            <label className="wb-field">
              <span>Rated armature (V)</span>
              <input type="number" min={12} max={600} step={6} value={p.dcV ?? 220} onChange={(e) => onUpdate({ dcV: Math.max(12, num(e.target.value, 220)) })} />
            </label>
            <label className="wb-field">
              <span>Rated speed (RPM)</span>
              <input type="number" min={300} max={6000} step={50} value={p.ratedRpm ?? 1500} onChange={(e) => onUpdate({ ratedRpm: Math.max(300, num(e.target.value, 1500)) })} />
            </label>
          </div>
          <div className="wb-num-row">
            <label className="wb-field">
              <span>Armature Ra (Ω)</span>
              <input type="number" min={0.05} max={50} step={0.1} value={p.raOhm ?? 1.2} onChange={(e) => onUpdate({ raOhm: Math.max(0.05, num(e.target.value, 1.2)) })} />
            </label>
            <label className="wb-field">
              <span>Field Rf (Ω)</span>
              <input type="number" min={0.1} max={1000} step={1} value={p.rfOhm ?? 180} onChange={(e) => onUpdate({ rfOhm: Math.max(0.1, num(e.target.value, 180)) })} />
            </label>
          </div>
        </>
      )}

      {comp.kit === 'dc_part' && (
        <div className="wb-num-row">
          {(comp.variant === 'field-winding' || comp.variant === 'armature-winding') && (
            <label className="wb-field">
              <span>Winding resistance (Ω)</span>
              <input
                type="number"
                min={0.05}
                max={1000}
                step={0.1}
                value={comp.variant === 'field-winding' ? p.rfOhm ?? 180 : p.raOhm ?? 1.2}
                onChange={(e) => {
                  const v = Math.max(0.05, num(e.target.value, 1.2));
                  onUpdate(comp.variant === 'field-winding' ? { rfOhm: v } : { raOhm: v });
                }}
              />
            </label>
          )}
          <label className="wb-field">
            <span>Rated flux / current</span>
            <input type="number" min={0.001} max={500} step={0.005} value={p.fluxWb ?? p.ratedA ?? 25} onChange={(e) => onUpdate(p.fluxWb !== undefined ? { fluxWb: num(e.target.value, 0.018) } : { ratedA: num(e.target.value, 25) })} />
          </label>
        </div>
      )}

      {rd && (
        <div className="wb-live-grid">
          <div><span>Live status</span><b className={rd.warning ? 'bad' : rd.active ? 'ok' : ''}>{rd.statusText}</b></div>
          {rd.vOut !== undefined && <div><span>Output level</span><b>{rd.vOut.toFixed(2)} V</b></div>}
        </div>
      )}
    </>
  );
}
