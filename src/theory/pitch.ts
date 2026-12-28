import { mod12 } from './notes';

// Alturas MIDI de la afinación estándar: E2 A2 D3 G3 B3 E4, de la cuerda 6 a la 1
const STANDARD_MIDI = [40, 45, 50, 55, 59, 64] as const;

// Una afinación guarda solo la nota de cada cuerda (0-11). Para que suene hace falta la octava, y se toma la más
// cercana a la de la afinación estándar: así Drop D baja la cuerda 6 un tono (D2) y no la manda una octava arriba.
export function openStringMidi(tuning: readonly number[]): number[] {
  return tuning.map((note, i) => {
    const standard = STANDARD_MIDI[i] ?? 40;
    const delta = mod12(note - standard);
    return standard + (delta > 6 ? delta - 12 : delta);
  });
}

export function midiAt(stringIndex: number, fret: number, tuning: readonly number[]): number {
  return (openStringMidi(tuning)[stringIndex] ?? 40) + fret;
}

export function frequencyOf(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

// Alturas de una escala hacia arriba, empezando en la octava 3 (Do3 = 48), más la octava de la tónica para cerrarla
export function ascendingPitches(root: number, intervals: readonly number[]): number[] {
  const base = 48 + root;
  return [...intervals.map((interval) => base + interval), base + 12];
}
