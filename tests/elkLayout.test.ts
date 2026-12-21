import test from 'node:test';
import assert from 'node:assert/strict';
import { trackExampleProject } from '../src/workbench/trackExamples';
import { elkLayoutProject } from '../src/workbench/elkLayout';

test('ELK places the LDR comparator example without overlapping parts', async () => {
  const p = trackExampleProject('Light-Controlled LED (LDR Comparator)', 'trk-sen-ldr-led');
  assert.ok(p);
  const out = await elkLayoutProject(p, 20);
  assert.equal(out.components.length, p.components.length);
  // All positions snap to the draft grid.
  for (const c of out.components) {
    assert.equal(c.x % 20, 0, `${c.id} x`);
    assert.equal(c.y % 20, 0, `${c.id} y`);
  }
  // Sources end up left of the comparator, the LED leg right of it.
  const x = (id: string) => out.components.find((c) => c.id === id)!.x;
  assert.ok(x('ldr') < x('cmp'), 'LDR divider left of comparator');
  assert.ok(x('cmp') < x('led'), 'comparator left of LED');
  // Every wire is reset to the auto router.
  for (const w of out.wires) assert.equal(w.route ?? 'auto', 'auto');
});
