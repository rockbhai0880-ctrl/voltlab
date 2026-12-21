/* Installed external symbol libraries (vendored, open-source):
   - ElectricalSymbolLibrary (basverdoes)  · CC0 1.0
   - SchematicSymbolsSVG (sjgallagher2)    · MIT
   - CircuiTikZ Designer / CircuiTikZ (Circuit2TikZ) · GPL-3.0 / LPPL 1.3c
   Symbols are placed as graphic stamps (kit 'lib_symbol', variant 'lib:<key>'). */
import type { LibraryGroup, LibraryItem } from '../model';
import { ESL_SYMBOLS } from './eslData';
import { SSVG_SYMBOLS } from './ssvgData';
import { CTIKZ_SYMBOLS } from './ctikzData';

export interface LibrarySymbolDef {
  key: string;
  name: string;
  std?: string;
  cat?: string;
  vb: [number, number, number, number];
  m: string;
  source: 'esl' | 'ssvg' | 'ctikz';
}

export const SYMBOL_SOURCES = {
  esl: {
    title: 'ElectricalSymbolLibrary',
    short: 'Electrical',
    license: 'CC0',
    url: 'https://github.com/basverdoes/ElectricalSymbolLibrary',
  },
  ssvg: {
    title: 'SchematicSymbolsSVG',
    short: 'Symbols SVG',
    license: 'MIT',
    url: 'https://github.com/sjgallagher2/SchematicSymbolsSVG',
  },
  ctikz: {
    title: 'CircuiTikZ Designer',
    short: 'CircuiTikZ',
    license: 'GPL/LPPL',
    url: 'https://github.com/Circuit2TikZ/CircuiTikZ-Designer',
  },
} as const;

export const SYMBOLS: LibrarySymbolDef[] = [
  ...ESL_SYMBOLS.map((s) => ({ ...s, source: 'esl' as const })),
  ...SSVG_SYMBOLS.map((s) => ({ ...s, source: 'ssvg' as const })),
  ...CTIKZ_SYMBOLS.map((s) => ({ ...s, source: 'ctikz' as const })),
];

const SYMBOL_BY_KEY = new Map(SYMBOLS.map((s) => [s.key, s]));

/** Resolve a component variant (`lib:<key>`) to its vendored symbol. */
export function symbolForVariant(variant: string): LibrarySymbolDef | undefined {
  return SYMBOL_BY_KEY.get(variant.startsWith('lib:') ? variant.slice(4) : variant);
}

const itemKey = (key: string) => `sym-${key.replace(/[^a-zA-Z0-9]+/g, '-')}`;

function toItem(sym: LibrarySymbolDef): LibraryItem {
  const src = SYMBOL_SOURCES[sym.source];
  const stdTag =
    sym.source === 'esl'
      ? sym.std === 'analog-iec'
        ? 'IEC'
        : sym.std === 'analog-ansi'
          ? 'ANSI'
          : 'Other'
      : '';
  return {
    key: itemKey(sym.key),
    kit: 'lib_symbol',
    title: stdTag ? `${sym.name} (${stdTag})` : sym.name,
    sub: `${src.title} · ${src.license}${sym.cat && sym.source !== 'esl' ? ` · ${sym.cat}` : ''}`,
    variant: `lib:${sym.key}`,
    props: {},
  };
}

export const SYMBOL_LIBRARY_GROUPS: LibraryGroup[] = [
  {
    key: 'lib_esl',
    title: 'ElectricalSymbolLibrary',
    shortTitle: 'Electrical',
    items: ESL_SYMBOLS.map((s) => toItem({ ...s, source: 'esl' })),
  },
  {
    key: 'lib_ssvg',
    title: 'SchematicSymbolsSVG',
    shortTitle: 'Symbols SVG',
    items: SSVG_SYMBOLS.map((s) => toItem({ ...s, source: 'ssvg' })),
  },
  {
    key: 'lib_ctikz',
    title: 'CircuiTikZ Designer',
    shortTitle: 'CircuiTikZ',
    items: CTIKZ_SYMBOLS.map((s) => toItem({ ...s, source: 'ctikz' })),
  },
];
