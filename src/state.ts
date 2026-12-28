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
  labels: 'notes' as LabelMode,
  stringSet: null as number | null, // null = todas las cuerdas
  inversion: null as number | null, // null = todas las inversiones
  fretWindow: null as number | null, // índice en FRET_WINDOWS; null = todos los trastes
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
