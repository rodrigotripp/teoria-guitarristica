import { FRET_WINDOWS, FRETS, POSITIONS, STRINGS } from './config';
import type { FretWindow, Ring, Role } from './config';
import { nameOf } from './naming';
import { state } from './state';
import { chordFunction, diatonicChords } from './theory/chords';
import type { ChordShape, DiatonicChord } from './theory/chords';
import { keyScale } from './theory/harmony';
import { chordIntervalName, degreeName, intervalName } from './theory/intervals';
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
  text: string;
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
  const tuning = currentTuning();
  // Con un acorde a la vista, todo se mide desde su raíz y no desde la tónica del modo
  const shownRoot = chord?.root ?? state.root;
  const inShape = pitchClasses(shownRoot, chord?.intervals ?? intervals);
  const zone = activeFretWindow();
  const chosen = chord && state.stringSet !== null ? chosenPositions(chord, state.stringSet, zone) : null;
  const showingMode = state.view === 'mode' && !chord;
  const characteristic = showingMode ? MODE_CHARACTERISTIC[state.shape] : undefined;
  const key = state.harmony.key;
  const backdropNotes = chord && state.backdrop ? pitchClasses(key.tonic, keyScale(key)) : null;
  const focus = focusedNote();

  return POSITIONS.map(({ string, fret }) => {
    const note = noteAt(string, fret, tuning);
    const id = positionKey(string, fret);
    const inChosen = chosen ? chosen.shown.has(id) : inShape.has(note) && isInside(fret, zone);
    const inBackdrop = !inChosen && backdropNotes !== null && backdropNotes.has(note) && isInside(fret, zone);
    const isFocus = focus === note;

    // Las notas que no pertenecen a la forma (fondo o la nota elegida en otro sitio) se miden desde su propia referencia
    let intervalText: string;
    if (!inChosen) intervalText = intervalName(note, inBackdrop ? key.tonic : shownRoot);
    else if (chord) intervalText = chordIntervalName(semitonesFrom(shownRoot, note), chord.intervals);
    else intervalText = showingMode ? degreeName(note, state.root, intervals) : intervalName(note, shownRoot);

    return {
      visible: inChosen || inBackdrop || isFocus,
      role: inChosen ? noteRole(semitonesFrom(shownRoot, note), chord, characteristic) : inBackdrop ? 'backdrop' : 'ghost',
      text: state.labels === 'intervals' ? intervalText : nameOf(note),
      ring: isFocus ? 'focus' : chosen?.held.has(id) ? 'held' : null,
    };
  });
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
