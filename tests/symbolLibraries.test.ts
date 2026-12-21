import test from 'node:test';
import assert from 'node:assert/strict';
import { LIBRARY, itemFor, makeComponent, terminalDefs } from '../src/workbench/model';
import { SYMBOLS, SYMBOL_LIBRARY_GROUPS, symbolForVariant } from '../src/workbench/symbolLibraries/catalog';

test('Installed symbol libraries expose valid items for all three sources', () => {
  const keys = LIBRARY.map((g) => g.key);
  for (const k of ['lib_esl', 'lib_ssvg', 'lib_ctikz']) {
    assert.ok(keys.includes(k), `Missing symbol library category ${k}`);
  }
  const items = SYMBOL_LIBRARY_GROUPS.flatMap((g) => g.items);
  assert.ok(items.length >= 200, `Expected vendored symbols, got ${items.length}`);
  const seen = new Set<string>();
  for (const item of items) {
    assert.equal(item.kit, 'lib_symbol');
    assert.ok(!seen.has(item.key), `Duplicate item key ${item.key}`);
    seen.add(item.key);
    const sym = symbolForVariant(item.variant);
    assert.ok(sym, `No symbol for ${item.variant}`);
    assert.equal(sym.vb.length, 4);
    assert.ok(sym.vb[2] > 0 && sym.vb[3] > 0);
    assert.ok(sym.m.length > 20);
    assert.ok(!/#000000|rgb\(0%/.test(sym.m), `${item.key} should use currentColor`);
    const comp = makeComponent(itemFor(item.key), [], 200, 200, 1);
    assert.deepEqual(terminalDefs(comp), []);
  }
  // sources: ElectricalSymbolLibrary, SchematicSymbolsSVG, CircuiTikZ Designer
  for (const src of ['esl', 'ssvg', 'ctikz'] as const) {
    const n = SYMBOLS.filter((s) => s.source === src).length;
    assert.ok(n >= 40, `Expected symbols from ${src}, got ${n}`);
  }
});
