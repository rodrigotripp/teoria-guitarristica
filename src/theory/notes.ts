export const NOTES = {
  letter: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
  solfege: ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'],
} as const;

export type Notation = keyof typeof NOTES;

// El % de JS devuelve negativos con restas; las notas son un ciclo de 12 y siempre las queremos en 0-11
export function mod12(n: number): number {
  return ((n % 12) + 12) % 12;
}

export function semitonesFrom(root: number, note: number): number {
  return mod12(note - root);
}

// Las notas son números 0-11 (semitonos desde Do): así escalas y acordes se reducen a sumas
export function noteName(note: number, notation: Notation): string {
  return NOTES[notation][mod12(note)] ?? '';
}

// El índice 0 es la cuerda 6 y el 5 la cuerda 1; es el inverso de cómo las numera un guitarrista
export const OPEN_STRINGS = [4, 9, 2, 7, 11, 4] as const;

export function noteAt(stringIndex: number, fret: number): number {
  return mod12((OPEN_STRINGS[stringIndex] ?? 0) + fret);
}

export function pitchClasses(root: number, intervals: readonly number[]): Set<number> {
  return new Set(intervals.map((interval) => mod12(root + interval)));
}
