import type { ReactNode } from 'react';
import type { Circuit } from '../data/circuits';
import type { SimState } from '../simulation/engine';
import { DolWiring } from './wiring/DolWiring';
import { DahlanderWiring, ReversingWiring, StarDeltaWiring } from './wiring/StarterWiring';
import { SequencerWiring, SingleLoadWiring, TankWiring, TrafficWiring } from './wiring/ProcessWiring';
import { DcWiring, SinglePhaseWiring } from './wiring/DcSingleWiring';
import { PlcWiring } from './wiring/PlcWiring';
import { WireLegendBar } from './wiring/shared';

export function WiringView({ circuit, state }: { circuit: Circuit; state: SimState }) {
  let diagram: ReactNode = null;
  switch (circuit.kind) {
    case 'jog':
    case 'dol':
    case 'jog-run':
    case 'two-places':
    case 'lamps':
      diagram = <DolWiring circuit={circuit} state={state} />;
      break;
    case 'reversing':
    case 'limits':
      diagram = <ReversingWiring state={state} limits={circuit.kind === 'limits'} />;
      break;
    case 'star-delta':
      diagram = <StarDeltaWiring state={state} />;
      break;
    case 'dahlander':
      diagram = <DahlanderWiring state={state} />;
      break;
    case 'sequential':
    case 'timed-sequential':
      diagram = <SequencerWiring id={circuit.id} state={state} />;
      break;
    case 'off-delay':
    case 'cyclic':
      diagram = <SingleLoadWiring id={circuit.id} state={state} />;
      break;
    case 'traffic':
      diagram = <TrafficWiring state={state} />;
      break;
    case 'tank':
      diagram = <TankWiring state={state} />;
      break;
    case 'dc':
      diagram = <DcWiring state={state} />;
      break;
    case 'single-phase':
      diagram = <SinglePhaseWiring state={state} />;
      break;
    default:
      diagram = <PlcWiring id={circuit.id} state={state} />;
  }
  return (
    <div className="wiring-wrap">
      <WireLegendBar />
      {diagram}
    </div>
  );
}
