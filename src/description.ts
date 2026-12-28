import type { Role } from './config';
import { activeChord } from './selection';
import { state } from './state';
import { CHORD_SYMBOLS, chordFunction, diatonicTriads } from './theory/chords';
import { degreeName, intervalName } from './theory/intervals';
import { noteName } from './theory/notes';
import { SHAPES } from './theory/shapes';

export interface Description {
  title: string;
  formula: string;
  notes: string;
  legend: Role[];
}

function chordTitle(rootName: string): string {
  if (state.view === 'chord') return `${rootName} ${state.shape} · ${rootName}${CHORD_SYMBOLS[state.shape] ?? ''}`;
  if (state.view === 'triad') return `${rootName} ${state.shape} triad`;

  const triad = diatonicTriads(state.root, SHAPES.mode[state.shape] ?? [])[state.degree ?? 0];
  const modeRoot = noteName(state.root, state.notation);
  return `${triad?.numeral ?? ''} · ${rootName}${triad?.suffix ?? ''}  (in ${modeRoot} ${state.shape})`;
}

// Lo que explica la tarjeta de información: qué se está viendo, de qué notas se forma y qué significa cada color
export function describeSelection(): Description {
  const chord = activeChord();
  if (chord) {
    const rootName = noteName(chord.root, state.notation);
    const functions = chord.intervals.map((interval) => chordFunction(interval) ?? 'tone');
    return {
      title: chordTitle(rootName),
      formula: chord.intervals.map((interval) => intervalName(chord.root + interval, chord.root)).join(' '),
      notes: chord.intervals.map((interval) => noteName(chord.root + interval, state.notation)).join(' '),
      legend: [...new Set(functions)],
    };
  }

  const intervals = SHAPES[state.view][state.shape] ?? [];
  const isMode = state.view === 'mode';
  return {
    title: `${noteName(state.root, state.notation)} ${state.shape}`,
    formula: intervals
      .map((interval) =>
        isMode
          ? degreeName(state.root + interval, state.root, intervals)
          : intervalName(state.root + interval, state.root),
      )
      .join(' '),
    notes: intervals.map((interval) => noteName(state.root + interval, state.notation)).join(' '),
    legend: isMode ? ['root', 'characteristic', 'tone'] : ['root', 'tone'],
  };
}
