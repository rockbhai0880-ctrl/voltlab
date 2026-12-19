export type GroupKey = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
export type ViewMode = 'schematic' | 'wiring' | 'ladder' | 'real';

export type CircuitKind =
  | 'jog'
  | 'dol'
  | 'jog-run'
  | 'two-places'
  | 'lamps'
  | 'reversing'
  | 'reversing-lamps'
  | 'reversing-auto'
  | 'reversing-auto-manual'
  | 'limits'
  | 'star-delta'
  | 'auto-star-delta'
  | 'star-delta-lamps'
  | 'dahlander'
  | 'sequential'
  | 'timed-sequential'
  | 'off-delay'
  | 'cyclic'
  | 'traffic'
  | 'tank'
  | 'dc'
  | 'single-phase'
  | 'conveyor'
  | 'lift'
  | 'plc-tank'
  | 'crane'
  | 'soft-starter'
  | 'vfd'
  | 'slip-ring';

export interface Circuit {
  id: number;
  code: string;
  title: string;
  short: string;
  kind: CircuitKind;
  group: GroupKey;
  tags: string[];
  principle: string;
  watch: string[];
  views: ViewMode[];
  spec: string;
}

export interface Group {
  key: GroupKey;
  eyebrow: string;
  title: string;
  description: string;
  accent: string;
}

export const GROUPS: Group[] = [
  {
    key: 'A',
    eyebrow: 'Group A · Basic controls',
    title: 'Fundamentals',
    description: 'Push buttons, holding contacts and lamps. Start here to learn how a contactor stays sealed in.',
    accent: '#2dd4bf',
  },
  {
    key: 'B',
    eyebrow: 'Group B · Motor starters',
    title: 'Starters & interlocks',
    description: 'Reversing, limit protection, star–delta and two-speed starting. The core of an electrician’s exam.',
    accent: '#fb923c',
  },
  {
    key: 'C',
    eyebrow: 'Group C · Timers & sequencing',
    title: 'Time-based logic',
    description: 'Relays and timers that start, stop and repeat loads in a set order.',
    accent: '#a78bfa',
  },
  {
    key: 'D',
    eyebrow: 'Group D · Real applications',
    title: 'Everyday systems',
    description: 'Traffic signals, a water tank, a DC board and a single-phase motor with a capacitor.',
    accent: '#38bdf8',
  },
  {
    key: 'E',
    eyebrow: 'Group E · PLC lab',
    title: 'PLC & automation',
    description: 'Siemens S7-1200 style ladder logic. Inputs on the left, outputs on the right, live state in between.',
    accent: '#f472b6',
  },
  {
    key: 'F',
    eyebrow: 'Group F · Drives & special starters',
    title: 'Drives & special starters',
    description: 'Electronic soft starters, variable frequency drives and wound-rotor slip-ring resistance starting.',
    accent: '#facc15',
  },
];

export const CIRCUITS: Circuit[] = [
  {
    id: 1,
    code: '01',
    title: 'Jog Inching Control',
    short: 'Momentary jog. Release the button and the motor stops at once.',
    kind: 'jog',
    group: 'A',
    tags: ['Momentary', 'No holding contact'],
    principle:
      'The jog button feeds the KM1 coil directly. There is no 13–14 holding contact, so the coil loses power the moment the button is released.',
    watch: [
      'No contact is wired in parallel with the jog button.',
      'The motor stops by spring return, not by a stop button.',
      'Useful for aligning a shaft or setting a machine position.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '400 V · 3~ · 50 Hz',
  },
  {
    id: 2,
    code: '02',
    title: 'Self-Holding DOL Starter',
    short: 'The holding contact keeps the contactor sealed in after START is released.',
    kind: 'dol',
    group: 'A',
    tags: ['DOL', '13–14 seal-in'],
    principle:
      'Press START and KM1 energises. Its auxiliary contact 13–14 closes in parallel with START. When START is released, current keeps flowing through 13–14 and the motor stays on.',
    watch: [
      'STOP is normally closed. Pressing it breaks the seal-in circuit.',
      'KM1 13–14 is the holding (seal-in) contact.',
      'An overload trip opens the circuit and drops the contactor.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '400 V · 3~ · 50 Hz',
  },
  {
    id: 3,
    code: '03',
    title: 'Jog & Continuous Run',
    short: 'A selector switch changes between momentary jog and latched run.',
    kind: 'jog-run',
    group: 'A',
    tags: ['Selector S1', 'JOG / CONT'],
    principle:
      'Selector S1 sends control power to one of two paths. In JOG, the jog button is momentary and the holding contact is out of circuit. In RUN, START latches through KM1 13–14.',
    watch: [
      'Change the selector with the motor stopped.',
      'In RUN mode the JOG button is disabled.',
      'Both paths finish at the same KM1 coil.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '400 V · 3~ · 50 Hz',
  },
  {
    id: 4,
    code: '04',
    title: 'Control From Two Places',
    short: 'START contacts in parallel, STOP contacts in series. Either station controls one motor.',
    kind: 'two-places',
    group: 'A',
    tags: ['LOC 1 + LOC 2', 'Parallel START', 'Series STOP'],
    principle:
      'START 1 and START 2 are wired in parallel, so either one energises KM1. STOP 1 and STOP 2 are wired in series, so either one breaks the circuit.',
    watch: [
      'A parallel START gives an OR function.',
      'A series STOP gives an AND function.',
      'One holding contact 13–14 is shared by both stations.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '400 V · 3~ · 50 Hz',
  },
  {
    id: 5,
    code: '05',
    title: 'Motor With Signal Lamps',
    short: 'Green RUN, red FAULT and blue POWER show the circuit state at a glance.',
    kind: 'lamps',
    group: 'A',
    tags: ['HL1 RUN', 'HL2 POWER', 'HL3 FAULT'],
    principle:
      'HL2 POWER is connected after the control fuse and before the stop button. HL1 RUN sits across the KM1 coil through a NO auxiliary contact. HL3 FAULT is fed through the overload NO contact 97–98.',
    watch: [
      'POWER lamp is on whenever control power is available.',
      'RUN lamp follows the KM1 auxiliary contact, not the START button.',
      'Trip the overload to test the FAULT lamp and reset.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '400 V · 3~ · 50 Hz',
  },
  {
    id: 6,
    code: '06',
    title: 'Forward / Reverse Interlock',
    short: 'Two contactors, one motor. Electrical and mechanical interlocks stop both from closing together.',
    kind: 'reversing',
    group: 'B',
    tags: ['KM1 FWD', 'KM2 REV', 'Interlock'],
    principle:
      'KM1 swaps L1 and L3 to reverse the motor. A normally closed auxiliary contact of KM2 sits in series with the KM1 coil, and vice versa. Both contactors can never energise together.',
    watch: [
      'Stop the motor before you change direction.',
      'The NC contact of the other contactor is the electrical interlock.',
      'A mechanical interlock is a second, physical guard.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '400 V · 3~ · 50 Hz',
  },
  {
    id: 7,
    code: '07',
    title: 'Forward / Reverse With Limit Switches',
    short: 'The door travels until it hits a limit. LS1 and LS2 stop the motor with no extra input.',
    kind: 'limits',
    group: 'B',
    tags: ['LS1 FWD', 'LS2 REV', 'Travel limits'],
    principle:
      'Normally closed limit switches LS1 and LS2 are placed in series with the forward and reverse coils. When the door reaches an end, the switch opens and that direction can no longer run. Reverse stays available.',
    watch: [
      'Press FWD and watch the door reach LS1 at 100%.',
      'Now FWD is blocked, but REV still works.',
      'The NC limit contact stays open until the door moves away.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '400 V · 3~ · 50 Hz',
  },
  {
    id: 8,
    code: '08',
    title: 'Manual Star–Delta Starter',
    short: 'Start in star (-S2) at reduced current, then press DELTA (-S3) to switch to full torque.',
    kind: 'star-delta',
    group: 'B',
    tags: ['KM1 MAIN', 'KM2 STAR', 'KM3 DELTA', 'Manual S2/S3'],
    principle:
      'Pressing Start STAR (-S2) energises KM1 MAIN and KM2 STAR together so each motor winding sees 230 V at low starting current. When the motor reaches speed, pressing DELTA (-S3) opens KM2 and latches KM3 DELTA for full 400 V running torque.',
    watch: [
      'STAR (-S2) and DELTA (-S3) are electrically interlocked via NC contacts.',
      'Motor stays in STAR until you press the DELTA (-S3) button.',
      'Motor current rises smoothly when you switch from STAR to DELTA.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '400 V · 3~ · Manual S2/S3',
  },
  {
    id: 9,
    code: '09',
    title: 'Dahlander Two-Speed Motor',
    short: 'One winding, two pole groups. LOW gives 750 RPM; HIGH gives 1500 RPM.',
    kind: 'dahlander',
    group: 'B',
    tags: ['4P / 2P', '750 / 1500 RPM', 'Interlock'],
    principle:
      'A Dahlander motor changes speed by changing the winding connection. In LOW speed the windings are in series (4 poles, about 750 RPM). In HIGH speed they are in parallel (2 poles, about 1500 RPM). The contactors are interlocked.',
    watch: [
      'Select LOW or HIGH to change speed.',
      'KM LOW and KM HIGH cannot energise together.',
      'High speed needs more current: about 6.8 A against 3.2 A.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '400 V · 3~ · 4P / 2P',
  },
  {
    id: 10,
    code: '10',
    title: 'Sequential Interlock',
    short: 'M2 can start only after M1 is running. The M1 auxiliary contact gives permission.',
    kind: 'sequential',
    group: 'C',
    tags: ['M1 → M2', 'Aux contact permissive'],
    principle:
      'M1 has its own start and stop latch. A normally open M1 auxiliary contact feeds the M2 control circuit. M2 has no power until M1 is on. Stopping M1 also drops M2.',
    watch: [
      'Try START M2 before START M1. Nothing happens.',
      'Start M1, then start M2.',
      'Press STOP to drop both motors.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '400 V · 3~ · 2 × DOL',
  },
  {
    id: 11,
    code: '11',
    title: 'Timed Sequential Start',
    short: 'M1 runs at once. After 5 seconds, the timer starts M2 automatically.',
    kind: 'timed-sequential',
    group: 'C',
    tags: ['M1 ON', 'KT 5 s', 'M2 ON'],
    principle:
      'START energises KM1 and timer KT together. When KT reaches 5 s, its normally open contact closes and energises KM2. The timer is no longer needed once M2 is latched.',
    watch: [
      'M1 starts immediately.',
      'M2 stays off while the timer counts from 5 s to 0.',
      'STOP drops both motors and resets the timer.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '400 V · 3~ · On-delay 5 s',
  },
  {
    id: 12,
    code: '12',
    title: 'Off-Delay Fan',
    short: 'After STOP, the fan keeps running for 8 seconds, then stops by itself.',
    kind: 'off-delay',
    group: 'C',
    tags: ['STOP', 'KT 8 s', 'Off-delay'],
    principle:
      'START latches the fan contactor. STOP does not open the contactor immediately. It starts an off-delay timer. A timed contact keeps the coil energised until 8 s have passed.',
    watch: [
      'Press START. The fan runs and the timer stays idle.',
      'Press STOP once. The fan keeps running while the timer counts down.',
      'When the timer reaches zero, the contactor opens.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '230 V · 1~ · Off-delay 8 s',
  },
  {
    id: 13,
    code: '13',
    title: 'Cyclic Run / Pause',
    short: 'The load runs for 4 seconds, pauses for 2 seconds, then repeats until STOP.',
    kind: 'cyclic',
    group: 'C',
    tags: ['RUN 4 s', 'PAUSE 2 s', 'Repeat'],
    principle:
      'Two timer settings alternate. The RUN timer holds the load contactor closed for 4 s. It then hands over to the PAUSE timer for 2 s. At the end of the pause the cycle starts again while the cycle relay stays latched.',
    watch: [
      'The load turns on and off without another button press.',
      'STOP breaks the cycle relay and resets the sequence.',
      'This is the basic idea behind a flashing beacon or a dosing pump.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '230 V · 1~ · 4 s / 2 s',
  },
  {
    id: 14,
    code: '14',
    title: 'Traffic Lights',
    short: 'Automatic sequence: red 30 s, green 25 s, yellow 5 s. One full cycle takes 60 s.',
    kind: 'traffic',
    group: 'D',
    tags: ['Auto mode', 'Red 30 s', 'Green 25 s', 'Yellow 5 s'],
    principle:
      'An auto relay enables a chain of timers. RED is on for 30 s, then GREEN for 25 s, then YELLOW for 5 s. The yellow step resets the chain and RED comes back. Outputs are interlocked so only one lamp is on at a time.',
    watch: [
      'The countdown shows the time left in the current phase.',
      'STOP turns all lamps off; START begins again at RED.',
      'Use NEXT to step through the sequence quickly.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '230 V · 1~ · 60 s cycle',
  },
  {
    id: 15,
    code: '15',
    title: 'Water Tank Level Control',
    short: 'The float switch starts the pump at low level and stops it at 100%.',
    kind: 'tank',
    group: 'D',
    tags: ['Float LOW', 'Float HIGH', 'Pump'],
    principle:
      'The LOW float closes at 25% and calls for water. The pump contactor seals in. When the tank reaches the HIGH float at 100%, the normally closed HIGH float opens and stops the pump.',
    watch: [
      'Open the drain valve to lower the level.',
      'At 25% the pump starts and seals in.',
      'Close the drain. The pump fills the tank to 100% and then stops.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '230 V · 1~ · Float control',
  },
  {
    id: 16,
    code: '16',
    title: 'DC Circuit Fundamentals',
    short: 'A 24 V battery supplies an LED, a fan and a DC motor through three separate switches.',
    kind: 'dc',
    group: 'D',
    tags: ['Battery 24 V', 'LED', 'Fan', 'DC motor'],
    principle:
      'The battery sets 24 V across three parallel branches. Each switch closes its own branch. The LED has a series resistor to limit current. The fan and the DC motor are inductive loads and each switches on with its own switch.',
    watch: [
      'Close S1 to light the LED (about 20 mA).',
      'Close S2 for the fan and S3 for the DC motor.',
      'Open S0 to disconnect the whole board.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '24 V DC · 3 parallel loads',
  },
  {
    id: 17,
    code: '17',
    title: 'Single-Phase Motor With Capacitor',
    short: 'A 45 µF capacitor shifts the phase so a 3-phase motor can run on 230 V. Output is about 68%.',
    kind: 'single-phase',
    group: 'D',
    tags: ['230 V 1~', 'C1 45 µF', 'Steinmetz'],
    principle:
      'This is the Steinmetz connection. The capacitor feeds the third motor terminal with a current that leads the supply voltage. The phase shift creates a rotating field. The motor runs, but it only delivers about 68% of its rated output.',
    watch: [
      'The capacitor is connected across two supply lines, with the third motor lead on one of them.',
      'Starting torque is low. This is best for fans and small pumps.',
      'The capacitor must be a motor-run type rated for AC.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '230 V · 1~ · C1 45 µF · 68% output',
  },
  {
    id: 18,
    code: '18',
    title: 'PLC Conveyor Sorting',
    short: 'The S7-1200 counts 47 boxes. A sensor energises the diverter every fourth box.',
    kind: 'conveyor',
    group: 'E',
    tags: ['S7-1200', 'I0.0 sensor', 'Q0.1 diverter'],
    principle:
      'When the conveyor runs, sensor I0.0 pulses as each box passes. Counter C1 adds one at every pulse. Every fourth box is diverted: Q0.1 drives the diverter solenoid for 0.4 s. At box 47 the conveyor stops.',
    watch: [
      'START runs the belt and the box counter.',
      'SENSOR LED flashes on every box; the diverter pulses every fourth box.',
      'At 47 boxes the belt stops. Press RESET to run a new batch.',
    ],
    views: ['ladder', 'wiring', 'real'],
    spec: '24 V DC · CPU 1214C · 47 boxes',
  },
  {
    id: 19,
    code: '19',
    title: 'PLC Lift Control',
    short: 'Floor calls and travel limits move the lift. The door closes by itself and the load is 320 kg.',
    kind: 'lift',
    group: 'E',
    tags: ['Floors 1–3', 'Door auto-close', '320 kg'],
    principle:
      'A call button sets the target floor. The PLC compares the car position with the target and energises the up or down output. Limit sensors stop the car at the target. The door then opens for 3 s and closes again.',
    watch: [
      'Call floor 2 or 3 from floor 1.',
      'The car moves at 0.85 floors per second and the door timer runs when it arrives.',
      'The door interlock prevents travel with the door open.',
    ],
    views: ['ladder', 'wiring', 'real'],
    spec: '24 V DC · CPU 1214C · 3 floors',
  },
  {
    id: 20,
    code: '20',
    title: 'PLC Tank Control',
    short: 'Live level against a 75% setpoint. The PLC switches the pump with hysteresis.',
    kind: 'plc-tank',
    group: 'E',
    tags: ['Level 72%', 'Setpoint 75%', 'Live graph'],
    principle:
      'A level transmitter sends a 4–20 mA signal to analog input IW64. The PLC compares the level with the setpoint. Below the setpoint the pump Q0.0 runs. At setpoint + 4% the pump stops. Normal draw-off lowers the level again and the cycle repeats.',
    watch: [
      'Move the setpoint slider and watch the pump react.',
      'The green band shows setpoint + 4% hysteresis.',
      'Open the drain valve to pull the level down faster.',
    ],
    views: ['ladder', 'wiring', 'real'],
    spec: '24 V DC · AI 4–20 mA · Setpoint 75%',
  },
  {
    id: 21,
    code: '21',
    title: 'PLC Crane Control',
    short: 'Move the crane between A and B. The hoist lowers on the way to B. The red E-STOP stops all motion.',
    kind: 'crane',
    group: 'E',
    tags: ['A → B', 'Hoist LOWERING', 'Load 500 kg', 'E-STOP'],
    principle:
      'Move commands latch a direction and are cleared by the limit switches LS-A and LS-B. While the bridge travels from A to B, the hoist output lowers the load. The E-STOP circuit opens the safety relay and removes all outputs immediately.',
    watch: [
      'Press MOVE TO B. Travel, hoist and load move together.',
      'Press E-STOP while moving. Everything stops at once.',
      'Press RESET to release the E-STOP, then MOVE TO A.',
    ],
    views: ['ladder', 'wiring', 'real'],
    spec: '24 V DC · CPU 1214C · 500 kg load',
  },
  {
    id: 22,
    code: '22',
    title: 'Forward / Reverse With Signal Lamps',
    short: 'Interlocked reversing starter with green FWD, amber REV and red POWER/FAULT lamps.',
    kind: 'reversing-lamps',
    group: 'B',
    tags: ['KM1 FWD', 'KM2 REV', 'Signal lamps'],
    principle:
      'KM1 runs the motor forward and KM2 swaps L1 and L3 to reverse it. Auxiliary NC contacts (21–22) cross-interlock both coils while NO contacts (31–32) drive dedicated forward and reverse indicator lamps.',
    watch: [
      'Stop the motor before switching between FWD and REV.',
      'The green lamp follows KM1 and the amber lamp follows KM2.',
      'Cross-interlock contacts stop both contactors closing at the same time.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '400 V · 3~ · Interlocked + lamps',
  },
  {
    id: 23,
    code: '23',
    title: 'Automatic Star–Delta Starter',
    short: 'On-delay timer automatically switches the motor from star starting to delta running.',
    kind: 'auto-star-delta',
    group: 'B',
    tags: ['KM1 MAIN', 'KM2 STAR', 'KM3 DELTA', 'Auto timer'],
    principle:
      'Pressing START latches KM1 (main) and KM2 (star) together while energizing the timer relay. After the preset delay, the timer opens KM2 and closes KM3 (delta) automatically so starting current stays low.',
    watch: [
      'KM2 and KM3 are electrically interlocked to prevent a bus short.',
      'Observe the reduced starting state in STAR before transferring to DELTA.',
      'STOP releases all three contactors and resets the timer.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '400 V · 3~ · Auto open-transition',
  },
  {
    id: 24,
    code: '24',
    title: 'Star–Delta With Signal Lamps',
    short: 'Star–delta motor starter fitted with RUN, STAR and DELTA indication lamps.',
    kind: 'star-delta-lamps',
    group: 'B',
    tags: ['KM1–KM3', 'RUN / STAR / DELTA', 'Lamps'],
    principle:
      'Dedicated auxiliary contacts on KM1, KM2 and KM3 feed separate green, amber and blue lamps so the operator can see the exact starting stage and confirm delta transfer at a glance.',
    watch: [
      'Green indicates main supply contactor KM1 is closed.',
      'Amber lights during star starting; blue confirms full delta run.',
      'Star and delta lamps never illuminate at the same time.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '400 V · 3~ · 3 lamps',
  },
  {
    id: 25,
    code: '25',
    title: 'Forward / Reverse With Timer (Automatic)',
    short: 'Timers alternate the motor automatically between forward and reverse with a safe pause.',
    kind: 'reversing-auto',
    group: 'C',
    tags: ['Auto cycle', 'Timed pause', 'KM1 / KM2'],
    principle:
      'An automatic cycle relay alternates KM1 (forward) and KM2 (reverse) using on-delay timers with a short coast-down pause between directions to protect the motor and driven load.',
    watch: [
      'Each reversal includes a dead-time pause before the opposite contactor closes.',
      'Electrical NC interlocks remain active throughout automatic cycling.',
      'Press STOP at any point to end the sequence immediately.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '400 V · 3~ · Auto reversing timer',
  },
  {
    id: 26,
    code: '26',
    title: 'Forward / Reverse (Timer & Manual)',
    short: 'Selector switch chooses between manual FWD/REV buttons and automatic timed reversal.',
    kind: 'reversing-auto-manual',
    group: 'C',
    tags: ['AUTO / MAN', 'Selector S0', 'Timed / Manual'],
    principle:
      'A selector switch routes control power either to manual FWD and REV pushbuttons or to the automatic reversing timer chain. Both modes share the same overload protection and cross-interlocks.',
    watch: [
      'In MAN mode, use the FWD and REV buttons independently.',
      'Switch to AUTO mode to let the timer cycle both directions.',
      'Signal lamps show active direction regardless of operating mode.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '400 V · 3~ · Auto / Manual',
  },
  {
    id: 27,
    code: '27',
    title: 'Soft Starter',
    short: 'Controlled voltage ramp lowers inrush current and smooths mechanical torque on start/stop.',
    kind: 'soft-starter',
    group: 'F',
    tags: ['Voltage ramp', 'Bypass KM1', 'Low inrush'],
    principle:
      'Thyristor pairs gradually raise motor voltage from an initial pedestal to full line voltage over the ramp time. Once up to speed, bypass contactor KM1 closes to eliminate semiconductor heat losses.',
    watch: [
      'Starting torque rises smoothly without abrupt mechanical shock.',
      'After the ramp completes, the bypass contactor carries full load current.',
      'Soft-stop gently ramps voltage down to prevent water hammer in pumps.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '400 V · 3~ · 7.5 kW · Ramp start',
  },
  {
    id: 28,
    code: '28',
    title: 'Variable Frequency Drive (VFD)',
    short: 'Adjusts motor frequency and voltage together (V/f) for smooth speed control from 0–50 Hz.',
    kind: 'vfd',
    group: 'F',
    tags: ['V/f control', '0–50 Hz', 'PWM inverter'],
    principle:
      'Three-phase AC is rectified to DC, filtered on the DC bus, and synthesized into variable-frequency PWM output by IGBTs. Varying frequency controls synchronous speed while keeping voltage proportional to maintain flux.',
    watch: [
      'Enable command energizes the drive run lamp and accelerates smoothly.',
      'DC bus ready lamp confirms supply power is healthy before running.',
      'Lower frequencies deliver steady torque with reduced power on fans and pumps.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '400 V · 3~ · 5.5 kW · 0–50 Hz',
  },
  {
    id: 29,
    code: '29',
    title: 'Slip-Ring Rheostat Starter',
    short: 'External rotor resistance limits starting current and boosts starting torque in steps.',
    kind: 'slip-ring',
    group: 'F',
    tags: ['Wound rotor', 'Resistance bank', 'KM1 / KM2'],
    principle:
      'A wound-rotor motor connects external rheostat banks to the rotor through slip rings and brushes. Starting with resistance in circuit raises torque and cuts inrush; KM2 then shorts out the resistance step once speed rises.',
    watch: [
      'KM1 closes the stator supply with full rotor resistance inserted.',
      'Closing step contactor KM2 shorts out the external rheostat for full speed.',
      'Ideal for heavy-inertia loads such as crushers, hoists and mills.',
    ],
    views: ['schematic', 'wiring', 'real'],
    spec: '400 V · 3~ · 11 kW · 2-step rotor',
  },
];

export const getCircuit = (id: number): Circuit =>
  CIRCUITS.find((c) => c.id === id) ?? CIRCUITS[1];

export const getGroup = (key: GroupKey): Group =>
  GROUPS.find((g) => g.key === key) ?? GROUPS[0];
