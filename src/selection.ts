import { FRET_WINDOWS, FRETS, POSITIONS, STRINGS } from './config';
import type { FretWindow, Ring, Role } from './config';
import { degreeRootName, nameOf, spelledName } from './naming';
import { state } from './state';
import { buildIntervals } from './theory/builder';
import { chordFunction, diatonicChords } from './theory/chords';
import type { ChordShape, DiatonicChord } from './theory/chords';
import { keyScale } from './theory/harmony';
import { chordIntervalName, intervalName, scaleLabel } from './theory/intervals';
import { noteAt, pitchClasses, semitonesFrom, STANDARD_TUNING } from './theory/notes';
import { MODE_CHARACTERISTIC } from './theory/scales';
import { SHAPES } from './theory/shapes';
import { TUNINGS } from './theory/tunings';
import { chordVoicings, nearestVoicing, stringMotions, voiceProgression } from './theory/voicings';
import type { Voicing } from './theory/voicings';

export function currentTuning(): readonly number[] {
  return TUNINGS[state.tuning]?.strings ?? STANDARD_TUNING;
}

// Chord, Triad y el grado elegido en un modo producen lo mismo: un acorde que dibujar y filtrar
export function activeChord(): ChordShape | null {
  if (state.view === 'build') return { root: state.root, intervals: buildIntervals(state.build) };
  if (state.view === 'chord' || state.view === 'triad') {
    return { root: state.root, intervals: SHAPES[state.view][state.shape] ?? [] };
  }
  if (state.view === 'mode' && state.degree !== null) {
    const chord = diatonicChords(state.root, SHAPES.mode[state.shape] ?? [])[state.degree];
    return chord ? { root: chord.root, intervals: chord.intervals } : null;
  }
  return null;
}

export function activeFretWindow(): FretWindow | null {
  return state.fretWindow === null ? null : (FRET_WINDOWS[state.fretWindow] ?? null);
}

export interface ActiveComparison {
  name: string;
  intervals: readonly number[];
}

// Solo se compara una escala con otra escala, o un modo con otro modo, sobre la misma tónica.
// Si el valor guardado ya no sirve (cambió la vista o se eligió un acorde) simplemente no hay comparación.
export function activeComparison(): ActiveComparison | null {
  if (!state.compare || state.compare === state.shape || activeChord()) return null;
  if (state.view !== 'scale' && state.view !== 'mode') return null;
  const intervals = SHAPES[state.view][state.compare];
  return intervals ? { name: state.compare, intervals } : null;
}

const isInside = (fret: number, zone: FretWindow | null): boolean =>
  zone === null || (fret >= zone.from && fret <= zone.to);

const positionKey = (string: number, fret: number): string => `${string}:${fret}`;

// Se filtra por posición y no por nota: la misma nota existe en otras cuerdas fuera del grupo elegido.
// Una forma solo cuenta si cabe entera en la zona; mostrarla a medias confundiría más que ocultarla.
function voicingPositions(chord: ChordShape, stringSet: number, zone: FretWindow | null): Set<string> {
  const keys = new Set<string>();
  for (const voicing of chordVoicings(chord.root, chord.intervals, stringSet, FRETS, 4, currentTuning())) {
    if (state.inversion !== null && voicing.inversion !== state.inversion) continue;
    if (!voicing.positions.every((p) => isInside(p.fret, zone))) continue;
    for (const p of voicing.positions) keys.add(positionKey(p.string, p.fret));
  }
  return keys;
}

// En una progresión no se muestran todas las formas sino una por acorde: la más cercana a la del acorde anterior.
// El resultado se recuerda: tanto los marcadores como el panel lo necesitan y cambia solo si cambia la selección.
let voicingMemo: { key: string; voicings: (Voicing | undefined)[] } | null = null;

function progressionVoicings(
  progression: { chords: ChordShape[] },
  stringSet: number,
  zone: FretWindow | null,
): (Voicing | undefined)[] {
  const key = JSON.stringify([progression.chords.map((c) => [c.root, c.intervals]), stringSet, zone, state.tuning]);
  if (voicingMemo?.key === key) return voicingMemo.voicings;
  const start = zone ? (zone.from + zone.to) / 2 : 5;
  const voicings = voiceProgression(
    progression.chords,
    stringSet,
    FRETS,
    start,
    (v) => v.positions.every((p) => isInside(p.fret, zone)),
    currentTuning(),
  );
  voicingMemo = { key, voicings };
  return voicings;
}

const keysOf = (voicing: Voicing | undefined): Set<string> =>
  new Set((voicing?.positions ?? []).map((p) => positionKey(p.string, p.fret)));

export interface StringMove {
  string: number; // índice de cuerda (0 = la más grave)
  from: number;
  to: number;
  fromNote: number;
  toNote: number;
}

export interface ProgressionMotion {
  from: DiatonicChord;
  to: DiatonicChord;
  moves: StringMove[];
}

// Cómo pasa la mano del acorde anterior al actual; null si no hay forma que comparar
export function progressionMotion(): ProgressionMotion | null {
  const { progression, stringSet } = state;
  if (!progression || progression.index === 0 || stringSet === null) return null;
  const voicings = progressionVoicings(progression, stringSet, activeFretWindow());
  const previous = voicings[progression.index - 1];
  const current = voicings[progression.index];
  const from = progression.chords[progression.index - 1];
  const to = progression.chords[progression.index];
  if (!previous || !current || !from || !to) return null;
  const tuning = currentTuning();
  const moves = stringMotions(previous, current).map((m) => ({
    ...m,
    fromNote: noteAt(m.string, m.from, tuning),
    toNote: noteAt(m.string, m.to, tuning),
  }));
  return { from, to, moves };
}

function noteRole(interval: number, chord: ChordShape | null, characteristic: number | undefined): Role {
  if (chord) return chordFunction(interval, chord.intervals) ?? 'tone';
  if (interval === 0) return 'root';
  if (interval === characteristic) return 'characteristic';
  return 'tone';
}

export interface MarkerInfo {
  visible: boolean;
  role: Role;
  text: string; // lo que se escribe en la nota: su nombre o su intervalo, según Labels
  name: string; // el nombre de la nota, escrito por su grado
  ring: Ring | null;
}

// Posiciones de la forma actual y, de ellas, las que ya estaban en la forma anterior de la progresión
function chosenPositions(
  chord: ChordShape,
  stringSet: number,
  zone: FretWindow | null,
): { shown: Set<string>; held: Set<string> } {
  const progression = state.progression;
  if (!progression) return { shown: voicingPositions(chord, stringSet, zone), held: new Set() };

  const voicings = progressionVoicings(progression, stringSet, zone);
  const shown = keysOf(voicings[progression.index]);
  const before = keysOf(voicings[progression.index - 1]);
  return { shown, held: new Set([...shown].filter((key) => before.has(key))) };
}

// Nota (0-11) de la posición que el usuario pulsó, si hay alguna
export function focusedNote(): number | null {
  return state.focus ? noteAt(state.focus.string, state.focus.fret, currentTuning()) : null;
}

// Un solo cálculo para las vistas 3D y 2D: así nunca pueden mostrar cosas distintas
export function computeMarkers(): MarkerInfo[] {
  const intervals = SHAPES[state.view][state.shape] ?? [];
  const chord = activeChord();
  const comparison = activeComparison();
  const tuning = currentTuning();
  // Con un acorde a la vista, todo se mide desde su raíz y no desde la tónica del modo
  const shownRoot = chord?.root ?? state.root;
  const inShape = pitchClasses(shownRoot, chord?.intervals ?? intervals);
  const inOther = comparison ? pitchClasses(state.root, comparison.intervals) : null;
  const zone = activeFretWindow();
  const chosen = chord && state.stringSet !== null ? chosenPositions(chord, state.stringSet, zone) : null;
  const showingMode = state.view === 'mode' && !chord;
  // Al comparar, la nota característica de un solo modo confundiría: el color ya dice qué nota es de cuál
  const characteristic = showingMode && !comparison ? MODE_CHARACTERISTIC[state.shape] : undefined;
  const key = state.harmony.key;
  const backdropNotes = chord && state.backdrop ? pitchClasses(key.tonic, keyScale(key)) : null;
  const focus = focusedNote();

  // Cada nota se nombra por el grado que tiene en la escala a la que pertenece
  const degreeText = (note: number, scale: readonly number[]): string => scaleLabel(note, state.root, scale);
  // La raíz con la que se escriben las demás notas: la del acorde, que en un modo se escribe por su grado
  const rootName = shownRootName();
  const tonicName = nameOf(key.tonic);

  return POSITIONS.map(({ string, fret }) => {
    const note = noteAt(string, fret, tuning);
    const id = positionKey(string, fret);
    const inA = inShape.has(note);
    const inB = inOther?.has(note) ?? false;
    const inChosen = chosen ? chosen.shown.has(id) : (inA || inB) && isInside(fret, zone);
    const inBackdrop = !inChosen && backdropNotes !== null && backdropNotes.has(note) && isInside(fret, zone);
    const isFocus = focus === note;

    // Las notas que no pertenecen a la forma (fondo o la nota elegida en otro sitio) se miden desde su propia referencia
    let intervalText: string;
    if (!inChosen) intervalText = intervalName(note, inBackdrop ? key.tonic : shownRoot);
    else if (chord) intervalText = chordIntervalName(semitonesFrom(shownRoot, note), chord.intervals);
    else if (comparison && !inA) intervalText = degreeText(note, comparison.intervals);
    else intervalText = degreeText(note, intervals);

    // El fondo se escribe según su tonalidad; lo que no pertenece a nada que se esté mostrando, con la preferencia global
    const name = inChosen
      ? spelledName(rootName, note, intervalText)
      : inBackdrop
        ? spelledName(tonicName, note, scaleLabel(note, key.tonic, keyScale(key)))
        : nameOf(note);

    let role: Role;
    if (!inChosen) role = inBackdrop ? 'backdrop' : 'ghost';
    else if (comparison && semitonesFrom(state.root, note) !== 0) role = inA && inB ? 'tone' : inA ? 'onlyA' : 'onlyB';
    else role = noteRole(semitonesFrom(shownRoot, note), chord, characteristic);

    return {
      visible: inChosen || inBackdrop || isFocus,
      role,
      text: state.labels === 'intervals' ? intervalText : name,
      name,
      ring: isFocus ? 'focus' : chosen?.held.has(id) ? 'held' : null,
    };
  });
}

// Cómo se escribe la raíz de lo que se está mostrando. Un acorde construido sobre un grado de un modo toma su nombre
// de ese grado: el II de do mayor es Re y el bII de do frigio es Reb.
export function shownRootName(): string {
  const progression = state.progression;
  const step = progression?.chords[progression.index];
  if (step) {
    const key = state.harmony.key;
    return degreeRootName(key.tonic, keyScale(key), step.degree);
  }
  if (state.view === 'mode' && state.degree !== null) {
    return degreeRootName(state.root, SHAPES.mode[state.shape] ?? [], state.degree);
  }
  const chord = activeChord();
  const degree = chord ? keyDegreeOf(chord) : null;
  if (degree !== null) return degreeRootName(state.harmony.key.tonic, keyScale(state.harmony.key), degree);
  return nameOf(chord?.root ?? state.root);
}

const sameIntervals = (a: readonly number[], b: readonly number[]): boolean =>
  [...a].sort((x, y) => x - y).join() === [...b].sort((x, y) => x - y).join();

// Un acorde de la tonalidad del círculo de quintas se nombra por su grado en ella aunque se haya elegido a mano: el VII de
// Fa# mayor es Mi# y no Fa, igual que en la rejilla de acordes del panel
function keyDegreeOf(chord: ChordShape): number | null {
  const { tonic, quality } = state.harmony.key;
  for (const size of [3, 4]) {
    const match = diatonicChords(tonic, keyScale({ tonic, quality }), size).find(
      (c) => c.root === chord.root && sameIntervals(c.intervals, chord.intervals),
    );
    if (match) return match.degree;
  }
  return null;
}

// Cuántas cuerdas ocupa una forma del acorde activo; decide qué grupos de cuerdas se ofrecen
export function chordSize(): number {
  return activeChord()?.intervals.length ?? 0;
}

// La forma que suena. En una progresión es la que se ve; en un acorde suelto puede haber varias formas a la vez
// (o ninguna elegida), así que se toca la más cómoda: la más cercana al centro del mástil o de la zona elegida.
export function playableVoicing(): Voicing | null {
  const chord = activeChord();
  if (!chord) return null;
  const zone = activeFretWindow();
  // Sin grupo elegido, las cuerdas 2-4 en una tríada (o 2-5 en una 7ª): la forma más habitual
  if (chord.intervals.length > STRINGS) return null;
  const stringSet = state.stringSet ?? Math.min(1, STRINGS - chord.intervals.length);

  const progression = state.progression;
  if (progression) return progressionVoicings(progression, stringSet, zone)[progression.index] ?? null;

  const candidates = chordVoicings(chord.root, chord.intervals, stringSet, FRETS, 4, currentTuning()).filter(
    (v) =>
      (state.inversion === null || v.inversion === state.inversion) &&
      v.positions.every((p) => isInside(p.fret, zone)),
  );
  return nearestVoicing(candidates, zone ? (zone.from + zone.to) / 2 : 5) ?? null;
}
