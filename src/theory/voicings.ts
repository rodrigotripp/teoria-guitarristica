import { noteAt, pitchClasses, semitonesFrom } from './notes';

export interface TriadVoicing {
  inversion: number; // 0 = fundamental, 1 = primera inversión, 2 = segunda
  positions: { string: number; fret: number }[];
}

// Una nota por cuerda en tres cuerdas contiguas. stringSet 0 = cuerdas 1-3 ... 3 = cuerdas 4-6.
// maxSpan limita la distancia entre trastes para que la forma sea tocable con una mano.
export function triadVoicings(
  root: number,
  intervals: readonly number[],
  stringSet: number,
  maxFret: number,
  maxSpan = 4,
): TriadVoicing[] {
  // Los índices de cuerda crecen hacia las agudas, al revés que los números de cuerda de stringSet
  const bass = 3 - stringSet;
  const strings = [bass, bass + 1, bass + 2];
  const tones = pitchClasses(root, intervals);
  const voicings: TriadVoicing[] = [];

  for (let f0 = 0; f0 <= maxFret; f0++) {
    for (let f1 = 0; f1 <= maxFret; f1++) {
      for (let f2 = 0; f2 <= maxFret; f2++) {
        const frets = [f0, f1, f2];
        if (Math.max(...frets) - Math.min(...frets) > maxSpan) continue;
        const notes = strings.map((s, i) => noteAt(s, frets[i] ?? 0));
        // Una nota repetida dejaría fuera una de las tres notas: no sería una tríada completa
        if (new Set(notes).size !== 3 || !notes.every((n) => tones.has(n))) continue;
        const bassInterval = semitonesFrom(root, notes[0] ?? 0);
        voicings.push({
          inversion: intervals.indexOf(bassInterval),
          positions: strings.map((s, i) => ({ string: s, fret: frets[i] ?? 0 })),
        });
      }
    }
  }
  return voicings;
}
