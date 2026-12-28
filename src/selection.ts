import { FRET_WINDOWS, FRETS, POSITIONS } from './config';
import type { FretWindow, Role } from './config';
import { nameOf } from './naming';
import { state } from './state';
import { chordFunction, diatonicChords } from './theory/chords';
import type { ChordShape } from './theory/chords';
import { degreeName, intervalName } from './theory/intervals';
import { noteAt, pitchClasses, semitonesFrom } from './theory/notes';
import { MODE_CHARACTERISTIC } from './theory/scales';
import { SHAPES } from './theory/shapes';
import { chordVoicings, voiceProgression } from './theory/voicings';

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
  for (const voicing of chordVoicings(chord.root, chord.intervals, stringSet, FRETS)) {
    if (state.inversion !== null && voicing.inversion !== state.inversion) continue;
    if (!voicing.positions.every((p) => isInside(p.fret, zone))) continue;
    for (const p of voicing.positions) keys.add(positionKey(p.string, p.fret));
  }
  return keys;
}

// En una progresión no se muestran todas las formas sino una: la más cercana a la del acorde anterior
function progressionPositions(
  progression: { chords: ChordShape[]; index: number },
  stringSet: number,
  zone: FretWindow | null,
): Set<string> {
  const start = zone ? (zone.from + zone.to) / 2 : 5;
  const voicings = voiceProgression(progression.chords, stringSet, FRETS, start, (v) =>
    v.positions.every((p) => isInside(p.fret, zone)),
  );
  const voicing = voicings[progression.index];
  return new Set((voicing?.positions ?? []).map((p) => positionKey(p.string, p.fret)));
}

function noteRole(interval: number, chord: ChordShape | null, characteristic: number | undefined): Role {
  if (chord) return chordFunction(interval) ?? 'tone';
  if (interval === 0) return 'root';
  if (interval === characteristic) return 'characteristic';
  return 'tone';
}

export interface MarkerInfo {
  visible: boolean;
  role: Role;
  text: string;
}

// Un solo cálculo para las vistas 3D y 2D: así nunca pueden mostrar cosas distintas
export function computeMarkers(): MarkerInfo[] {
  const intervals = SHAPES[state.view][state.shape] ?? [];
  const chord = activeChord();
  // Con un acorde a la vista, todo se mide desde su raíz y no desde la tónica del modo
  const shownRoot = chord?.root ?? state.root;
  const inShape = pitchClasses(shownRoot, chord?.intervals ?? intervals);
  const zone = activeFretWindow();
  const voicingKeys =
    chord && state.stringSet !== null
      ? state.progression
        ? progressionPositions(state.progression, state.stringSet, zone)
        : voicingPositions(chord, state.stringSet, zone)
      : null;
  const showingMode = state.view === 'mode' && !chord;
  const characteristic = showingMode ? MODE_CHARACTERISTIC[state.shape] : undefined;

  return POSITIONS.map(({ string, fret }) => {
    const note = noteAt(string, fret);
    const intervalText = showingMode
      ? degreeName(note, state.root, intervals)
      : intervalName(note, shownRoot);
    return {
      visible: voicingKeys
        ? voicingKeys.has(positionKey(string, fret))
        : inShape.has(note) && isInside(fret, zone),
      role: noteRole(semitonesFrom(shownRoot, note), chord, characteristic),
      text: state.labels === 'intervals' ? intervalText : nameOf(note),
    };
  });
}

// Cuántas cuerdas ocupa una forma del acorde activo; decide qué grupos de cuerdas se ofrecen
export function chordSize(): number {
  return activeChord()?.intervals.length ?? 0;
}
