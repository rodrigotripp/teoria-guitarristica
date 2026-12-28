import { CHORDS, TRIADS } from './chords';
import { MODES, SCALES } from './scales';

export type View = 'scale' | 'mode' | 'chord' | 'triad';

export const SHAPES: Record<View, Record<string, readonly number[]>> = {
  scale: SCALES,
  mode: MODES,
  chord: CHORDS,
  triad: TRIADS,
};
