import type { ChordShape } from './chords';
import { noteAt, pitchClasses, semitonesFrom, STANDARD_TUNING } from './notes';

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
  tuning: readonly number[] = STANDARD_TUNING,
): Voicing[] {
  const count = intervals.length;
  // Un acorde con más notas que cuerdas no cabe en una forma de una nota por cuerda
  if (count > tuning.length) return [];
  // Los índices de cuerda crecen hacia las agudas, al revés que los números de cuerda de stringSet
  const bass = tuning.length - count - stringSet;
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
      const note = noteAt(bass + i, fret, tuning);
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

// De varias formas posibles, la que deja la mano más cerca de un traste objetivo
export function nearestVoicing(candidates: readonly Voicing[], goal: number): Voicing | undefined {
  return candidates.reduce<Voicing | undefined>(
    (winner, voicing) =>
      !winner || Math.abs(handCenter(voicing) - goal) < Math.abs(handCenter(winner) - goal) ? voicing : winner,
    undefined,
  );
}

export interface StringMotion {
  string: number;
  from: number; // traste en el acorde anterior
  to: number; // traste en el acorde actual
}

// Qué hace cada cuerda entre dos formas. En una misma cuerda, la diferencia de trastes es exactamente
// la diferencia de altura en semitonos, y si no cambia, el dedo se queda: es un ancla.
export function stringMotions(previous: Voicing, current: Voicing): StringMotion[] {
  return current.positions.flatMap((position) => {
    const before = previous.positions.find((p) => p.string === position.string);
    return before ? [{ string: position.string, from: before.fret, to: position.fret }] : [];
  });
}

// En cada acorde de la progresión elige la forma más cercana a la anterior: así la mano se mueve poco.
// startFret es dónde se busca la primera; un punto medio del mástil deja margen para moverse en ambos sentidos.
export function voiceProgression(
  chords: readonly ChordShape[],
  stringSet: number,
  maxFret: number,
  startFret: number,
  allowed: (voicing: Voicing) => boolean = () => true,
  tuning: readonly number[] = STANDARD_TUNING,
): (Voicing | undefined)[] {
  let goal = startFret;
  return chords.map((chord) => {
    const all = chordVoicings(chord.root, chord.intervals, stringSet, maxFret, 4, tuning);
    const permitted = all.filter(allowed);
    // Si ninguna forma cabe en la zona elegida se usan todas: un hueco rompería la secuencia
    const candidates = permitted.length > 0 ? permitted : all;
    const best = nearestVoicing(candidates, goal);
    if (best) goal = handCenter(best);
    return best;
  });
}
