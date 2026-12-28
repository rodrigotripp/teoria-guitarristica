export const NOTES = {
  letter: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
  solfege: ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'],
} as const;

const FLAT_NOTES = {
  letter: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'],
  solfege: ['Do', 'Reb', 'Re', 'Mib', 'Mi', 'Fa', 'Solb', 'Sol', 'Lab', 'La', 'Sib', 'Si'],
} as const;

export type Notation = keyof typeof NOTES;

// El % de JS devuelve negativos con restas; las notas son un ciclo de 12 y siempre las queremos en 0-11
export function mod12(n: number): number {
  return ((n % 12) + 12) % 12;
}

export function semitonesFrom(root: number, note: number): number {
  return mod12(note - root);
}

// Las notas son números 0-11 (semitonos desde Do): así escalas y acordes se reducen a sumas.
// La misma nota se escribe distinto según la tonalidad (Ab en una tonalidad de bemoles, G# en una de sostenidos)
export function noteName(note: number, notation: Notation, flats = false): string {
  return (flats ? FLAT_NOTES : NOTES)[notation][mod12(note)] ?? '';
}

// Afinación estándar, de la cuerda 6 (Mi grave) a la 1 (Mi agudo): el índice 0 es la cuerda 6 y el 5 la cuerda 1,
// al revés de como las numera un guitarrista. Cada afinación guarda solo la nota de cada cuerda al aire
export const STANDARD_TUNING: readonly number[] = [4, 9, 2, 7, 11, 4];

export function noteAt(stringIndex: number, fret: number, tuning: readonly number[] = STANDARD_TUNING): number {
  return mod12((tuning[stringIndex] ?? 0) + fret);
}

export function pitchClasses(root: number, intervals: readonly number[]): Set<number> {
  return new Set(intervals.map((interval) => mod12(root + interval)));
}
