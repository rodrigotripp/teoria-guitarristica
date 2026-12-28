import { FRETS, POSITIONS } from './config';
import type { Role } from './config';
import { state } from './state';
import { diatonicTriads } from './theory/chords';
import { degreeName, intervalName } from './theory/intervals';
import { noteAt, noteName, pitchClasses, semitonesFrom } from './theory/notes';
import { MODE_CHARACTERISTIC } from './theory/scales';
import { SHAPES } from './theory/shapes';
import { triadVoicings } from './theory/voicings';

export interface ActiveTriad {
  root: number;
  intervals: readonly number[];
}

// La vista Triad y el grado elegido en un modo producen lo mismo: una tríada que dibujar
export function activeTriad(): ActiveTriad | null {
  if (state.view === 'triad') {
    return { root: state.root, intervals: SHAPES.triad[state.shape] ?? [] };
  }
  if (state.view === 'mode' && state.degree !== null) {
    const triad = diatonicTriads(state.root, SHAPES.mode[state.shape] ?? [])[state.degree];
    return triad ? { root: triad.root, intervals: triad.intervals } : null;
  }
  return null;
}

const positionKey = (string: number, fret: number): string => `${string}:${fret}`;

// Se filtra por posición y no por nota: la misma nota existe en otras cuerdas fuera del grupo elegido
function triadPositions(triad: ActiveTriad, stringSet: number): Set<string> {
  const keys = new Set<string>();
  for (const voicing of triadVoicings(triad.root, triad.intervals, stringSet, FRETS)) {
    if (state.inversion !== null && voicing.inversion !== state.inversion) continue;
    for (const p of voicing.positions) keys.add(positionKey(p.string, p.fret));
  }
  return keys;
}

function noteRole(interval: number, triad: ActiveTriad | null, characteristic: number | undefined): Role {
  if (interval === 0) return 'root';
  if (triad && interval === triad.intervals[1]) return 'third';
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
  const triad = activeTriad();
  // Con un grado elegido, todo se mide desde la raíz de su tríada y no desde la tónica del modo
  const shownRoot = triad?.root ?? state.root;
  const inShape = pitchClasses(shownRoot, triad?.intervals ?? intervals);
  const voicingKeys = triad && state.stringSet !== null ? triadPositions(triad, state.stringSet) : null;
  const showingMode = state.view === 'mode' && !triad;
  const characteristic = showingMode ? MODE_CHARACTERISTIC[state.shape] : undefined;

  return POSITIONS.map(({ string, fret }) => {
    const note = noteAt(string, fret);
    const intervalText = showingMode
      ? degreeName(note, state.root, intervals)
      : intervalName(note, shownRoot);
    return {
      visible: voicingKeys ? voicingKeys.has(positionKey(string, fret)) : inShape.has(note),
      role: noteRole(semitonesFrom(shownRoot, note), triad, characteristic),
      text: state.labels === 'intervals' ? intervalText : noteName(note, state.notation),
    };
  });
}
