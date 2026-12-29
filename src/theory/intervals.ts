import { chordFunction } from './chords';
import { semitonesFrom } from './notes';

const INTERVAL_NAMES = ['R', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7'] as const;

export function intervalName(note: number, root: number): string {
  return INTERVAL_NAMES[semitonesFrom(root, note)] ?? '';
}

// Dentro de un acorde las extensiones se nombran como tales: el 2 es una 9ª, el 4 una 11ª, y el 6 una 6ª o una 13ª
export function chordIntervalName(interval: number, chord: readonly number[]): string {
  // En un acorde disminuido el 9 es una 7ª bemol doble: llamarlo 6 contradice su propia función
  if (interval === 9 && chord.includes(3) && chord.includes(6)) return 'bb7';
  // Sin 5ª justa, el 8 de un acorde con 3ª mayor es la 5ª aumentada, no una 6ª bemol
  if (interval === 8 && chord.includes(4) && !chord.includes(7)) return '#5';
  if (chordFunction(interval, chord) !== 'extension') return INTERVAL_NAMES[interval] ?? '';
  if (interval === 1) return 'b9';
  if (interval === 3) return '#9';
  if (interval === 2) return '9';
  if (interval === 5) return '11';
  if (interval === 6) return '#11';
  if (interval === 8) return 'b13';
  return chord.some((i) => i === 10 || i === 11) ? '13' : '6';
}

const MAJOR_DEGREES = [0, 2, 4, 5, 7, 9, 11] as const;

// En un modo el nombre sale del grado y no solo de los semitonos: en Lydian el 4º grado es #4, no b5
export function degreeName(note: number, root: number, intervals: readonly number[]): string {
  const semitones = semitonesFrom(root, note);
  const index = intervals.indexOf(semitones);
  if (index < 0) return intervalName(note, root);
  if (index === 0) return 'R';
  const diff = semitones - (MAJOR_DEGREES[index] ?? semitones);
  return (diff < 0 ? 'b' : diff > 0 ? '#' : '') + (index + 1);
}

// Una escala de 7 notas tiene un grado por letra y se nombra por grado; las demás (pentatónicas, blues, tonos enteros)
// no tienen correspondencia grado a grado y se nombran por intervalo
export function scaleLabel(note: number, root: number, intervals: readonly number[]): string {
  return intervals.length === 7 ? degreeName(note, root, intervals) : intervalName(note, root);
}

export interface TrainingInterval {
  name: string;
  short: string;
  semitones: number;
  character: string; // cómo suena, para recordarlo sin depender de una canción
}

// De menor a mayor: con todas las opciones visibles, cada intervalo queda siempre en el mismo sitio
export const TRAINING_INTERVALS: readonly TrainingInterval[] = [
  { name: 'Minor 2nd', short: 'm2', semitones: 1, character: 'The smallest step: tense and clashing, it wants to resolve.' },
  { name: 'Major 2nd', short: 'M2', semitones: 2, character: 'A whole step: open and neutral, like the first two notes of a major scale.' },
  { name: 'Minor 3rd', short: 'm3', semitones: 3, character: 'Dark and soft: the interval that makes a chord minor.' },
  { name: 'Major 3rd', short: 'M3', semitones: 4, character: 'Bright and stable: the interval that makes a chord major.' },
  { name: 'Perfect 4th', short: 'P4', semitones: 5, character: 'Open and suspended: it leans down toward the 3rd.' },
  { name: 'Tritone', short: 'b5', semitones: 6, character: 'Unstable and ambiguous: the tension at the heart of a dominant 7th.' },
  { name: 'Perfect 5th', short: 'P5', semitones: 7, character: 'Hollow and strong: the sound of a power chord.' },
  { name: 'Minor 6th', short: 'm6', semitones: 8, character: 'Bittersweet and yearning: wide, but with a dark edge.' },
  { name: 'Major 6th', short: 'M6', semitones: 9, character: 'Warm and open: sweet and spacious.' },
  { name: 'Minor 7th', short: 'm7', semitones: 10, character: 'Bluesy and unresolved: the 7th of every dominant chord.' },
  { name: 'Major 7th', short: 'M7', semitones: 11, character: 'Shimmering and restless: one half step short of the octave.' },
  { name: 'Octave', short: 'P8', semitones: 12, character: 'The same note, higher: the two pitches blend into one.' },
];
