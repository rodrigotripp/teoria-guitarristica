import type { ChordShape } from './chords';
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
  // Un grupo de cuerdas que no cabe para este número de notas (pasa al cambiar de tríada a acorde de 7ª)
  if (bass < 0) return [];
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

const handCenter = (voicing: Voicing): number =>
  voicing.positions.reduce((sum, p) => sum + p.fret, 0) / voicing.positions.length;

// En cada acorde de la progresión elige la forma más cercana a la anterior: así la mano se mueve poco.
// startFret es dónde se busca la primera; un punto medio del mástil deja margen para moverse en ambos sentidos.
export function voiceProgression(
  chords: readonly ChordShape[],
  stringSet: number,
  maxFret: number,
  startFret: number,
  allowed: (voicing: Voicing) => boolean = () => true,
): (Voicing | undefined)[] {
  let goal = startFret;
  return chords.map((chord) => {
    const all = chordVoicings(chord.root, chord.intervals, stringSet, maxFret);
    const permitted = all.filter(allowed);
    // Si ninguna forma cabe en la zona elegida se usan todas: un hueco rompería la secuencia
    const candidates = permitted.length > 0 ? permitted : all;
    const best = candidates.reduce<Voicing | undefined>(
      (winner, voicing) =>
        !winner || Math.abs(handCenter(voicing) - goal) < Math.abs(handCenter(winner) - goal) ? voicing : winner,
      undefined,
    );
    if (best) goal = handCenter(best);
    return best;
  });
}
