import type { Circuit } from '../data/circuits';
import type { SimState } from '../simulation/engine';
import { DolSchematic } from './schematics/DolSchematic';
import { DahlanderSchematic, ReversingSchematic, StarDeltaSchematic } from './schematics/StarterSchematics';
import { CyclicSchematic, OffDelaySchematic, SequentialSchematic } from './schematics/TimerSchematics';
import { DcSchematic, SinglePhaseSchematic, TankSchematic, TrafficSchematic } from './schematics/ApplicationSchematics';

export function SchematicView({ circuit, state }: { circuit: Circuit; state: SimState }) {
  switch (circuit.kind) {
    case 'jog':
    case 'dol':
    case 'jog-run':
    case 'two-places':
    case 'lamps':
      return <DolSchematic circuit={circuit} state={state} />;
    case 'reversing':
    case 'limits':
      return <ReversingSchematic circuit={circuit} state={state} />;
    case 'star-delta':
      return <StarDeltaSchematic state={state} />;
    case 'dahlander':
      return <DahlanderSchematic state={state} />;
    case 'sequential':
      return <SequentialSchematic state={state} timed={false} />;
    case 'timed-sequential':
      return <SequentialSchematic state={state} timed />;
    case 'off-delay':
      return <OffDelaySchematic state={state} />;
    case 'cyclic':
      return <CyclicSchematic state={state} />;
    case 'traffic':
      return <TrafficSchematic state={state} />;
    case 'tank':
      return <TankSchematic state={state} />;
    case 'dc':
      return <DcSchematic state={state} />;
    case 'single-phase':
      return <SinglePhaseSchematic state={state} />;
    default:
      return null;
  }
}
