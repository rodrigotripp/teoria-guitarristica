import { midiAt, openStringMidi } from './pitch';
import { chordVoicings, nearestVoicing } from './voicings';
import type { Voicing } from './voicings';

export type Rng = () => number;

// Las formas del ejercicio se buscan en la primera parte del mástil: más allá del traste 12 todo suena muy agudo
const MAX_FRET = 12;

function pick<T>(items: readonly T[], rng: Rng): T | undefined {
  return items[Math.floor(rng() * items.length)];
}

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

// Solo posición fundamental: una inversión cambiaría el carácter del acorde y el ejercicio sería sobre otra cosa
function rootPositionVoicings(root: number, intervals: readonly number[], tuning: readonly number[]): Voicing[] {
  const sets = tuning.length - intervals.length + 1;
  return Array.from({ length: Math.max(0, sets) }, (_, set) =>
    chordVoicings(root, intervals, set, MAX_FRET, 4, tuning),
  )
    .flat()
    .filter((voicing) => voicing.inversion === 0);
}

// Dónde está una forma en el mástil: su cuerda grave y el traste medio de la mano
export interface Anchor {
  bass: number;
  center: number;
}

export function anchorOf(voicing: Voicing): Anchor {
  const frets = voicing.positions.map((p) => p.fret);
  return {
    bass: voicing.positions[0]?.string ?? 0,
    center: frets.reduce((sum, fret) => sum + fret, 0) / Math.max(1, frets.length),
  };
}

// Con `near` se busca la forma más parecida a otra (misma cuerda grave y misma zona): así, al comparar dos acordes
// lo único que cambia es el acorde y no el sitio del mástil ni el registro, que también se oirían.
export function chooseVoicing(
  root: number,
  intervals: readonly number[],
  tuning: readonly number[],
  rng: Rng,
  near?: Anchor,
): Voicing | null {
  const all = rootPositionVoicings(root, intervals, tuning);
  if (all.length === 0) return null;
  if (!near) return pick(all, rng) ?? null;
  const sameBass = all.filter((voicing) => voicing.positions[0]?.string === near.bass);
  return nearestVoicing(sameBass.length > 0 ? sameBass : all, near.center) ?? null;
}

// Con todas las opciones se mantiene el orden del catálogo: así cada respuesta está siempre en el mismo sitio
export function chooseOptions(names: readonly string[], answer: string, optionCount: number, rng: Rng): string[] {
  if (optionCount >= names.length) return [...names];
  return shuffle([answer, ...shuffle(names.filter((name) => name !== answer), rng).slice(0, optionCount - 1)], rng);
}

export interface Question {
  root: number;
  answer: string;
  voicing: Voicing;
  options: string[];
}

export interface QuestionSettings {
  chords: Record<string, readonly number[]>; // el conjunto del que sale el acorde y sus distractores
  optionCount: number; // cuántas respuestas se muestran; si no es menor que el conjunto, se muestran todas
  tuning: readonly number[];
  rng: Rng;
  previous?: string; // no se repite el acorde anterior: dos seguidos iguales no entrenan nada
}

export function makeQuestion({ chords, optionCount, tuning, rng, previous }: QuestionSettings): Question | null {
  const names = Object.keys(chords);
  const candidates = names.length > 1 ? names.filter((name) => name !== previous) : names;

  // Si una raíz no da ninguna forma tocable (afinaciones raras) se prueba con otra en lugar de fallar
  for (let attempt = 0; attempt < 12; attempt++) {
    const answer = pick(candidates, rng);
    const intervals = answer ? chords[answer] : undefined;
    if (!answer || !intervals) return null;
    const root = Math.floor(rng() * 12);
    const voicing = chooseVoicing(root, intervals, tuning, rng);
    if (!voicing) continue;
    return { root, answer, voicing, options: chooseOptions(names, answer, optionCount, rng) };
  }
  return null;
}

export interface PlacedNote {
  string: number;
  fret: number;
  midi: number;
}

export type Direction = 'up' | 'down' | 'together';

export interface IntervalQuestion {
  answer: string;
  semitones: number;
  low: PlacedNote;
  high: PlacedNote;
  direction: Direction;
  options: string[];
}

// Dos notas a una distancia dada que se pueden tocar sin saltar de una punta del mástil a la otra: hasta tres cuerdas
// de separación y, si se puede, a un alcance de mano. Si una afinación rara no deja ninguna así, se afloja el alcance.
const MAX_STRING_GAP = 3;
const MAX_HAND_SPAN = 5;

export function intervalPlacements(
  semitones: number,
  tuning: readonly number[],
): { low: PlacedNote; high: PlacedNote }[] {
  const open = openStringMidi(tuning);
  const all: { low: PlacedNote; high: PlacedNote }[] = [];
  for (let s1 = 0; s1 < tuning.length; s1++) {
    for (let f1 = 0; f1 <= MAX_FRET; f1++) {
      const low = { string: s1, fret: f1, midi: midiAt(s1, f1, tuning) };
      for (let s2 = Math.max(0, s1 - MAX_STRING_GAP); s2 <= Math.min(tuning.length - 1, s1 + MAX_STRING_GAP); s2++) {
        const f2 = low.midi + semitones - (open[s2] ?? 0);
        if (f2 >= 0 && f2 <= MAX_FRET) all.push({ low, high: { string: s2, fret: f2, midi: low.midi + semitones } });
      }
    }
  }
  const reachable = all.filter(({ low, high }) => Math.abs(low.fret - high.fret) <= MAX_HAND_SPAN);
  return reachable.length > 0 ? reachable : all;
}

// Las alturas en el orden en que suenan; "together" las toca a la vez
export function intervalPitches(low: number, high: number, direction: Direction): number[] {
  return direction === 'down' ? [high, low] : [low, high];
}

export interface IntervalQuestionSettings {
  intervals: Record<string, number>; // nombre → semitonos
  optionCount: number;
  tuning: readonly number[];
  rng: Rng;
  direction: Direction | 'mixed';
  previous?: string;
}

export function makeIntervalQuestion({
  intervals,
  optionCount,
  tuning,
  rng,
  direction,
  previous,
}: IntervalQuestionSettings): IntervalQuestion | null {
  const names = Object.keys(intervals);
  const candidates = names.length > 1 ? names.filter((name) => name !== previous) : names;
  const answer = pick(candidates, rng);
  const semitones = answer ? intervals[answer] : undefined;
  if (!answer || semitones === undefined) return null;
  const placement = pick(intervalPlacements(semitones, tuning), rng);
  if (!placement) return null;
  const resolved = direction === 'mixed' ? (pick<Direction>(['up', 'down', 'together'], rng) ?? 'up') : direction;
  return { answer, semitones, ...placement, direction: resolved, options: chooseOptions(names, answer, optionCount, rng) };
}
