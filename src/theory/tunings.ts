import { mod12, STANDARD_TUNING } from './notes';

export interface Tuning {
  name: string;
  strings: readonly number[]; // de la cuerda 6 a la 1
}

export const TUNINGS: Tuning[] = [
  { name: 'Standard (E A D G B E)', strings: STANDARD_TUNING },
  { name: 'Half step down (Eb)', strings: [3, 8, 1, 6, 10, 3] },
  { name: 'Drop D (D A D G B E)', strings: [2, 9, 2, 7, 11, 4] },
  { name: 'DADGAD', strings: [2, 9, 2, 7, 9, 2] },
  { name: 'Open G (D G D G B D)', strings: [2, 7, 2, 7, 11, 2] },
  { name: 'Open D (D A D F# A D)', strings: [2, 9, 2, 6, 9, 2] },
];

// Las explicaciones sobre quintas y cuartas valen mientras las cuerdas guarden las distancias de la afinación estándar
export function hasStandardSpacing(tuning: readonly number[]): boolean {
  return tuning.every(
    (note, i) => i === 0 || mod12(note - (tuning[i - 1] ?? 0)) === mod12((STANDARD_TUNING[i] ?? 0) - (STANDARD_TUNING[i - 1] ?? 0)),
  );
}
