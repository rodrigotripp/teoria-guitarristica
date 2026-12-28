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
  if (chordFunction(interval, chord) !== 'extension') return INTERVAL_NAMES[interval] ?? '';
  if (interval === 2) return '9';
  if (interval === 5) return '11';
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
