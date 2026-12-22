import test from 'node:test';
import assert from 'node:assert/strict';
import { exampleProject, terminalPos } from '../src/workbench/model';
import { routeSchematicWires } from '../src/workbench/netRouting';

test('Textbook schematic: voltage divider is vertical, has GND and a VOUT junction dot', () => {
  const p = exampleProject('Simple Voltage Measurement', 'trk-mea-volt');
  const r1 = p.components.find((c) => c.id === 'r1')!;
  const r2 = p.components.find((c) => c.id === 'r2')!;
  const disp = p.components.find((c) => c.id === 'disp')!;
  assert.equal(r1.rotation, 90, 'R1 must stand vertical');
  assert.equal(r2.rotation, 90, 'R2 must stand vertical');
  assert.equal(r1.x, r2.x, 'R1 and R2 share one divider column');
  assert.ok(r1.y < r2.y, 'R1 is above R2');
  assert.ok(disp.x > r1.x, 'meter sits to the right of the divider');
  assert.ok(p.components.some((c) => c.kit === 'gnd'), 'a common GND symbol is added');

  const { geos, junctions } = routeSchematicWires(p, 20);
  assert.equal(geos.size, p.wires.length, 'every wire gets a route');
  const p1 = terminalPos(r1, '2')!;
  const p2 = terminalPos(r2, '1')!;
  const midY = (p1.y + p2.y) / 2;
  assert.ok(
    junctions.some((j) => Math.abs(j.x - r1.x) < 2 && Math.abs(j.y - midY) < 2),
    `junction dot at VOUT (${r1.x}, ${midY})`,
  );
  // Meter IN+ sits on the divider node: straight horizontal branch.
  const inPos = terminalPos(disp, 'IN+')!;
  assert.ok(Math.abs(inPos.y - midY) < 1, 'meter input aligned to the divider node');
  // Every auto wire is orthogonal and short (no U-turns around the divider).
  for (const g of geos.values()) {
    for (let i = 1; i < g.pts.length; i++) {
      const a = g.pts[i - 1];
      const b = g.pts[i];
      assert.ok(Math.abs(a.x - b.x) < 0.6 || Math.abs(a.y - b.y) < 0.6, 'wire segment is orthogonal');
    }
  }
});
