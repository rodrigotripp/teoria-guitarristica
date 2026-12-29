import type { ChordFunction } from './theory/chords';

export const FRETS = 15;
export const STRINGS = 6;
export const BOARD_OVERHANG = 0.6; // el tablero sigue un poco más allá del último traste

// Más largo que una guitarra real para que los trastes altos no queden diminutos en pantalla
const SCALE_LENGTH = 36;

// Cada traste recorta la cuerda por un factor 2^(1/12), igual que una guitarra real
export function fretX(n: number): number {
  return SCALE_LENGTH * (1 - 2 ** (-n / 12));
}

// Centro del hueco entre los trastes fret-1 y fret, donde se apoya el dedo
export function fretMid(fret: number): number {
  return (fretX(fret - 1) + fretX(fret)) / 2;
}

export const BOARD_END = fretX(FRETS) + BOARD_OVERHANG;

// El orden importa: computeMarkers y los marcadores 3D y 2D se recorren en paralelo por índice
export const POSITIONS = Array.from({ length: STRINGS }, (_, string) =>
  Array.from({ length: FRETS + 1 }, (_, fret) => ({ string, fret })),
).flat();

// Los puntos del mástil; el traste 12 lleva dos
export const INLAYS = [
  { fret: 3, double: false },
  { fret: 5, double: false },
  { fret: 7, double: false },
  { fret: 9, double: false },
  { fret: 12, double: true },
  { fret: 15, double: false },
];

export interface FretWindow {
  from: number;
  to: number;
}

// Zonas de 5 trastes, el alcance de una mano; se solapan para que ninguna forma quede partida entre dos
export const FRET_WINDOWS: FretWindow[] = [
  { from: 0, to: 4 },
  { from: 3, to: 7 },
  { from: 5, to: 9 },
  { from: 7, to: 11 },
  { from: 9, to: 13 },
  { from: 11, to: 15 },
];

export type Role = ChordFunction | 'characteristic' | 'tone' | 'backdrop' | 'ghost' | 'onlyA' | 'onlyB';

// Compartidos por las vistas 3D y 2D para que un color signifique lo mismo en ambas
export const ROLE_COLORS: Record<Role, string> = {
  root: '#f59e0b',
  third: '#60a5fa',
  fifth: '#4ade80',
  seventh: '#c084fc',
  suspended: '#facc15',
  extension: '#2dd4bf',
  characteristic: '#f472b6',
  tone: '#4ade80',
  backdrop: '#94a3b8',
  ghost: '#475569',
  onlyA: '#38bdf8',
  onlyB: '#fb7185',
};

export const ROLE_LABELS: Record<Role, string> = {
  root: 'Root',
  third: '3rd',
  fifth: '5th',
  seventh: '7th',
  suspended: '2nd / 4th',
  extension: '6th / 9th / 11th / 13th',
  characteristic: 'Characteristic',
  tone: 'Scale note',
  backdrop: 'Key scale',
  ghost: 'Same note elsewhere',
  onlyA: 'Only in A',
  onlyB: 'Only in B',
};

// Aros que se dibujan sobre una nota: el dedo que se queda entre dos acordes, y la nota que el usuario eligió
export type Ring = 'held' | 'focus';
export const RING_COLORS: Record<Ring, string> = { held: '#ffffff', focus: '#facc15' };

export const OPEN_ZONE_COLOR = '#4ade80';
export const WOOD_COLOR = '#5c3a21';
export const INLAY_COLOR = '#e8e0c8';
export const STRING_COLOR = '#d9d9d9';
