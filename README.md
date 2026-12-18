# VoltLab Sim

Motor-control circuit editor and simulator.

- Live site: https://voltlab-sim-q5cbrv.freebuff.site
- Circuit Studio opens blank. Open an Example or a saved My Projects item to start.
- Stack: Vite, React, TypeScript, Tailwind CSS, GSAP, Chart.js, lucide-react, Freebuff Sites Worker and D1.

## Circuit Studio

- Blank start, examples list (21 circuits) and My Projects.
- Schematic, Wiring and 3D views, landscape and portrait sheet.
- Component library inside the editor, including Multimeter, Oscilloscope, Clamp meter and Logic analyzer as parts with probe terminals.
- Undo/redo, rotate left/right, duplicate, delete, grid snap, drag to pan, wheel and pinch zoom 20-220 percent.
- Editable properties for every part and wire, wire route bend, simulation speed 0.25x to 4x, DRC, fault injection and live readings.
- Save to My Projects and sync to the owner account; JSON import/export.

## Development

```bash
npm ci
npm run build
npm run dev
```

The full source code is imported into this repository by the `Import source` GitHub Action from the published archive.
