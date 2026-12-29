import { CHORDS, TRIADS } from './chords';
import { MODES, SCALES } from './scales';

export type View = 'scale' | 'mode' | 'chord' | 'triad' | 'build';

// "build" no tiene catálogo: sus intervalos salen de lo que el usuario monta, no de un nombre
export const SHAPES: Record<View, Record<string, readonly number[]>> = {
  scale: SCALES,
  mode: MODES,
  chord: CHORDS,
  triad: TRIADS,
  build: {},
};
