import { noteAt, OPEN_STRINGS, pitchClasses, semitonesFrom } from './notes';

export interface Voicing {
  inversion: number; // 0 = fundamental, 1 = primera inversión, etc.
  positions: { string: number; fret: number }[];
}

// Una nota del acorde por cuerda, en tantas cuerdas contiguas como notas tenga.
// stringSet 0 = las cuerdas más agudas (1-3 en una tríada, 1-4 en un acorde de 7ª), y sube hacia las graves.
// maxSpan limita la distancia entre trastes para que la forma sea tocable con una mano.
export function chordVoicings(
  root: number,
  intervals: readonly number[],
  stringSet: number,
  maxFret: number,
  maxSpan = 4,
): Voicing[] {
  const count = intervals.length;
  // Los índices de cuerda crecen hacia las agudas, al revés que los números de cuerda de stringSet
  const bass = OPEN_STRINGS.length - count - stringSet;
  const tones = pitchClasses(root, intervals);
  const voicings: Voicing[] = [];
  const frets: number[] = [];
  const notes: number[] = [];

  // Se poda en cada cuerda: descartar pronto las notas ajenas o repetidas evita explorar millones de combinaciones
  function place(i: number): void {
    if (i === count) {
      voicings.push({
        inversion: intervals.indexOf(semitonesFrom(root, notes[0] ?? 0)),
        positions: frets.map((fret, k) => ({ string: bass + k, fret })),
      });
      return;
    }
    for (let fret = 0; fret <= maxFret; fret++) {
      const note = noteAt(bass + i, fret);
      if (!tones.has(note) || notes.slice(0, i).includes(note)) continue;
      frets[i] = fret;
      notes[i] = note;
      if (Math.max(...frets.slice(0, i + 1)) - Math.min(...frets.slice(0, i + 1)) > maxSpan) continue;
      place(i + 1);
    }
    frets.length = i;
    notes.length = i;
  }

  place(0);
  return voicings;
}
