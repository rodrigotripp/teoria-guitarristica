import type { DiatonicChord } from './theory/chords';
import type { Key } from './theory/harmony';
import type { Notation } from './theory/notes';
import type { View } from './theory/shapes';

export type Display = '3d' | '2d';
export type LabelMode = 'notes' | 'intervals';

// Lo que eligió el usuario; null en los campos opcionales significa "sin filtro"
export const state = {
  display: '3d' as Display,
  root: 0,
  view: 'scale' as View,
  shape: 'Major',
  degree: null as number | null, // grado del modo cuya tríada se muestra
  notation: 'letter' as Notation,
  flats: false, // escribe Bb en lugar de A#; lo fija la tonalidad elegida en el círculo
  labels: 'notes' as LabelMode,
  stringSet: null as number | null, // null = todas las cuerdas
  inversion: null as number | null, // null = todas las inversiones
  fretWindow: null as number | null, // índice en FRET_WINDOWS; null = todos los trastes
  harmony: {
    open: false,
    key: { tonic: 0, quality: 'major' } as Key,
    sevenths: false,
    preset: null as number | null, // índice en PROGRESSIONS
  },
  // Progresión en curso. chords[index] siempre coincide con el acorde de los selectores;
  // si el usuario cambia esos selectores a mano, la progresión se descarta
  progression: null as { chords: DiatonicChord[]; index: number } | null,
};

// Recalcular los marcadores en cada frame sería trabajo inútil: solo hace falta cuando cambia una opción
let dirty = true;

export function markDirty(): void {
  dirty = true;
}

export function consumeDirty(): boolean {
  const wasDirty = dirty;
  dirty = false;
  return wasDirty;
}
