import type { Role } from './config';
import { nameOf } from './naming';
import { activeChord } from './selection';
import { state } from './state';
import { CHORD_SYMBOLS, chordFunction, diatonicChords } from './theory/chords';
import { degreeName, intervalName } from './theory/intervals';
import { SHAPES } from './theory/shapes';

export interface Description {
  title: string;
  formula: string;
  notes: string;
  legend: Role[];
}

function chordTitle(rootName: string): string {
  const step = state.progression ? `Step ${state.progression.index + 1}/${state.progression.chords.length} · ` : '';
  if (state.view === 'chord') {
    return `${step}${rootName} ${state.shape} · ${rootName}${CHORD_SYMBOLS[state.shape] ?? ''}`;
  }
  if (state.view === 'triad') return `${rootName} ${state.shape} triad`;

  const chord = diatonicChords(state.root, SHAPES.mode[state.shape] ?? [])[state.degree ?? 0];
  return `${chord?.numeral ?? ''} · ${rootName}${chord?.suffix ?? ''}  (in ${nameOf(state.root)} ${state.shape})`;
}

// Lo que explica la tarjeta de información: qué se está viendo, de qué notas se forma y qué significa cada color
export function describeSelection(): Description {
  const chord = activeChord();
  if (chord) {
    const functions = chord.intervals.map((interval) => chordFunction(interval) ?? 'tone');
    return {
      title: chordTitle(nameOf(chord.root)),
      formula: chord.intervals.map((interval) => intervalName(chord.root + interval, chord.root)).join(' '),
      notes: chord.intervals.map((interval) => nameOf(chord.root + interval)).join(' '),
      legend: [...new Set(functions)],
    };
  }

  const intervals = SHAPES[state.view][state.shape] ?? [];
  const isMode = state.view === 'mode';
  return {
    title: `${nameOf(state.root)} ${state.shape}`,
    formula: intervals
      .map((interval) =>
        isMode
          ? degreeName(state.root + interval, state.root, intervals)
          : intervalName(state.root + interval, state.root),
      )
      .join(' '),
    notes: intervals.map((interval) => nameOf(state.root + interval)).join(' '),
    legend: isMode ? ['root', 'characteristic', 'tone'] : ['root', 'tone'],
  };
}
