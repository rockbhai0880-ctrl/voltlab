import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, defaultRuntime, exampleProject, solve } from '../src/workbench/model';

test('Automatic Star-Delta separates from Manual Star-Delta and carries safe ratings', () => {
  const auto = exampleProject('Automatic Star–Delta Starter', 'auto-star-delta');
  assert.equal(auto.autoMode, 'star-delta');
  assert.equal(auto.components.some((c) => c.id === 's3'), false, 'Automatic Star-Delta must NOT have manual -S3 button');
  const kt1 = auto.components.find((c) => c.id === 'kt1');
  assert.ok(kt1, 'Automatic Star-Delta must include -KT1 timer relay');
  assert.equal(kt1.props.role, 'timer');
  assert.ok((kt1.props.delayS ?? 0) >= 1, '-KT1 delayS should be set');

  const f1 = auto.components.find((c) => c.id === 'f1');
  const m1 = auto.components.find((c) => c.id === 'm1');
  assert.ok((f1?.props.overloadSet ?? 0) > (m1?.props.fla ?? 0), 'Overload setting must exceed motor FLA to prevent false tripping');

  const manual = exampleProject('Manual Star–Delta Starter', 'star-delta');
  assert.equal(manual.autoMode, 'star-delta-manual');
  assert.equal(manual.components.some((c) => c.id === 'kt1'), false, 'Manual Star-Delta should NOT have -KT1 timer');
  assert.equal(manual.components.some((c) => c.id === 's2'), true, 'Manual Star-Delta must have -S2 Start STAR');
  assert.equal(manual.components.some((c) => c.id === 's3'), true, 'Manual Star-Delta must have -S3 DELTA');
});

test('Automatic Star-Delta solves STAR, pause, DELTA without overcurrent', () => {
  const auto = exampleProject('Automatic Star–Delta Starter', 'auto-star-delta');
  const f1 = auto.components.find((c) => c.id === 'f1')!;
  const olSet = f1.props.overloadSet ?? 11.5;

  // 1. Start STAR (-S2 pressed)
  const rtStar = { ...defaultRuntime(), pressed: { s2: true }, timerPhase: 'star' as const };
  const solStar = solve(auto, rtStar, DEFAULT_SETTINGS);
  assert.equal(solStar.coils.km1, true);
  assert.equal(solStar.coils.km2, true);
  assert.equal(solStar.coils.km3, false);
  assert.equal(solStar.coils.kt1, true);
  assert.equal(solStar.motors.m1.on, true);
  assert.ok(solStar.motors.m1.current < olSet, `Star current ${solStar.motors.m1.current} A must be below ${olSet} A`);

  // 2. Open changeover pause
  const rtPause = { ...defaultRuntime(), timerPhase: 'sd-pause' as const };
  const solPause = solve(auto, rtPause, DEFAULT_SETTINGS, solStar.coils);
  assert.equal(solPause.coils.km1, true);
  assert.equal(solPause.coils.km2, false);
  assert.equal(solPause.coils.km3, false);
  assert.equal(solPause.motors.m1.on, false);

  // 3. Delta full-voltage run
  const rtDelta = { ...defaultRuntime(), timerPhase: 'delta' as const };
  const solDelta = solve(auto, rtDelta, DEFAULT_SETTINGS, solStar.coils);
  assert.equal(solDelta.coils.km1, true);
  assert.equal(solDelta.coils.km2, false);
  assert.equal(solDelta.coils.km3, true);
  assert.equal(solDelta.motors.m1.on, true);
  assert.ok(solDelta.motors.m1.current <= olSet, `Delta current ${solDelta.motors.m1.current} A must stay <= ${olSet} A`);
  assert.ok(solDelta.motors.m1.voltage > solStar.motors.m1.voltage, 'Delta voltage must exceed Star phase voltage');

  // 4. Stop drops everything
  const rtStop = { ...defaultRuntime(), pressed: { s1: true }, timerPhase: 'idle' as const };
  const solStop = solve(auto, rtStop, DEFAULT_SETTINGS, solDelta.coils);
  assert.equal(solStop.coils.km1, false);
  assert.equal(solStop.coils.km2, false);
  assert.equal(solStop.coils.km3, false);
  assert.equal(solStop.motors.m1.on, false);
});

test('Manual Star-Delta stays in STAR until DELTA is commanded', () => {
  const manual = exampleProject('Manual Star–Delta Starter', 'star-delta');
  const rtStart = { ...defaultRuntime(), pressed: { s2: true }, timerPhase: 'star' as const };
  const solStart = solve(manual, rtStart, DEFAULT_SETTINGS);
  assert.equal(solStart.coils.km1, true);
  assert.equal(solStart.coils.km2, true);
  assert.equal(solStart.coils.km3, false);

  const rtDelta = { ...defaultRuntime(), pressed: { s3: true }, timerPhase: 'delta' as const };
  const solDelta = solve(manual, rtDelta, DEFAULT_SETTINGS, solStart.coils);
  assert.equal(solDelta.coils.km1, true);
  assert.equal(solDelta.coils.km2, false);
  assert.equal(solDelta.coils.km3, true);
  assert.equal(solDelta.motors.m1.on, true);
});
