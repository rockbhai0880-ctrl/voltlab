# Installed symbol libraries

These open-source symbol libraries are vendored as inline SVG inside VoltLab Circuit Studio.
They are used as graphic symbol stamps (Add Components → Electrical / Symbols SVG / CircuiTikZ).

| Folder data | Source | License |
| --- | --- | --- |
| `eslData.ts` | [basverdoes/ElectricalSymbolLibrary](https://github.com/basverdoes/ElectricalSymbolLibrary) (`src/symbols/**`, 74 symbols, ANSI + IEC) | CC0 1.0 Universal (symbol files) |
| `ssvgData.ts` | [sjgallagher2/SchematicSymbolsSVG](https://github.com/sjgallagher2/SchematicSymbolsSVG) (`Symbols.svg`, Generic set, 47 symbols) | MIT |
| `ctikzData.ts` | [Circuit2TikZ/CircuiTikZ-Designer](https://github.com/Circuit2TikZ/CircuiTikZ-Designer) drawing engine, shapes from [circuitikz/circuitikz](https://github.com/circuitikz/circuitikz) 1.8.7 (105 pre-rendered symbols) | GPL-3.0 (engine) / LPPL 1.3c or GPL (shapes) |

Notes:

- Symbol colours were changed to `currentColor` so symbols fit the dark drafting stage.
- CircuiTikZ symbols were pre-rendered to SVG path data with the CircuiTikZ-Designer runtime;
  the app does not embed the CircuiTikZ-Designer application or its TeX code.
- Licensing: review before redistributing. CC0 and MIT are permissive; the CircuiTikZ Designer
  engine and CircuiTikZ shapes carry copyleft terms.
