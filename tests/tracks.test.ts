import test from 'node:test';
import assert from 'node:assert/strict';
import { FN_TAGS, LEVELS, TRACK_CIRCUITS, TRACK_SECTIONS, circuitsInSection, circuitsWithTag } from '../src/data/tracks';
import { PROFILE_FOR_CIRCUIT, PROFILE_FAMILIES, PROFILES, profilesForCircuit } from '../src/data/profiles';
import { DEFAULT_SETTINGS, defaultRuntime, exampleProject, solve, terminalDefs } from '../src/workbench/model';

test('Learning tracks: every section has beginner, intermediate and advanced topics', () => {
  assert.equal(TRACK_SECTIONS.length, 8);
  for (const s of TRACK_SECTIONS) {
    for (const l of LEVELS) {
      assert.ok(s.levels[l.key].topics.length >= 3, `${s.key}/${l.key} needs at least 3 topics`);
    }
    const items = circuitsInSection(s.key);
    for (const l of LEVELS) {
      assert.ok(items.some((c) => c.level === l.key), `${s.key} needs at least one ${l.key} circuit`);
    }
  }
});

test('Learning tracks: circuit catalog is complete and well formed', () => {
  const ids = new Set<string>();
  for (const c of TRACK_CIRCUITS) {
    assert.ok(!ids.has(c.id), `duplicate id ${c.id}`);
    ids.add(c.id);
    assert.ok(c.title && c.short && c.principle && c.spec, `${c.id} is missing text`);
    assert.ok(c.watch.length >= 2, `${c.id} needs watch points`);
    assert.ok(c.topics.length >= 1, `${c.id} needs topics`);
    assert.ok(c.fnTags.length >= 2, `${c.id} needs function tags`);
  }
  assert.ok(TRACK_CIRCUITS.length >= 50, `expected full list of built-in circuits, got ${TRACK_CIRCUITS.length}`);
  // The circuits the user listed must be present by title.
  const titles = TRACK_CIRCUITS.map((c) => c.title.toLowerCase()).join(' | ');
  for (const needle of [
    'diode rectification', 'fixed-bias common-emitter', 'simple voltage regulator',
    'emitter-biased amplifier', 'inverting amplifier', 'instrumentation amplifier', 'voltage comparator',
    'wien bridge oscillator', 'class ab power amplifier', 'switching regulator',
    'half adder', 'basic gate combinations', 'full adder', '2-to-1 multiplexer', '4-bit comparator',
    '32-bit cascaded adder', 'complex combinational control logic', 'sr latch', 'basic state holding',
    '4-bit shift register', 'modulo-n counter', 'clocked state machine', 'complex fsm controller',
    'cascaded counters', 'synchronous sequential system', 'thermistor voltage divider',
    'photodiode transimpedance amplifier', 'bridge sensor + instrumentation amplifier', 'active anti-aliasing filter',
    'programmable gain amplifier', 'isolated sensor front-end', 'multi-channel multiplexed acquisition',
    'closed-loop calibration', 'simple voltage measurement', 'analog meter reading', 'adc interface',
    'sample-and-hold', 'multiplexed acquisition', 'complete acquisition + control loop', 'networked measurement nodes',
    'basic start / stop', 'field winding power supply', 'field weakening', 'generator load characteristics',
    'closed-loop dc drive', 'regenerative braking', 'plc motor start / stop', 'self-latching circuit',
    'motor forward / reverse', 'star–delta reduced-voltage start', 'sequential start / stop of two motors',
    'closed-loop pid temperature control', 'multi-axis motion control', 'networked multi-plc coordination',
    'series power supply', 'series-pass regulator', 'bench supply with current limit',
    'switched-mode power supply', 'buck converter', 'boost converter', 'isolated flyback',
    'ic power supply', '7805 fixed 5 v', 'lm317 adjustable', 'multi-rail',
  ]) {
    assert.ok(titles.includes(needle), `missing required circuit: ${needle}`);
  }
});

test('Function tags link the same circuit from multiple sections', () => {
  const amplifier = FN_TAGS.find((t) => t.tag === 'amplifier');
  assert.ok(amplifier, 'amplifier tag must exist');
  assert.ok(amplifier!.sections.includes('analog') && amplifier!.sections.includes('sensors'), 'amplifier must link Analog and Sensors');
  const filter = FN_TAGS.find((t) => t.tag === 'filter')!;
  assert.ok(filter.sections.includes('analog') && filter.sections.includes('sensors'));
  const counter = FN_TAGS.find((t) => t.tag === 'counter')!;
  assert.ok(counter.sections.includes('sequential') && counter.sections.includes('plc'));
  const pid = FN_TAGS.find((t) => t.tag === 'pid')!;
  assert.ok(pid.sections.includes('measurement') && pid.sections.includes('plc') && pid.sections.includes('dcm'));
  for (const t of FN_TAGS) {
    assert.equal(t.count, circuitsWithTag(t.tag).length);
    assert.ok(t.count >= 1);
  }
});

test('Every circuit has a complete standard device profile (internal, external, logic, params, applications, practice)', () => {
  assert.ok(Object.keys(PROFILES).length >= 60, 'expected a full profile library');
  for (const key of Object.keys(PROFILE_FOR_CIRCUIT)) {
    assert.ok(TRACK_CIRCUITS.some((c) => c.id === key), `profile map points at unknown circuit ${key}`);
  }
  for (const c of TRACK_CIRCUITS) {
    assert.ok(PROFILE_FOR_CIRCUIT[c.id]?.length, `${c.id} has no profile mapping`);
    const profs = profilesForCircuit(c.id);
    assert.ok(profs.length >= 1, `${c.id} resolves no profiles`);
    for (const p of profs) {
      assert.ok(PROFILE_FAMILIES.includes(p.family), `${p.key} has unknown family ${p.family}`);
      assert.ok(p.internal.length >= 2, `${p.key} needs internal structure`);
      assert.ok(p.external.length >= 2, `${p.key} needs external characteristics`);
      assert.ok(p.logic.length >= 1, `${p.key} needs logic / truth table`);
      assert.ok(p.params.length >= 3, `${p.key} needs typical parameters`);
      assert.ok(p.applications.length >= 1, `${p.key} needs applications`);
      assert.ok(p.practice.length > 10, `${p.key} needs a practice circuit`);
      assert.ok(p.tags.length >= 1, `${p.key} needs cross-reference tags`);
    }
  }
});

test('Every learning-track circuit opens a valid studio project and solves without errors', () => {
  for (const c of TRACK_CIRCUITS) {
    const project = exampleProject(c.title, c.kind, c.short);
    assert.ok(project.components.length >= 2, `${c.id} (${c.kind}) must place components`);
    assert.ok(project.wires.length >= 1, `${c.id} (${c.kind}) must place wires`);
    const compIds = new Map(project.components.map((x) => [x.id, x]));
    assert.equal(compIds.size, project.components.length, `${c.id} has duplicate component ids`);
    for (const w of project.wires) {
      const a = compIds.get(w.from.comp);
      const b = compIds.get(w.to.comp);
      assert.ok(a && b, `${c.id}: wire ${w.id} points at a missing component`);
      assert.ok(terminalDefs(a!).some((t) => t.term === w.from.term), `${c.id}: ${a!.id} has no terminal ${w.from.term}`);
      assert.ok(terminalDefs(b!).some((t) => t.term === w.to.term), `${c.id}: ${b!.id} has no terminal ${w.to.term}`);
    }
    const rt = defaultRuntime();
    assert.doesNotThrow(() => solve(project, rt, DEFAULT_SETTINGS, undefined, 1.1), `${c.id} solve threw`);
  }
});
