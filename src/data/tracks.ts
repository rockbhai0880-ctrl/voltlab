/* Learning tracks: seven engineering sections, each split into beginner / intermediate / advanced.
   Circuits are tagged by FUNCTION (e.g. #amplifier, #filter, #adc, #counter, #pid) so one part or
   circuit can appear in more than one section and still link to the same detail page. */

export type TrackKey = 'sensors' | 'measurement' | 'dcm' | 'analog' | 'combinational' | 'sequential' | 'plc' | 'power';
export type LevelKey = 'beginner' | 'intermediate' | 'advanced';

export interface TrackCircuit {
  id: string;
  title: string;
  section: TrackKey;
  level: LevelKey;
  /** Example kind passed to the studio (existing motor examples keep their kind, new ones start with trk-). */
  kind: string;
  short: string;
  principle: string;
  watch: string[];
  topics: string[];
  fnTags: string[];
  spec: string;
}

export interface TrackSection {
  key: TrackKey;
  title: string;
  shortTitle: string;
  eyebrow: string;
  description: string;
  accent: string;
  crossNote: string;
  levels: Record<LevelKey, { topics: string[] }>;
}

export const LEVELS: { key: LevelKey; label: string; hint: string }[] = [
  { key: 'beginner', label: 'Beginner', hint: 'Core ideas, symbols and first circuits' },
  { key: 'intermediate', label: 'Intermediate', hint: 'Real building blocks and analysis' },
  { key: 'advanced', label: 'Advanced', hint: 'Design, limits and complete systems' },
];

export const TRACK_SECTIONS: TrackSection[] = [
  {
    key: 'sensors',
    title: 'Sensors & Signal Conditioning',
    shortTitle: 'Sensors',
    eyebrow: 'Section 1 · Physical quantity → clean signal',
    description: 'Turn temperature, light, position and acceleration into a voltage or current a circuit can use. Then amplify, filter, isolate and multiplex it.',
    accent: '#2dd4bf',
    crossNote: 'Shares amplifiers and filters with Analog Electronics. Look for #amplifier, #filter and #instrumentation-amp.',
    levels: {
      beginner: { topics: ['Sensor concept: physical quantity → electrical signal', 'Basic amplification with op-amps (inverting / non-inverting)', 'Simple RC filtering and voltage dividers'] },
      intermediate: { topics: ['Instrumentation amplifier: high CMRR, high input impedance', 'Anti-aliasing low-pass filter', 'Single-ended vs differential amplification', 'ADC drive and input loading'] },
      advanced: { topics: ['Calibration and drift compensation', 'Isolation amplification (galvanic barrier)', 'Multi-sensor multiplexing', 'Digital signal conditioning / mid-end DSP', 'Noise analysis and error budget'] },
    },
  },
  {
    key: 'measurement',
    title: 'Measurement & Instrumentation',
    shortTitle: 'Measurement',
    eyebrow: 'Section 2 · Sensor → conditioning → readout',
    description: 'The method that runs through every other section: choose units, bound the error, pick ADC resolution and sampling rate, and close the loop with SCADA and PID.',
    accent: '#38bdf8',
    crossNote: 'Runs through all sections as a method. Look for #measurement, #adc, #dac, #daq, #scada and #pid.',
    levels: {
      beginner: { topics: ['Measurement chain: sensor → conditioning → readout', 'Units, standards and instrument loading', 'Error types: random vs systematic'] },
      intermediate: { topics: ['ADC resolution and sampling-rate selection', 'DAC output and reconstruction', 'Data acquisition system composition', 'Calibration methods: zero, span, linearity'] },
      advanced: { topics: ['SCADA / communication integration', 'PID closed-loop control instrumentation', 'Uncertainty analysis', 'Multi-variable measurement systems'] },
    },
  },
  {
    key: 'dcm',
    title: 'DC Machines',
    shortTitle: 'DC Machines',
    eyebrow: 'Section 3 · Stator, rotor and torque',
    description: 'From yoke, poles and commutator to back EMF, speed control, closed-loop drives and regenerative braking.',
    accent: '#f472b6',
    crossNote: 'Uses motor starters from the PLC and relay tracks. Look for #dc-machine, #motor-start, #speed-control, #drive and #braking.',
    levels: {
      beginner: { topics: ['Stator, rotor, yoke, poles, armature windings, commutator and brushes', 'Function of each part', 'Basic motor start/stop and field supply'] },
      intermediate: { topics: ['Motoring and generating: current-carrying conductor in a magnetic field', 'Back EMF, torque and speed relationships', 'Lap and wave windings', 'Armature voltage and field-weakening speed control'] },
      advanced: { topics: ['Commutation analysis and armature reaction', 'Losses and efficiency', 'Brushless excitation', 'Four-quadrant operation and regenerative braking'] },
    },
  },
  {
    key: 'analog',
    title: 'Analog Electronics',
    shortTitle: 'Analog',
    eyebrow: 'Section 4 · Devices → amplifiers → systems',
    description: 'Semiconductor basics, diode and transistor circuits, negative feedback, op-amp building blocks, oscillators, power amplifiers and regulators.',
    accent: '#fb923c',
    crossNote: 'Overlaps Sensors & Signal Conditioning at amplifier and filter level. Look for #amplifier, #filter, #op-amp, #feedback and #regulator.',
    levels: {
      beginner: { topics: ['Semiconductor fundamentals', 'Diode characteristics and models', 'BJT / MOSFET operating regions', 'Common-emitter amplifier composition and Q-point'] },
      intermediate: { topics: ['Negative feedback amplifier types and determination', 'Op-amp ideal model: virtual short / virtual open', 'Inverting, non-inverting, summing and differential circuits', 'First-order active low-pass / high-pass filters'] },
      advanced: { topics: ['Frequency response and Bode plots', 'Multi-stage amplifier frequency characteristics', 'Deep negative feedback estimation', 'Sine wave oscillators: Wien bridge, LC three-point', 'Class AB complementary push-pull power amplifiers', 'Integrated three-terminal regulators'] },
    },
  },
  {
    key: 'combinational',
    title: 'Digital Combinational Circuits',
    shortTitle: 'Combinational',
    eyebrow: 'Section 5 · Output depends on present inputs',
    description: 'Logic gates, Boolean algebra, Karnaugh maps and MSI blocks: adders, multiplexers, comparators, encoders and decoders, up to carry-lookahead and 32-bit cascading.',
    accent: '#a78bfa',
    crossNote: 'Overlaps PLC at the logic-control level. Look for #logic-gate, #boolean, #adder, #mux and #comparator.',
    levels: {
      beginner: { topics: ['Logic gate symbols and truth tables: AND, OR, NOT, NAND, NOR, XOR', 'Boolean algebra basics', 'Truth table → Boolean expression'] },
      intermediate: { topics: ['Karnaugh map simplification', 'Sum-of-products implementation', 'Multiplexers and demultiplexers', 'Comparators, encoders and decoders'] },
      advanced: { topics: ['Propagation delay and critical path', 'Carry-lookahead adders', 'Combinational logic optimization', 'Multi-bit cascading'] },
    },
  },
  {
    key: 'sequential',
    title: 'Digital Sequential Circuits',
    shortTitle: 'Sequential',
    eyebrow: 'Section 6 · Output depends on state and memory',
    description: 'Latches, flip-flops, registers, counters and finite state machines, then timing analysis, clock-domain crossing and synchronous systems.',
    accent: '#facc15',
    crossNote: 'Overlaps PLC at the logic-control level. Look for #latch, #flip-flop, #register, #counter and #fsm.',
    levels: {
      beginner: { topics: ['SR latch with cross-coupled NOR gates', 'Concept of state and memory', 'Level-sensitive vs edge-sensitive devices'] },
      intermediate: { topics: ['D flip-flop and JK flip-flop', 'Registers: SISO, SIPO, PISO', 'Asynchronous and synchronous counters', 'State transition tables'] },
      advanced: { topics: ['Finite state machine (FSM) design', 'Timing analysis: setup and hold time', 'Clock domain crossing', 'Synchronous vs asynchronous sequential systems'] },
    },
  },
  {
    key: 'plc',
    title: 'PLC & Automation',
    shortTitle: 'PLC',
    eyebrow: 'Section 7 · Scan, ladder, timers, PID and networks',
    description: 'PLC hardware and the cyclic scan, ladder basics, timers and counters, motor starters, then PID, motion, high-speed counters and networked PLC coordination.',
    accent: '#ff7a1a',
    crossNote: 'Overlaps combinational and sequential logic at the control level. Look for #plc, #ladder, #timer, #pid, #motion and #network.',
    levels: {
      beginner: { topics: ['PLC hardware: CPU, DI, DO, AI, AO, power supply', 'Cyclic scan: input sampling → program execution → output refresh', 'Ladder diagram basics', 'Normally open and normally closed contacts'] },
      intermediate: { topics: ['On-delay, off-delay and retentive timers', 'Counters and comparison instructions', 'Bit logic instructions', 'Subroutines and modular programming'] },
      advanced: { topics: ['PID control instructions', 'Motion control: axis configuration, absolute / relative positioning', 'High-speed counters', 'Communication: PROFINET / Ethernet', 'SFC sequential function chart and structured text'] },
    },
  },
  {
    key: 'power',
    title: 'Power Supplies',
    shortTitle: 'Power',
    eyebrow: 'Section 8 · AC and DC → clean regulated rails',
    description: 'Series (linear) supplies, switched-mode supplies and IC-based supplies, each from simple to complex: from zener + pass transistor to flyback isolation and multi-rail bench supplies.',
    accent: '#4ade80',
    crossNote: 'Uses rectifiers, filters, regulators and feedback from Analog Electronics. Look for #power-supply, #regulator, #rectifier, #smps, #linear-supply and #ic-supply.',
    levels: {
      beginner: { topics: ['Linear supply chain: transformer → rectifier → filter → regulator', 'Zener reference and emitter-follower series pass', 'Switching converter blocks: switch, inductor, diode, capacitor', 'Three-terminal fixed IC regulators 78xx / 79xx'] },
      intermediate: { topics: ['Series-pass error amplifier, reference and feedback divider', 'Buck and boost duty cycle, ripple and efficiency', 'Adjustable IC regulator LM317 and protection', 'Dropout, line regulation and load regulation'] },
      advanced: { topics: ['Lab bench supply with current limit and foldback', 'Isolated flyback SMPS and safety barriers', 'Multi-rail supplies and sequencing', 'Thermal design, EMI and loop stability'] },
    },
  },
];

export const TRACK_CIRCUITS: TrackCircuit[] = [
  /* ------------------------------ SENSORS ------------------------------ */
  {
    id: 'sen-b1', section: 'sensors', level: 'beginner', kind: 'trk-sen-divider',
    title: 'Thermistor Voltage Divider',
    spec: '5 V DC · NTC 10 kΩ · β 3950',
    short: 'An NTC thermistor and a fixed resistor turn temperature into a readable voltage.',
    principle: 'The NTC thermistor sits in the top leg of a divider and a fixed 10 kΩ resistor in the bottom leg. As temperature rises, the NTC resistance falls, so the midpoint voltage rises. The ADC reads that midpoint.',
    watch: ['Warm the NTC and watch the midpoint voltage climb.', 'At 25 °C the divider is about half of the supply.', 'A divider is not linear over a wide temperature range.'],
    topics: ['Sensor concept', 'Voltage divider'], fnTags: ['sensor', 'divider', 'thermistor'],
  },
  {
    id: 'sen-b2', section: 'sensors', level: 'beginner', kind: 'trk-sen-tia',
    title: 'Photodiode Transimpedance Amplifier (Basic)',
    spec: '5 V DC · light sensor · I → V',
    short: 'A light-dependent current is converted to a voltage by a transimpedance stage.',
    principle: 'The photodetector feeds a small current into the virtual-earth input of an I-to-V converter. The feedback resistor sets the output voltage per microamp. More light means more current and a higher output.',
    watch: ['Change the light level and watch the converter output move.', 'The input node stays near 0 V (virtual ground).', 'Keep the feedback resistor large for small photocurrents.'],
    topics: ['Sensor concept', 'Basic amplification'], fnTags: ['sensor', 'transimpedance', 'amplifier', 'op-amp'],
  },
  {
    id: 'sen-b3', section: 'sensors', level: 'beginner', kind: 'trk-sen-ldr-led',
    title: 'Light-Controlled LED (LDR Comparator)',
    spec: '5 V DC · LDR + 10 kΩ divider · comparator · LED',
    short: 'An LDR divider and a comparator switch an LED on when the light level crosses a set point.',
    principle: 'The LDR forms the top leg of a divider with a 10 kΩ resistor. Bright light lowers the LDR resistance and raises the divider voltage. The comparator compares that voltage with the wiper of a threshold pot. When light is above the set point, the comparator output goes high and lights the LED.',
    watch: ['Open the Environment panel and lower the light to 5 lux. The LED turns off.', 'Turn the threshold pot to change the switching point.', 'A comparator has no feedback, so the output snaps between the rails.'],
    topics: ['Sensor concept', 'Voltage divider', 'Comparator threshold'], fnTags: ['sensor', 'ldr', 'comparator', 'threshold', 'led'],
  },
  {
    id: 'sen-i1', section: 'sensors', level: 'intermediate', kind: 'trk-sen-bridge',
    title: 'Bridge Sensor + Instrumentation Amplifier',
    spec: '±12 V · 10 mV bridge · gain 100',
    short: 'A four-resistor bridge feeds a high-CMRR instrumentation amplifier.',
    principle: 'The bridge converts a small resistance change into a differential voltage. The instrumentation amplifier subtracts the two bridge outputs, rejects the common-mode voltage and amplifies the difference to a level the ADC can read.',
    watch: ['Bridge offset is rejected because only the difference is amplified.', 'CMRR and input impedance are both high.', 'Gain sets the full-scale output: 10 mV × 100 = 1 V.'],
    topics: ['Instrumentation amplifier', 'Differential amplification', 'ADC drive'], fnTags: ['sensor', 'bridge', 'instrumentation-amp', 'amplifier'],
  },
  {
    id: 'sen-i2', section: 'sensors', level: 'intermediate', kind: 'trk-sen-aa',
    title: 'Active Anti-Aliasing Filter',
    spec: 'AC source · low-pass fc 1 kHz · 12-bit ADC',
    short: 'A low-pass filter removes high-frequency content before the ADC samples it.',
    principle: 'The active low-pass block passes signals below the cut-off and attenuates above it. With fc at 1 kHz and sampling above 2 kHz, high-frequency noise cannot fold back into the measured band.',
    watch: ['Raise the signal frequency and watch the output fall.', 'The cut-off must stay below half the sampling rate.', 'An active filter buffers the ADC input.'],
    topics: ['Anti-aliasing low-pass filter', 'ADC drive'], fnTags: ['sensor', 'filter', 'anti-aliasing', 'adc'],
  },
  {
    id: 'sen-i3', section: 'sensors', level: 'intermediate', kind: 'trk-sen-pga',
    title: 'Programmable Gain Amplifier',
    spec: '5 V DC · non-inverting · gain 1–100',
    short: 'An op-amp gain stage scaled by a control voltage or DAC to match the ADC range.',
    principle: 'The sensor signal enters a non-inverting amplifier. Changing the division ratio (or DAC code) changes the gain so weak and strong signals both use the full ADC range.',
    watch: ['Low gain protects the ADC from strong sensors.', 'High gain resolves millivolt signals.', 'The ADC should read about 80–90 % full scale at maximum input.'],
    topics: ['Single-ended amplification', 'ADC drive'], fnTags: ['sensor', 'amplifier', 'pga', 'op-amp'],
  },
  {
    id: 'sen-a1', section: 'sensors', level: 'advanced', kind: 'trk-sen-iso',
    title: 'Isolated Sensor Front-End',
    spec: '5 V DC field side · 2500 Vrms barrier',
    short: 'Galvanic isolation blocks ground loops and protects the controller from field voltage.',
    principle: 'The sensor and its conditioning sit on the field side. An isolation amplifier transfers the signal across the barrier while ground potentials on the two sides stay independent.',
    watch: ['Ground loops break at the isolation barrier.', 'The ADC side never sees the field common-mode voltage.', 'Isolation amplifiers add offset error that must be calibrated out.'],
    topics: ['Isolation amplification', 'Noise analysis'], fnTags: ['sensor', 'isolation', 'amplifier'],
  },
  {
    id: 'sen-a2', section: 'sensors', level: 'advanced', kind: 'trk-sen-mux',
    title: 'Multi-Channel Multiplexed Acquisition',
    spec: '5 V DC · 4:1 analog mux · 12-bit ADC',
    short: 'Several sensors share one ADC through an analog multiplexer.',
    principle: 'The multiplexer connects one of four inputs to the shared output. A controller steps the channel select lines and starts one ADC conversion per channel.',
    watch: ['Only one channel is connected at any time.', 'The mux needs settling time after each switch.', 'Each sensor must stay within the ADC input range.'],
    topics: ['Multi-sensor multiplexing', 'Digital signal conditioning'], fnTags: ['sensor', 'mux', 'adc', 'daq'],
  },
  {
    id: 'sen-a3', section: 'sensors', level: 'advanced', kind: 'trk-sen-cal',
    title: 'Closed-Loop Calibration',
    spec: '5 V DC · DAC trim · drift compensation',
    short: 'A DAC trims the sensor front-end until the measured value matches a reference.',
    principle: 'The conditioned reading is digitised and compared with a known reference. The controller drives a DAC to trim gain or offset, so drift from temperature and ageing is corrected automatically.',
    watch: ['Run the loop and watch the reading settle on the reference.', 'Calibration removes zero and span error separately.', 'The trim range must cover the expected drift window.'],
    topics: ['Calibration and drift compensation', 'Multi-sensor multiplexing'], fnTags: ['sensor', 'calibration', 'dac', 'feedback'],
  },

  /* ---------------------------- MEASUREMENT ---------------------------- */
  {
    id: 'mea-b1', section: 'measurement', level: 'beginner', kind: 'trk-mea-volt',
    title: 'Simple Voltage Measurement',
    spec: '5 V DC · 12-bit ADC · digital readout',
    short: 'Measure a divider voltage with a digital readout and understand the measurement chain.',
    principle: 'A source drives a resistive divider. The digital readout measures the divider output (sensor → conditioning → readout) and shows the value the ADC would report.',
    watch: ['The voltmeter loads the circuit slightly.', 'Change the divider to change the reading.', 'Every reading has resolution and error.'],
    topics: ['Measurement chain concept', 'Units and standards', 'Error types'], fnTags: ['measurement', 'readout', 'adc'],
  },
  {
    id: 'mea-b2', section: 'measurement', level: 'beginner', kind: 'trk-mea-meter',
    title: 'Analog Meter Reading',
    spec: '5 V DC · 10 kΩ pot · moving-coil scale',
    short: 'Read a moving-coil meter across a potentiometer and learn scale resolution.',
    principle: 'The potentiometer sets a DC voltage between 0 V and the supply. The analog meter displays it as needle position and numeric value. Reading error depends on parallax and scale resolution.',
    watch: ['Turn the pot and follow the needle.', 'Half division is the practical reading limit.', 'The meter draws a small current from the source.'],
    topics: ['Units and standards', 'Error types'], fnTags: ['measurement', 'meter', 'readout'],
  },
  {
    id: 'mea-i1', section: 'measurement', level: 'intermediate', kind: 'trk-mea-adc',
    title: 'ADC Interface',
    spec: '5 V DC · 12-bit SAR ADC · 100 kSPS',
    short: 'Connect an analog sensor signal to a 12-bit ADC and set its reference.',
    principle: 'The ADC compares its input against VREF. A 12-bit code is the ratio of input to VREF multiplied by 4095. One LSB is VREF / 4096.',
    watch: ['Inputs above VREF clip at code 4095.', 'Resolution improves with a lower VREF range.', 'The ADC needs a low-impedance input drive.'],
    topics: ['ADC resolution and sampling rate selection', 'Calibration methods'], fnTags: ['measurement', 'adc', 'daq'],
  },
  {
    id: 'mea-i2', section: 'measurement', level: 'intermediate', kind: 'trk-mea-sh',
    title: 'Sample-and-Hold',
    spec: 'AC source · S/H block · 12-bit ADC',
    short: 'A sample-and-hold captures a changing voltage so the ADC can convert it accurately.',
    principle: 'The sample-and-hold tracks the input, then freezes it on command. The ADC converts the frozen value while the input keeps changing, so conversion time does not add error.',
    watch: ['Hold stores the last tracked voltage.', 'Hold-capacitor droop is the main error.', 'S/H is mandatory for fast changing signals.'],
    topics: ['Data acquisition system composition', 'ADC interface'], fnTags: ['measurement', 'sample-hold', 'adc', 'daq'],
  },
  {
    id: 'mea-i3', section: 'measurement', level: 'intermediate', kind: 'trk-mea-mux',
    title: 'Multiplexed Acquisition',
    spec: '5 V DC · 4:1 mux · 12-bit ADC',
    short: 'Scan several channels through one ADC and one sample-and-hold.',
    principle: 'Two sensors and further channels feed an analog multiplexer. The controller selects one channel, waits for settling, then triggers the ADC. The scan list sets the effective sample rate per channel.',
    watch: ['Total sample rate is shared between channels.', 'Settling and crosstalk limit channel count.', 'Log each channel with its own calibration.'],
    topics: ['Data acquisition system composition', 'ADC resolution and sampling rate selection'], fnTags: ['measurement', 'mux', 'adc', 'daq'],
  },
  {
    id: 'mea-a1', section: 'measurement', level: 'advanced', kind: 'trk-mea-loop',
    title: 'Complete Acquisition + Control Loop',
    spec: '±12 V · sensor → ADC → MCU → DAC → actuator',
    short: 'A full measurement chain closes the loop: sensor, conditioning, ADC, controller, DAC and actuator.',
    principle: 'The sensor signal is amplified, digitised and read by the controller. The controller runs a PID law and writes a DAC value to drive the actuator. The next sample shows the effect of that action.',
    watch: ['Follow one value through every block.', 'Loop delay comes from filter, sample time and actuator.', 'Uncertainty in the sensor limits control quality.'],
    topics: ['PID closed-loop control instrumentation', 'Uncertainty analysis', 'SCADA / communication integration'], fnTags: ['measurement', 'pid', 'dac', 'adc', 'daq'],
  },
  {
    id: 'mea-a2', section: 'measurement', level: 'advanced', kind: 'trk-mea-net',
    title: 'Networked Measurement Nodes',
    spec: '5 V DC · ADC → MCU → SCADA / Modbus',
    short: 'Field nodes digitise measurements, then publish them to a SCADA or telemetry master.',
    principle: 'A remote node samples its sensor, conditions the value and sends it over a fieldbus or Ethernet to SCADA. The master time-stamps the value and raises alarms on limit violations.',
    watch: ['Each node has a unique address.', 'Network delay adds to the loop uncertainty.', 'Alarms must be latched until acknowledged.'],
    topics: ['SCADA / communication integration', 'Multi-variable measurement systems'], fnTags: ['measurement', 'scada', 'network', 'daq'],
  },

  /* ----------------------------- DC MACHINES ---------------------------- */
  {
    id: 'dcm-b1', section: 'dcm', level: 'beginner', kind: 'dol',
    title: 'DC Motor Basic Start / Stop',
    spec: '400 V · DOL starter (DC board principle)',
    short: 'Start and stop a motor with a latch, overload protection and a stop button.',
    principle: 'Press START: the contactor seals in through its 13–14 auxiliary contact. STOP or an overload trip breaks the circuit and the coil drops out. The same push-button logic starts a DC motor through its contactor.',
    watch: ['STOP must be pressed before a restart after a trip.', 'The holding contact keeps the coil on after START is released.', 'E-STOP removes power at once.'],
    topics: ['Stator / rotor / yoke / poles identification', 'Commutator and brushes', 'Basic motor start/stop'], fnTags: ['dc-machine', 'motor-start', 'ladder', 'plc'],
  },
  {
    id: 'dcm-b2', section: 'dcm', level: 'beginner', kind: 'trk-dcm-field',
    title: 'Field Winding Power Supply',
    spec: '220 V DC · shunt field F1–F2 · 180 Ω',
    short: 'Energise the field winding of a separately excited DC machine and watch it build flux.',
    principle: 'A DC supply connects to F1 and F2 of the shunt field. Field current sets the magnetic flux. The armature supply is separate, as in a separately excited machine.',
    watch: ['The field must be on before the armature is loaded.', 'Losing the field removes the flux and the machine can overspeed.', 'Field current is small: V / Rf.'],
    topics: ['Field winding function', 'Poles and yoke', 'Field supply'], fnTags: ['dc-machine', 'field', 'dc-supply'],
  },
  {
    id: 'dcm-i1', section: 'dcm', level: 'intermediate', kind: 'trk-dcm-fieldspeed',
    title: 'DC Motor Speed Control (Field Weakening)',
    spec: '220 V DC · shunt machine · speed control',
    short: 'Reduce field current to weaken flux and raise speed above rated rpm.',
    principle: 'Speed is proportional to armature voltage and inversely proportional to flux. At constant armature voltage, reducing the field lowers flux and speed rises. Armature voltage control is used below base speed; field weakening above it.',
    watch: ['Watch rpm rise as field current falls.', 'Never remove the field completely while the armature is powered.', 'Torque falls as speed rises under field weakening.'],
    topics: ['Back EMF and torque', 'Speed relationships', 'Motoring principle'], fnTags: ['dc-machine', 'speed-control', 'field', 'motor-start'],
  },
  {
    id: 'dcm-i2', section: 'dcm', level: 'intermediate', kind: 'trk-dcm-gen',
    title: 'Generator Load Characteristics',
    spec: '24 V DC generator · resistive load',
    short: 'Load a DC generator and see terminal voltage droop with current.',
    principle: 'The generator produces an EMF proportional to flux and speed. As load current rises, the internal armature resistance and armature reaction reduce the terminal voltage.',
    watch: ['Terminal voltage falls as load current rises.', 'Series and shunt machines have different droop curves.', 'Voltage regulation = (no-load − full-load) / full-load.'],
    topics: ['Generating principle', 'Back EMF', 'Losses and efficiency'], fnTags: ['dc-machine', 'generator', 'load-characteristic', 'measurement'],
  },
  {
    id: 'dcm-a1', section: 'dcm', level: 'advanced', kind: 'trk-dcm-drive',
    title: 'Closed-Loop DC Drive',
    spec: '±12 V rails · PWM buck drive · feedback loop',
    short: 'A switching converter drives a DC machine under closed-loop speed / current control.',
    principle: 'A comparator compares the measured armature voltage with a setpoint. The difference drives a buck converter that adjusts armature voltage. The feedback loop holds speed constant as load changes.',
    watch: ['Load torque up → current up → speed dips → drive raises voltage.', 'Four-quadrant operation needs a reversible converter.', 'Current limiting protects the machine during starts.'],
    topics: ['Closed-loop control', 'Four-quadrant operation', 'Armature voltage control'], fnTags: ['dc-machine', 'drive', 'feedback', 'speed-control', 'pid'],
  },
  {
    id: 'dcm-a2', section: 'dcm', level: 'advanced', kind: 'trk-dcm-regen',
    title: 'Regenerative Braking',
    spec: '±12 V rails · DC machine → bridge → load',
    short: 'While the machine spins down it acts as a generator and returns energy to a load bank.',
    principle: 'A spinning DC machine with its armature connected to a bridge rectifier generates power while it brakes. The kinetic energy becomes electrical energy in the load resistor.',
    watch: ['Reverse voltage appears at the armature while braking.', 'The bridge rectifies the generated power.', 'Braking torque falls as speed falls.'],
    topics: ['Four-quadrant operation', 'Regenerative braking', 'Armature reaction', 'Efficiency'], fnTags: ['dc-machine', 'braking', 'drive', 'rectifier'],
  },

  /* ------------------------------ ANALOG ------------------------------- */
  {
    id: 'ana-b1', section: 'analog', level: 'beginner', kind: 'trk-ana-rect',
    title: 'Diode Rectification & Clamping',
    spec: '10 V AC 50 Hz · bridge rectifier · load',
    short: 'A diode bridge turns AC into pulsating DC; a clamping diode limits voltage excursions.',
    principle: 'A transformer steps the AC source down. Four diodes steer both half-cycles through the load in the same direction, giving pulsating DC. A parallel capacitor smooths the output.',
    watch: ['Diodes conduct on alternate half-cycles.', 'Bridge output ≈ secondary peak − 2 diode drops.', 'A clamping diode limits a voltage excursion to one diode drop.'],
    topics: ['Semiconductor fundamentals', 'Diode characteristics and models'], fnTags: ['diode', 'rectifier', 'filter', 'power-supply', 'clamp'],
  },
  {
    id: 'ana-b2', section: 'analog', level: 'beginner', kind: 'trk-ana-ce',
    title: 'Fixed-Bias Common-Emitter Amplifier',
    spec: '5 V DC · NPN β 150 · Q-point',
    short: 'One base resistor biases an NPN transistor into its linear region.',
    principle: 'The base resistor sets base current from the supply. Base current times β sets collector current. Collector current through the collector resistor sets VCE, the quiescent operating point.',
    watch: ['The Q-point must sit between cut-off and saturation.', 'Fixed bias is simple but thermally unstable.', 'A small base-signal change gives a large collector swing.'],
    topics: ['BJT operating regions', 'Common-emitter composition', 'Static operating point (Q-point)'], fnTags: ['transistor', 'amplifier', 'bjt', 'biasing'],
  },
  {
    id: 'ana-b3', section: 'analog', level: 'beginner', kind: 'trk-ana-reg',
    title: 'Simple Voltage Regulator',
    spec: '10 V AC · bridge · 7805 +5 V output',
    short: 'Rectifier, capacitor and a three-terminal regulator give a steady 5 V supply.',
    principle: 'Rectified and smoothed DC enters a 78xx regulator. The regulator adjusts its pass element to hold 5 V on the output while the input and load vary.',
    watch: ['The regulator needs headroom: Vout + dropout.', 'An output capacitor improves stability.', 'Load current heats the regulator.'],
    topics: ['Semiconductor fundamentals', 'Diode rectification', 'Voltage regulation'], fnTags: ['regulator', 'power-supply', 'rectifier'],
  },
  {
    id: 'ana-b4', section: 'analog', level: 'beginner', kind: 'trk-ana-noninv',
    title: 'Non-Inverting Amplifier',
    spec: '±12 V rails · gain +4 · high input impedance',
    short: 'An op-amp with the input on the non-inverting pin amplifies without inverting the signal.',
    principle: 'The pot sets an input voltage. Negative feedback holds the inverting input equal to the non-inverting input, so the output rises to keep the feedback divider balanced. Gain is 1 + Rf / Rin, set here to +4, and the output stays in phase with the input.',
    watch: ['Output is in phase and larger than the input.', 'Input impedance is very high: the sensor sees almost no load.', 'Raise the input too far and the output clips at the supply rail.'],
    topics: ['Op-amp ideal model', 'Virtual short', 'Non-inverting amplifier'], fnTags: ['op-amp', 'amplifier', 'feedback', 'non-inverting'],
  },
  {
    id: 'ana-i1', section: 'analog', level: 'intermediate', kind: 'trk-ana-emitter',
    title: 'Emitter-Biased Amplifier',
    spec: '5 V DC · emitter resistor · stable Q-point',
    short: 'Add an emitter resistor with a divider base bias to stabilise the operating point.',
    principle: 'A base divider sets the base voltage. The emitter resistor provides negative feedback: if emitter current rises, the emitter voltage rises and reduces base drive. The Q-point is stable against β and temperature changes.',
    watch: ['Compare with fixed bias: collector current is far more stable.', 'A large emitter resistor lowers AC gain unless bypassed.', 'The bypass capacitor restores AC gain without losing DC stability.'],
    topics: ['BJT operating regions', 'Negative feedback', 'Q-point stability'], fnTags: ['transistor', 'amplifier', 'bjt', 'biasing', 'feedback'],
  },
  {
    id: 'ana-i2', section: 'analog', level: 'intermediate', kind: 'trk-ana-inv',
    title: 'Inverting Amplifier',
    spec: '±12 V rails · gain −10',
    short: 'An op-amp with input resistor and feedback resistor gives a stable inverting gain.',
    principle: 'The non-inverting input is grounded. Negative feedback holds the inverting input at virtual ground. Input current flows through the feedback resistor, so gain = −Rf / Rin.',
    watch: ['Output is inverted and amplified by Rf / Rin.', 'Virtual short: both inputs sit at the same voltage.', 'Input impedance equals Rin.'],
    topics: ['Op-amp ideal model', 'Virtual short / virtual open', 'Inverting amplifier', 'Summing circuits'], fnTags: ['op-amp', 'amplifier', 'feedback', 'inverting'],
  },
  {
    id: 'ana-i3', section: 'analog', level: 'intermediate', kind: 'trk-ana-ina',
    title: 'Instrumentation Amplifier',
    spec: '±12 V rails · gain 100 · high CMRR',
    short: 'A three-op-amp instrumentation amplifier amplifies a small differential signal cleanly.',
    principle: 'Two input buffers give high input impedance. A difference amplifier removes the common-mode voltage. Gain is set by one resistor, so the amplifier is easy to range.',
    watch: ['Matches the sensor bridge front-end in Sensors.', 'Common-mode noise cancels.', 'Only the difference between the inputs is amplified.'],
    topics: ['Instrumentation amplifier', 'Differential circuit', 'Negative feedback'], fnTags: ['instrumentation-amp', 'op-amp', 'amplifier', 'differential'],
  },
  {
    id: 'ana-i4', section: 'analog', level: 'intermediate', kind: 'trk-ana-cmp',
    title: 'Voltage Comparator',
    spec: '±12 V rails · LED indicator · threshold',
    short: 'Compare an input voltage with a reference and drive a clear high/low output.',
    principle: 'The op-amp has no feedback. When the non-inverting input exceeds the reference on the inverting input, the output drives to the positive rail. Otherwise it drives to the negative rail. An LED shows the state.',
    watch: ['No feedback means very high gain and fast switching.', 'Add hysteresis (Schmitt trigger) to stop chatter.', 'Input signal rises above the threshold → LED on.'],
    topics: ['Op-amp ideal model', 'Comparator', 'Active filters'], fnTags: ['comparator', 'op-amp', 'feedback', 'threshold'],
  },
  {
    id: 'ana-a1', section: 'analog', level: 'advanced', kind: 'trk-ana-osc',
    title: 'Wien Bridge Oscillator',
    spec: 'AC oscillator · RC feedback · sine output',
    short: 'An RC ladder and an amplifier produce a steady sine wave without an input signal.',
    principle: 'The feedback network has zero phase shift at one frequency. An amplifier provides the gain that compensates the network attenuation. The loop gain of one at zero phase gives a stable sine wave at f = 1 / (2πRC).',
    watch: ['Change RC to move the frequency.', 'Amplitude control keeps the sine clean.', 'Bode plots show why phase shift sets the frequency.'],
    topics: ['Sine wave oscillators', 'Frequency response and Bode plots', 'Deep negative feedback'], fnTags: ['oscillator', 'op-amp', 'feedback', 'frequency-response'],
  },
  {
    id: 'ana-a2', section: 'analog', level: 'advanced', kind: 'trk-ana-amp',
    title: 'Class AB Power Amplifier',
    spec: '±12 V rails · complementary NPN / PNP · load 8 Ω',
    short: 'Complementary push-pull output stage: low crossover distortion and high current gain.',
    principle: 'An NPN transistor sources current on positive half-cycles; a PNP sinks it on negative half-cycles. Small bias keeps both slightly conducting to remove the dead zone at zero crossing.',
    watch: ['Each transistor handles one half-cycle.', 'Bias removes crossover distortion.', 'Efficiency is much higher than Class A.'],
    topics: ['Power amplifiers', 'Class AB complementary push-pull', 'BJT operating regions'], fnTags: ['power-amp', 'amplifier', 'transistor', 'push-pull'],
  },
  {
    id: 'ana-a3', section: 'analog', level: 'advanced', kind: 'trk-ana-buck',
    title: 'Switching Regulator',
    spec: '5 V DC input · buck converter · 3.3 V output',
    short: 'A buck converter steps DC voltage down with a switch, inductor and feedback.',
    principle: 'A switch chops the input, an inductor and capacitor filter the pulses, and feedback adjusts the duty cycle to hold the output voltage. Losses stay low because the pass device is either on or off.',
    watch: ['Higher duty cycle raises the output.', 'Output ripple depends on inductance and switching frequency.', 'Compare with the linear regulator: less heat, more EMI.'],
    topics: ['Integrated three-terminal regulators', 'Switching regulator', 'Efficiency'], fnTags: ['regulator', 'switching', 'power-supply', 'feedback'],
  },

  /* -------------------------- COMBINATIONAL ---------------------------- */
  {
    id: 'comb-b1', section: 'combinational', level: 'beginner', kind: 'trk-comb-halfadder',
    title: 'Half Adder',
    spec: '5 V logic · XOR sum · AND carry',
    short: 'Two bits added with one XOR gate (sum) and one AND gate (carry).',
    principle: 'Sum = A XOR B and Carry = A AND B. The half adder has no carry input, so it adds only the two least-significant bits.',
    watch: ['Toggle A and B and watch SUM and CARRY.', '1 + 1 gives SUM 0 and CARRY 1.', 'A full adder adds a CIN to handle carries.'],
    topics: ['Logic gate symbols and truth tables', 'Truth table to expression', 'Boolean algebra basics'], fnTags: ['logic-gate', 'adder', 'truth-table', 'boolean'],
  },
  {
    id: 'comb-b2', section: 'combinational', level: 'beginner', kind: 'trk-comb-gates',
    title: 'Basic Gate Combinations',
    spec: '5 V logic · AND, OR, NOT, NAND, XOR',
    short: 'Build AND, OR, NOT and NAND functions from toggles and gates, and check truth tables live.',
    principle: 'Each gate implements its truth table: AND is true only when both inputs are 1; OR is true when either is 1; NOT inverts; NAND is the inverse of AND. Toggle the inputs to see each row.',
    watch: ['NAND and NOR are universal gates.', 'Change the input toggles to step through the truth table.', 'Logic probes show 1 as green and 0 as grey.'],
    topics: ['Logic gate symbols', 'Truth tables', 'Boolean algebra basics'], fnTags: ['logic-gate', 'truth-table', 'boolean', 'nand'],
  },
  {
    id: 'comb-i1', section: 'combinational', level: 'intermediate', kind: 'trk-comb-fulladder',
    title: 'Full Adder',
    spec: '5 V logic · A + B + CIN → SUM, COUT',
    short: 'A 1-bit full adder block accepts carry-in and produces sum and carry-out.',
    principle: 'The full adder adds three bits. Inside it two half adders and an OR gate combine the results. Cascade COUT into the next CIN to add wider words.',
    watch: ['1 + 1 + CIN 1 gives SUM 1 and COUT 1.', 'COUT feeds the next bit in a ripple adder.', 'Look at the K-map for the carry function.'],
    topics: ['Karnaugh map simplification', 'Sum-of-products implementation', 'Truth table to expression'], fnTags: ['adder', 'logic-gate', 'boolean', 'karnaugh'],
  },
  {
    id: 'comb-i2', section: 'combinational', level: 'intermediate', kind: 'trk-comb-mux',
    title: '2-to-1 Multiplexer',
    spec: '5 V logic · 4:1 mux block · select lines',
    short: 'Select one of several data inputs with binary select lines.',
    principle: 'The select lines pick one input and route it to the output: Y = D0·S̄ + D1·S for a 2-to-1 mux. The 4:1 block in the studio adds two more channels and lets you test both select bits.',
    watch: ['Only one input reaches the output.', 'A 2-to-1 mux is one F2 gate; a 4:1 is three of them.', 'Use a demultiplexer for the reverse task.'],
    topics: ['Multiplexers and demultiplexers', 'Sum-of-products implementation', 'Karnaugh map simplification'], fnTags: ['mux', 'logic-gate', 'select', 'boolean'],
  },
  {
    id: 'comb-i3', section: 'combinational', level: 'intermediate', kind: 'trk-comb-comp',
    title: '4-Bit Comparator',
    spec: '5 V logic · A3..A0 vs B3..B0 · XOR → AND',
    short: 'Compare two 4-bit words bit by bit with XOR gates and an equality output.',
    principle: 'Each bit pair enters an XOR gate. A bit is equal when its XOR output is 0. The equality output is the NOR of all four XOR outputs: A = B only when every bit matches.',
    watch: ['XOR = 1 means the bits differ.', 'Equality needs all four bits equal.', 'Add AND terms on the XOR outputs for A > B and A < B.'],
    topics: ['Comparators', 'Encoders and decoders', 'Sum-of-products implementation'], fnTags: ['comparator', 'logic-gate', 'xor', 'boolean'],
  },
  {
    id: 'comb-a1', section: 'combinational', level: 'advanced', kind: 'trk-comb-ripple',
    title: '32-Bit Cascaded Adder',
    spec: '5 V logic · 4-bit slice shown · COUT → CIN chain',
    short: 'A 4-bit slice of a 32-bit ripple-carry adder: carry-out of each bit drives the next carry-in.',
    principle: 'Four 1-bit adders are chained. COUT of bit 0 feeds CIN of bit 1, and so on. For 32 bits, repeat the slice eight times. The critical path is the carry ripple through every stage, which is why carry-lookahead exists.',
    watch: ['Watch carry ripple through the chain.', 'A + B = 1111 + 0001 gives carry on all stages.', 'Carry-lookahead adders break the ripple path.'],
    topics: ['Carry-lookahead adders', 'Multi-bit cascading', 'Propagation delay and critical path'], fnTags: ['adder', 'cascading', 'logic-gate', 'critical-path'],
  },
  {
    id: 'comb-a2', section: 'combinational', level: 'advanced', kind: 'trk-comb-ctrl',
    title: 'Complex Combinational Control Logic',
    spec: '5 V logic · 3 inputs · decoded outputs',
    short: 'A multi-output gate network: safety, interlock and run conditions combined and optimised.',
    principle: 'Three condition inputs pass through an AND term, an OR term and an inverted term. A PROM / PLA block can implement the same truth table as a sum-of-products and shows how control logic is mapped to hardware.',
    watch: ['One output is active for each input combination.', 'Remove a redundant term using Boolean algebra.', 'The PROM layout is the same table as the gate network.'],
    topics: ['Combinational logic optimization', 'Propagation delay and critical path', 'Sum-of-products implementation'], fnTags: ['logic-gate', 'decode', 'pla', 'boolean'],
  },

  /* ---------------------------- SEQUENTIAL ----------------------------- */
  {
    id: 'seq-b1', section: 'sequential', level: 'beginner', kind: 'trk-seq-sr',
    title: 'SR Latch',
    spec: '5 V logic · cross-coupled NOR · set / reset',
    short: 'Set and reset inputs store one bit of state.',
    principle: 'Set forces Q to 1, Reset forces Q to 0. When both inputs return to 0 the latch keeps its last state. In a NOR latch, Set and Reset must never be active together.',
    watch: ['Pulse Set, then release: Q stays 1.', 'Pulse Reset: Q becomes 0 and stays there.', 'State and memory are the start of sequential logic.'],
    topics: ['SR latch', 'State and memory', 'Level-sensitive vs edge-sensitive'], fnTags: ['latch', 'memory', 'logic-gate', 'state'],
  },
  {
    id: 'seq-b2', section: 'sequential', level: 'beginner', kind: 'trk-seq-dlatch',
    title: 'Basic State Holding',
    spec: '5 V logic · level-sensitive D latch',
    short: 'A D latch follows its input while enabled and remembers it when the enable drops.',
    principle: 'While the enable is high the latch is transparent: Q follows D. When the enable goes low, the last value stays stored. This is level-sensitive memory.',
    watch: ['Enable high → Q follows D.', 'Enable low → Q holds.', 'Edge-triggered flip-flops replace the level with a clock edge.'],
    topics: ['Level-sensitive vs edge-sensitive', 'State and memory', 'SR latch'], fnTags: ['latch', 'memory', 'state', 'level-sensitive'],
  },
  {
    id: 'seq-i1', section: 'sequential', level: 'intermediate', kind: 'trk-seq-shift',
    title: '4-Bit Shift Register',
    spec: '5 V logic · SIPO shift register · 1 Hz clock',
    short: 'Clock pulses move data through four stages and present it as a 4-bit word.',
    principle: 'Each rising clock edge shifts DIN into Q0 and moves old data to Q1, Q2 and Q3. After four clocks a serial bit stream becomes a parallel word at Q3..Q0.',
    watch: ['Toggle DIN to send 1s and 0s one bit at a time.', 'After four clocks the word appears at Q3..Q0.', 'A latch (LOAD) can hold a parallel word.'],
    topics: ['D flip-flop', 'Registers', 'State transition tables'], fnTags: ['register', 'shift-register', 'flip-flop', 'state'],
  },
  {
    id: 'seq-i2', section: 'sequential', level: 'intermediate', kind: 'trk-seq-modn',
    title: 'Modulo-N Counter',
    spec: '5 V logic · 4-bit counter · reset on N',
    short: 'A 4-bit counter counts clock pulses; reset or terminal count sets the modulus.',
    principle: 'The counter adds one on each rising clock edge. Q3..Q0 show the binary count. Reset returns it to zero, so a feedback term from a chosen count gives a modulo-N cycle (here N = 16; decode a count for smaller N).',
    watch: ['Press RST to restart the count.', 'Binary weights are 8, 4, 2, 1 for Q3..Q0.', 'Asynchronous reset acts at once; synchronous reset waits for the clock.'],
    topics: ['Counters (asynchronous / synchronous)', 'State transition tables', 'D flip-flop'], fnTags: ['counter', 'mod-n', 'state', 'flip-flop'],
  },
  {
    id: 'seq-i3', section: 'sequential', level: 'intermediate', kind: 'trk-seq-dff',
    title: 'Clocked State Machine',
    spec: '5 V logic · D flip-flop · edge-triggered',
    short: 'One edge-triggered D flip-flop samples D only on the rising clock edge.',
    principle: 'At each rising clock edge Q takes the value of D and holds it until the next edge. Changes on D between edges have no effect. This is the basic cell of registers and state machines.',
    watch: ['Change D while the clock is low: Q does not move.', 'The rising edge copies D to Q.', 'Hold time and setup time surround the active edge.'],
    topics: ['D flip-flop', 'Level-sensitive vs edge-sensitive', 'State transition tables'], fnTags: ['flip-flop', 'state', 'clock', 'edge-triggered'],
  },
  {
    id: 'seq-a1', section: 'sequential', level: 'advanced', kind: 'trk-seq-fsm',
    title: 'Complex FSM Controller',
    spec: '5 V logic · 2 D flip-flops · next-state gates',
    short: 'Two state flip-flops and next-state logic form a four-state controller.',
    principle: 'The present state comes from Q of two flip-flops. Next-state gates compute the next value from present state and the input. On every clock edge the machine moves to the next state and drives its outputs.',
    watch: ['Write the state transition table first.', 'Every state must have a defined next state.', 'Outputs can depend on state only (Moore) or state and input (Mealy).'],
    topics: ['Finite state machine (FSM) design', 'State transition tables', 'Timing analysis'], fnTags: ['fsm', 'state', 'flip-flop', 'controller'],
  },
  {
    id: 'seq-a2', section: 'sequential', level: 'advanced', kind: 'trk-seq-cascade',
    title: 'Cascaded Counters',
    spec: '5 V logic · 4-bit + 4-bit → 8-bit count',
    short: 'Two 4-bit counters chained by carry give an 8-bit count.',
    principle: 'The clock drives the first counter. Its top output Q3 toggles at every 16th pulse and clocks the second counter. The pair forms a divide-by-256 chain, or any smaller modulus with reset decoding.',
    watch: ['Watch the second counter step after 15 → 0.', 'Ripple clocking adds delay between stages.', 'Synchronous cascading uses a common clock and enable.'],
    topics: ['Cascaded counters', 'Synchronous vs asynchronous sequential circuits', 'Propagation delay'], fnTags: ['counter', 'cascading', 'state', 'timing'],
  },
  {
    id: 'seq-a3', section: 'sequential', level: 'advanced', kind: 'trk-seq-sync',
    title: 'Synchronous Sequential System',
    spec: '5 V logic · shared clock · register + counter',
    short: 'A register and a counter run on one clock, with a reset that keeps the system in a known state.',
    principle: 'All storage elements receive the same clock, so all outputs change together after one clock-to-Q delay. The shift register holds data; the counter tracks cycles. A shared reset defines the starting state.',
    watch: ['Every block changes on the same edge.', 'Setup and hold time must be met for every path.', 'Crossing to another clock domain needs a synchroniser.'],
    topics: ['Synchronous vs asynchronous sequential circuits', 'Clock domain crossing', 'Timing analysis: setup and hold time'], fnTags: ['synchronous', 'register', 'counter', 'clock', 'fsm'],
  },

  /* -------------------------------- PLC -------------------------------- */
  {
    id: 'plc-b1', section: 'plc', level: 'beginner', kind: 'dol',
    title: 'PLC Motor Start / Stop',
    spec: '24 V DC · CPU 1214C · I0.0 start · I0.1 stop · Q0.0 motor',
    short: 'Start and stop a motor with PLC inputs, ladder rungs and one output.',
    principle: 'The PLC samples the START input (I0.0) and the STOP input (I0.1). The rung sets output Q0.0 when START is on and STOP is not off. The output drives the contactor coil. The scan repeats inputs → program → outputs.',
    watch: ['Press START on the schematic; Q0.0 turns on.', 'STOP is normally closed: it must be TRUE to allow run.', 'The output refreshes once per scan.'],
    topics: ['PLC hardware composition', 'Cyclic scanning principle', 'Ladder diagram basics', 'NO / NC contacts'], fnTags: ['plc', 'ladder', 'motor-start', 'di', 'do'],
  },
  {
    id: 'plc-b2', section: 'plc', level: 'beginner', kind: 'dol',
    title: 'Self-Latching Circuit',
    spec: '24 V DC · seal-in with Q0.0 parallel contact',
    short: 'A contact in parallel with START keeps the output on after the button is released.',
    principle: 'The first rung latches the coil through its own auxiliary contact 13–14. This is a seal-in circuit: the output holds itself on until the stop path opens.',
    watch: ['Release START: the motor keeps running.', 'STOP breaks the seal-in path.', 'This is the core of every motor starter.'],
    topics: ['Ladder diagram basics', 'Normally open / normally closed contacts', 'Cyclic scanning principle'], fnTags: ['plc', 'latch', 'ladder', 'motor-start', 'self-holding'],
  },
  {
    id: 'plc-i1', section: 'plc', level: 'intermediate', kind: 'reversing',
    title: 'Motor Forward / Reverse',
    spec: '24 V DC · I0.0 FWD · I0.1 REV · Q0.0 / Q0.1',
    short: 'Two outputs with electrical interlocks: forward and reverse can never run together.',
    principle: 'The forward rung uses a normally closed contact of the reverse output as an interlock; the reverse rung uses a normally closed contact of the forward output. Both outputs also latch their own START.',
    watch: ['Press FWD, then REV: the motor must stop before reversing.', 'Stop the motor before changing direction.', 'The NC cross-interlock mirrors PLC logic.'],
    topics: ['Bit logic instructions', 'Subroutines and modular programming', 'Ladder diagram basics'], fnTags: ['plc', 'ladder', 'motor-start', 'interlock', 'reversing'],
  },
  {
    id: 'plc-i2', section: 'plc', level: 'intermediate', kind: 'auto-star-delta',
    title: 'Star–Delta Reduced-Voltage Start',
    spec: '24 V DC · TON timer · KM1 MAIN · KM2 STAR · KM3 DELTA',
    short: 'Start in star at reduced current, then switch to delta after the timer elapses.',
    principle: 'START latches the main and star contactors and starts an on-delay timer. After the set time, the timer opens KM2 STAR and closes KM3 DELTA. KM2 and KM3 are electrically interlocked.',
    watch: ['The motor runs in STAR for the timer delay.', 'Star and delta contactors never close together.', 'STOP drops all three contactors and resets the timer.'],
    topics: ['Timers (on-delay / off-delay / retentive)', 'Counters and comparison', 'Bit logic instructions'], fnTags: ['plc', 'timer', 'motor-start', 'star-delta', 'ladder'],
  },
  {
    id: 'plc-i3', section: 'plc', level: 'intermediate', kind: 'sequential',
    title: 'Sequential Start / Stop of Two Motors',
    spec: '24 V DC · M1 permissive → M2',
    short: 'Motor 2 may start only after Motor 1 is running; stopping M1 also stops M2.',
    principle: 'The M1 output contact enables the M2 rung. M2 has its own latch and stop. If M1 stops for any reason, its enable contact opens and drops M2 too.',
    watch: ['Try starting M2 first: nothing happens.', 'Start M1, then M2.', 'Press STOP: both motors drop.'],
    topics: ['Bit logic instructions', 'Counters and comparison instructions', 'Subroutines and modular programming'], fnTags: ['plc', 'ladder', 'sequential', 'interlock', 'motor-start'],
  },
  {
    id: 'plc-a1', section: 'plc', level: 'advanced', kind: 'plc-tank',
    title: 'Closed-Loop PID Temperature Control',
    spec: '24 V DC · AI 4–20 mA · setpoint 75 % · hysteresis',
    short: 'An analog input, a setpoint and a PID output hold the process at the target value.',
    principle: 'The transmitter sends a 4–20 mA analog value to IW64. The PID instruction compares it with the setpoint and drives the output. A small hysteresis band stops the actuator chattering around the target.',
    watch: ['Move the setpoint and watch the output respond.', 'Proportional acts now, integral removes offset, derivative damps.', 'Hysteresis protects the actuator from rapid switching.'],
    topics: ['PID control instructions', 'Analog I/O: AI / AO', 'Structured text and SFC'], fnTags: ['plc', 'pid', 'analog', 'loop', 'temperature'],
  },
  {
    id: 'plc-a2', section: 'plc', level: 'advanced', kind: 'conveyor',
    title: 'Multi-Axis Motion Control',
    spec: '24 V DC · HSC I0.0 · axis pulses · Q0.1 diverter',
    short: 'A high-speed counter tracks position and triggers an output at each target position.',
    principle: 'Encoder pulses enter a high-speed counter. Compare instructions trigger outputs at set counts: the diverter pulses every fourth part, and motion stops at the final count. Each axis has its own position and speed.',
    watch: ['Watch the counter and diverter pulses.', 'Compare instructions act on the exact count.', 'Motion axes use absolute or relative positioning.'],
    topics: ['Motion control: axis configuration', 'Absolute / relative positioning', 'High-speed counters'], fnTags: ['plc', 'motion', 'hsc', 'counter', 'compare'],
  },
  {
    id: 'plc-a3', section: 'plc', level: 'advanced', kind: 'crane',
    title: 'Networked Multi-PLC Coordination',
    spec: '24 V DC · PROFINET / Ethernet · two stations · E-STOP',
    short: 'Two stations share interlocks, travel limits and a remote stop over the network.',
    principle: 'Station A handles travel and station B handles the hoist. They exchange ready, command and limit bits over PROFINET. A remote E-STOP opens the safety circuit on both stations at once.',
    watch: ['Press MOVE TO B: travel, hoist and load move together.', 'E-STOP stops all motion immediately.', 'Network timeout must drop outputs to a safe state.'],
    topics: ['Communication: PROFINET / Ethernet', 'SFC programming', 'Structured text', 'PID control instructions'], fnTags: ['plc', 'network', 'profinet', 'motion', 'safety'],
  },

  /* ----------------------------- POWER SUPPLIES ----------------------------- */
  {
    id: 'pwr-b1', section: 'power', level: 'beginner', kind: 'trk-pwr-series-simple',
    title: 'Series Power Supply — Simple (Zener Shunt Regulator)',
    spec: '230 V AC 50 Hz · 10:1 transformer · 5.1 V DC · 50 mA',
    short: 'Transformer, rectifier, series resistor and a zener diode make the simplest regulated DC supply.',
    principle: 'The transformer steps 230 V AC down, the bridge rectifies it and the capacitor smooths it. A series resistor drops the extra voltage and feeds a zener diode. The zener conducts just enough to hold the load node at its 5.1 V breakdown voltage while the input ripples.',
    watch: ['The zener clamps the output at 5.1 V while the input ripples.', 'The series resistor carries both the zener current and the load current.', 'The zener must keep a minimum current; a heavy load pulls the output down.'],
    topics: ['Linear supply chain', 'Zener reference', 'Series resistor and shunt regulation'], fnTags: ['power-supply', 'linear-supply', 'series-supply', 'zener', 'rectifier'],
  },
  {
    id: 'pwr-i1', section: 'power', level: 'intermediate', kind: 'trk-pwr-series-int',
    title: 'Series Power Supply — Intermediate (Series-Pass Regulator)',
    spec: '230 V AC · transformer + bridge · 12 V DC · error amplifier + pass transistor',
    short: 'An op-amp error amplifier compares a reference with output feedback and drives the series pass transistor.',
    principle: 'The bridge and capacitor make an unregulated DC rail. A zener sets the reference on one op-amp input. A resistor divider samples the output and feeds the other input. The op-amp drives the NPN pass transistor base so the output stays at the set voltage when the line or the load changes.',
    watch: ['Raise the load: the feedback loop holds the output voltage.', 'The pass transistor drops the extra input voltage and gets warm.', 'Dropout happens when the input falls below Vout plus headroom.'],
    topics: ['Series-pass error amplifier', 'Reference and feedback divider', 'Line and load regulation'], fnTags: ['power-supply', 'linear-supply', 'series-supply', 'regulator', 'feedback', 'op-amp'],
  },
  {
    id: 'pwr-a1', section: 'power', level: 'advanced', kind: 'trk-pwr-series-adv',
    title: 'Series Power Supply — Complex (Bench Supply with Current Limit)',
    spec: '230 V AC · 0–30 V adjustable · 0–2 A current limit · OVP',
    short: 'Adjustable series regulator with current sensing, current limit, foldback and over-voltage protection.',
    principle: 'A reference and a voltage-setting divider set the output. A low-value sense resistor in series with the load makes a voltage proportional to load current. A second op-amp takes over the pass transistor drive when that voltage reaches the current-limit setpoint, so the output voltage falls and the current stays at the set value.',
    watch: ['Short the output: current limit takes over and the voltage folds back.', 'Set the voltage first, then set the current limit.', 'The pass transistor dissipates the most heat at low output voltage and high current.'],
    topics: ['Adjustable series regulator', 'Current limiting and foldback', 'Over-voltage and thermal protection', 'Loop stability and compensation'], fnTags: ['power-supply', 'linear-supply', 'series-supply', 'regulator', 'current-limit', 'feedback'],
  },
  {
    id: 'pwr-b2', section: 'power', level: 'beginner', kind: 'trk-pwr-smps-simple',
    title: 'Switched-Mode Power Supply — Simple (Buck Converter)',
    spec: '12 V DC input · buck converter · 5 V output · 2 A',
    short: 'A switch, inductor, diode and capacitor step 12 V DC down to 5 V DC with low loss.',
    principle: 'A switch connects the 12 V input to an inductor for part of each cycle. When the switch opens, the freewheel diode carries the inductor current. The LC filter turns the pulse train into steady DC. Feedback sets the duty cycle, so Vout ≈ D × Vin.',
    watch: ['Duty cycle 0.42 gives about 5 V from 12 V.', 'Ripple falls with a larger inductor or a higher switching frequency.', 'The switch is either on or off, so very little power is lost as heat.'],
    topics: ['Switching converter blocks', 'Duty cycle and output voltage', 'Inductor and capacitor filter', 'Efficiency vs linear supply'], fnTags: ['power-supply', 'switching', 'smps', 'buck', 'regulator', 'inductor'],
  },
  {
    id: 'pwr-i2', section: 'power', level: 'intermediate', kind: 'trk-pwr-smps-int',
    title: 'Switched-Mode Power Supply — Intermediate (Boost Converter)',
    spec: '5 V DC input · boost converter · 12 V output · 1 A',
    short: 'A boost converter raises 5 V DC to 12 V DC with a switch, inductor, diode and feedback.',
    principle: 'When the switch closes, current builds up in the inductor from the 5 V input. When the switch opens, the inductor voltage adds to the input and pushes current through the diode into the output capacitor. Feedback adjusts the duty cycle so Vout = Vin / (1 − D).',
    watch: ['Duty cycle 0.58 raises 5 V to about 12 V.', 'Switch and diode must handle the higher output voltage.', 'Input current is higher than output current in a boost converter.'],
    topics: ['Boost topology', 'Energy storage in the inductor', 'Duty cycle and feedback', 'Component stress and ripple'], fnTags: ['power-supply', 'switching', 'smps', 'boost', 'regulator', 'inductor'],
  },
  {
    id: 'pwr-a2', section: 'power', level: 'advanced', kind: 'trk-pwr-smps-adv',
    title: 'Switched-Mode Power Supply — Complex (Isolated Flyback SMPS)',
    spec: '230 V AC · flyback transformer · 12 V / 2 A · opto-isolated feedback',
    short: 'A flyback converter transfers energy across a transformer and regulates the output through an isolated feedback path.',
    principle: 'The high-voltage DC bus switches the primary winding. Energy stored in the core moves to the secondary during the off time. A secondary rectifier and capacitor make the DC output. An isolation amplifier or optocoupler returns the error signal to the controller on the primary side.',
    watch: ['The transformer gives both voltage scaling and safety isolation.', 'Feedback crosses the barrier without a direct connection.', 'A snubber protects the switch from leakage-inductance spikes.'],
    topics: ['Flyback topology', 'Isolation and safety barriers', 'Opto / isolated feedback', 'Snubber, EMI and protection'], fnTags: ['power-supply', 'switching', 'smps', 'flyback', 'isolation', 'transformer', 'feedback'],
  },
  {
    id: 'pwr-b3', section: 'power', level: 'beginner', kind: 'trk-pwr-ic-simple',
    title: 'IC Power Supply — Simple (7805 Fixed 5 V)',
    spec: '230 V AC · transformer + bridge · 7805 · +5 V / 1 A',
    short: 'A three-terminal 7805 IC takes an unregulated DC input and holds a fixed 5 V output.',
    principle: 'The transformer, bridge and filter capacitor make an unregulated DC input of about 12 V. Inside the 7805, a reference, error amplifier and series pass transistor hold the output at 5 V. Input and output capacitors keep the regulator stable.',
    watch: ['The input must stay above about 7 V for good regulation.', 'The output stays at 5 V while the load changes.', 'Power lost in the IC = (Vin − Vout) × load current.'],
    topics: ['Three-terminal IC regulators', 'Rectifier and filter stage', 'Fixed output voltage', 'Dropout and thermal limits'], fnTags: ['power-supply', 'ic-supply', 'regulator', 'linear-supply', 'rectifier', 'ldo'],
  },
  {
    id: 'pwr-i3', section: 'power', level: 'intermediate', kind: 'trk-pwr-ic-int',
    title: 'IC Power Supply — Intermediate (LM317 Adjustable)',
    spec: '230 V AC · bridge · LM317 · 1.25–15 V adjustable',
    short: 'An LM317 regulator uses one resistor divider to set any output from 1.25 V upward.',
    principle: 'The LM317 keeps 1.25 V between its output and adjust terminal. A divider from output to adjust and from adjust to ground sets the output: Vout = 1.25 × (1 + R2 / R1). Protection inside the IC limits current and heat.',
    watch: ['Change R2 and watch the output voltage move.', 'The IC needs about 1.5–2 V headroom above the output.', 'Add protection diodes when the output capacitor is large.'],
    topics: ['Adjustable three-terminal regulator', 'Feedback divider design', 'Current and thermal protection', 'Capacitor selection and stability'], fnTags: ['power-supply', 'ic-supply', 'regulator', 'linear-supply', 'adjustable'],
  },
  {
    id: 'pwr-a3', section: 'power', level: 'advanced', kind: 'trk-pwr-ic-adv',
    title: 'IC Power Supply — Complex (Multi-Rail ±12 V / +5 V)',
    spec: '230 V AC · +12 V, −12 V and +5 V rails · 78xx / 79xx / LM317',
    short: 'One transformer and bridge feed positive, negative and 5 V IC regulators for a complete bench supply.',
    principle: 'A centre-tap transformer and bridge make positive and negative unregulated rails. A 7812 and a 7912 regulate ±12 V for analog stages. An LM317 or 7805 makes +5 V for digital logic. Each rail has its own output capacitor and all rails share one 0 V ground.',
    watch: ['Each rail holds its own voltage under load.', 'The negative regulator needs a negative input.', 'Keep one shared ground as the 0 V reference.'],
    topics: ['Multi-rail supply architecture', 'Positive and negative regulators', 'Grounding and decoupling', 'Sequencing and protection'], fnTags: ['power-supply', 'ic-supply', 'multi-rail', 'regulator', 'linear-supply', 'rectifier'],
  },
];

export const getTrackCircuit = (id: string): TrackCircuit | undefined => TRACK_CIRCUITS.find((c) => c.id === id);
export const getTrackSection = (key: TrackKey): TrackSection => TRACK_SECTIONS.find((s) => s.key === key) ?? TRACK_SECTIONS[0];
export const circuitsInSection = (key: TrackKey): TrackCircuit[] => TRACK_CIRCUITS.filter((c) => c.section === key);
export const circuitsInLevel = (key: TrackKey, level: LevelKey): TrackCircuit[] => TRACK_CIRCUITS.filter((c) => c.section === key && c.level === level);
export const circuitsWithTag = (tag: string): TrackCircuit[] => TRACK_CIRCUITS.filter((c) => c.fnTags.includes(tag));

export interface FnTagInfo {
  tag: string;
  label: string;
  hint: string;
  sections: TrackKey[];
  count: number;
}

const TAG_HINTS: Record<string, [string, string]> = {
  amplifier: ['Amplifier', 'Gain stages that scale a signal. Shared by Sensors and Analog Electronics.'],
  filter: ['Filter', 'Frequency-selective stages: low-pass, high-pass, anti-aliasing.'],
  adc: ['ADC', 'Analog-to-digital conversion: resolution, reference and drive.'],
  dac: ['DAC', 'Digital-to-analog output for trims and actuators.'],
  'instrumentation-amp': ['Instrumentation amp', 'High-CMRR differential amplifier for bridge sensors.'],
  mux: ['Multiplexer', 'Selects one of several inputs onto a shared path.'],
  counter: ['Counter', 'Counts events or clock pulses; modulus and cascading.'],
  pid: ['PID', 'Closed-loop control: proportional, integral, derivative.'],
  'logic-gate': ['Logic gate', 'AND, OR, NOT, NAND, NOR, XOR building blocks.'],
  comparator: ['Comparator', 'Threshold and equality decision circuits.'],
  latch: ['Latch', 'One-bit memory that is level-sensitive.'],
  'flip-flop': ['Flip-flop', 'Edge-triggered one-bit storage.'],
  register: ['Register', 'Multi-bit storage and shift registers.'],
  fsm: ['FSM', 'Finite state machine: state register plus next-state logic.'],
  plc: ['PLC', 'Programmable logic controller: scan, ladder and outputs.'],
  ladder: ['Ladder', 'Relay-style rungs executed by the PLC scan.'],
  timer: ['Timer', 'On-delay, off-delay and retentive timing.'],
  'dc-machine': ['DC machine', 'Armature, field, torque and speed of DC machines.'],
  sensor: ['Sensor', 'Converts a physical quantity into an electrical signal.'],
  regulator: ['Regulator', 'Holds a steady output voltage: linear or switching.'],
  rectifier: ['Rectifier', 'Converts AC to DC with diodes.'],
  oscillator: ['Oscillator', 'Generates a periodic signal without an input.'],
  opamp: ['Op-amp', 'Operational amplifier building blocks and feedback.'],
  'op-amp': ['Op-amp', 'Operational amplifier building blocks and feedback.'],
  'power-supply': ['Power supply', 'AC or DC input → clean regulated DC output.'],
  'linear-supply': ['Linear supply', 'Series or shunt regulator: low noise, higher heat.'],
  'series-supply': ['Series supply', 'Pass element in series with the load holds the output steady.'],
  smps: ['SMPS', 'Switched-mode supply: switch, inductor, diode, capacitor and feedback.'],
  switching: ['Switching converter', 'PWM duty cycle sets the output voltage.'],
  buck: ['Buck', 'Step-down switching converter.'],
  boost: ['Boost', 'Step-up switching converter.'],
  flyback: ['Flyback', 'Isolated SMPS that stores energy in a coupled inductor.'],
  'ic-supply': ['IC supply', 'Three-terminal IC regulators: 78xx, 79xx, LM317, LDO.'],
  'multi-rail': ['Multi-rail', 'Positive, negative and logic rails from one supply.'],
  zener: ['Zener', 'Reverse breakdown diode used as a voltage reference.'],
  'current-limit': ['Current limit', 'Current-sense feedback that limits output current.'],
  ldo: ['LDO', 'Low-dropout linear regulator.'],
  diode: ['Diode', 'PN junction: one-way conduction and rectification.'],
  bjt: ['BJT', 'NPN / PNP transistor: amplifier and switch.'],
  transistor: ['Transistor', 'BJT or MOSFET used for gain or switching.'],
  mosfet: ['MOSFET', 'Voltage-controlled switch and amplifier.'],
  thermistor: ['Thermistor', 'NTC / PTC temperature-dependent resistor.'],
  bridge: ['Bridge', 'Wheatstone bridge turns a resistance change into a differential voltage.'],
  'sample-hold': ['Sample & hold', 'Captures a changing voltage for the ADC.'],
  'power-amp': ['Power amp', 'Class AB push–pull output stage.'],
};

export const FN_TAGS: FnTagInfo[] = (() => {
  const seen = new Map<string, Set<TrackKey>>();
  for (const c of TRACK_CIRCUITS) {
    for (const t of c.fnTags) {
      if (!seen.has(t)) seen.set(t, new Set());
      seen.get(t)!.add(c.section);
    }
  }
  return [...seen.entries()]
    .map(([tag, sections]) => {
      const [label, hint] = TAG_HINTS[tag] ?? [tag.replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()), `Circuits that use ${tag.replace(/-/g, ' ')}.`];
      return { tag, label, hint, sections: [...sections], count: circuitsWithTag(tag).length };
    })
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
})();

/** Tags shown on a section page first: the most common function tags used inside that section. */
export const sectionTopTags = (key: TrackKey): FnTagInfo[] => {
  const counts = new Map<string, number>();
  for (const c of circuitsInSection(key)) for (const t of c.fnTags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return FN_TAGS.filter((t) => counts.has(t.tag)).sort((a, b) => (counts.get(b.tag) ?? 0) - (counts.get(a.tag) ?? 0));
};
