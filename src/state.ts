import { reactive } from './reactive';
import type { DiatonicChord } from './theory/chords';
import { defaultBuild } from './theory/builder';
import type { Key } from './theory/harmony';
import type { Notation } from './theory/notes';
import type { View } from './theory/shapes';
import type { Level } from './theory/level';

// Los paneles laterales son excluyentes: solo uno puede estar abierto
export type Panel = 'harmony' | 'train';

export type Display = '3d' | '2d';
export type LabelMode = 'notes' | 'intervals';

// Lo que eligió el usuario; null en los campos opcionales significa "sin filtro".
// Es reactivo: cualquier cambio, también anidado, marca el estado como pendiente de redibujar.
export const state = reactive({
  level: 'intermediate' as Level,
  display: '3d' as Display,
  root: 0,
  view: 'scale' as View,
  shape: 'Major',
  compare: null as string | null, // segunda escala o modo (misma tónica) con la que se compara `shape`
  build: defaultBuild(), // partes del acorde que se está construyendo (vista Build)
  degree: null as number | null, // grado del modo cuya tríada se muestra
  notation: 'letter' as Notation,
  flats: false, // escribe Bb en lugar de A#; lo fija la tonalidad elegida en el círculo
  labels: 'notes' as LabelMode,
  tuning: 0, // índice en TUNINGS
  stringSet: null as number | null, // null = todas las cuerdas
  inversion: null as number | null, // null = todas las inversiones
  fretWindow: null as number | null, // índice en FRET_WINDOWS; null = todos los trastes
  backdrop: false, // dibuja atenuada la escala de la tonalidad detrás del acorde
  focus: null as { string: number; fret: number } | null, // nota que el usuario pulsó en el mástil
  harmony: {
    key: { tonic: 0, quality: 'major' } as Key,
    sevenths: false,
    preset: null as number | null, // índice en PROGRESSIONS
  },
  // Progresión en curso. chords[index] siempre coincide con el acorde de los selectores;
  // si el usuario cambia esos selectores a mano, la progresión se descarta
  progression: null as { chords: DiatonicChord[]; index: number } | null,
  // Preferencias de sonido; son del usuario y no del estado de lo que está viendo, así que no van en la URL
  sound: { enabled: true, volume: 0.8, bpm: 90 },
  panel: null as Panel | null, // el panel abierto; Train es una sesión y no se guarda, Harmony sí
}, markDirty);

// Recalcular los marcadores en cada frame sería trabajo inútil: solo hace falta cuando cambia una opción.
// Cambiar `state` ya lo marca; `markDirty` es solo para lo que no vive en él (por ejemplo, si un bucle de sonido está en marcha).
let dirty = true;

export function markDirty(): void {
  dirty = true;
}

// Pulsar la nota ya elegida la suelta, para poder volver a la vista normal sin buscar otro control
export function toggleFocus(position: { string: number; fret: number } | null): void {
  const same = position && state.focus?.string === position.string && state.focus.fret === position.fret;
  state.focus = same ? null : position;
}

export function consumeDirty(): boolean {
  const wasDirty = dirty;
  dirty = false;
  return wasDirty;
}
