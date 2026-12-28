import { POSITIONS, ROLE_LABELS, STRINGS } from './config';
import type { Role } from './config';
import { nameOf } from './naming';
import { activeChord, currentTuning, focusedNote, progressionMotion } from './selection';
import { state } from './state';
import { CHORD_SYMBOLS, chordFunction, diatonicChords } from './theory/chords';
import { keyScale } from './theory/harmony';
import { chordIntervalName, degreeName, intervalName } from './theory/intervals';
import { noteAt, pitchClasses, semitonesFrom } from './theory/notes';
import { SHAPES } from './theory/shapes';

export interface FocusInfo {
  title: string;
  lines: string[];
}

export interface Description {
  title: string;
  formula: string;
  notes: string;
  legend: Role[];
  anchors: boolean; // hay notas marcadas con aro blanco: el dedo se queda respecto al acorde anterior
  focus: FocusInfo | null;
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

// Qué significa la nota elegida en la forma que se está viendo y en la tonalidad del círculo de quintas
function describeFocus(): FocusInfo | null {
  const focus = state.focus;
  const note = focusedNote();
  if (!focus || note === null) return null;

  const lines: string[] = [];
  const chord = activeChord();
  if (chord) {
    const interval = semitonesFrom(chord.root, note);
    lines.push(
      chord.intervals.includes(interval)
        ? `${ROLE_LABELS[chordFunction(interval, chord.intervals) ?? 'tone']} of this chord`
        : 'Not in this chord',
    );
  } else {
    const intervals = SHAPES[state.view][state.shape] ?? [];
    const interval = semitonesFrom(state.root, note);
    if (!intervals.includes(interval)) {
      lines.push(`Not in this ${state.view}`);
    } else if (state.view === 'mode') {
      lines.push(`Degree ${degreeName(note, state.root, intervals)} of this mode`);
    } else {
      const name = intervalName(note, state.root);
      lines.push(name === 'R' ? 'Root of this scale' : `Interval ${name} above the root`);
    }
  }

  const key = state.harmony.key;
  const scale = keyScale(key);
  const keyName = `${nameOf(key.tonic)} ${key.quality}`;
  const degree = scale.indexOf(semitonesFrom(key.tonic, note));
  if (degree < 0) {
    lines.push(`Not in ${keyName}`);
  } else {
    const containing = diatonicChords(key.tonic, scale, 3)
      .filter((c) => pitchClasses(c.root, c.intervals).has(note))
      .map((c) => `${nameOf(c.root)}${c.suffix} (${c.numeral})`);
    lines.push(`Degree ${degree + 1} of ${keyName}, in ${containing.join(', ')}`);
  }

  const tuning = currentTuning();
  const count = POSITIONS.filter((p) => noteAt(p.string, p.fret, tuning) === note).length;
  lines.push(`${count} places on the neck`);

  const where = focus.fret === 0 ? 'open string' : `fret ${focus.fret}`;
  return { title: `${nameOf(note)} · string ${STRINGS - focus.string}, ${where}`, lines };
}

// Lo que explica la tarjeta de información: qué se está viendo, de qué notas se forma y qué significa cada color
export function describeSelection(): Description {
  const focus = describeFocus();
  const chord = activeChord();
  if (chord) {
    const functions = chord.intervals.map((interval) => chordFunction(interval, chord.intervals) ?? 'tone');
    const legend: Role[] = [...new Set(functions)];
    if (state.backdrop) legend.push('backdrop');
    return {
      title: chordTitle(nameOf(chord.root)),
      formula: chord.intervals.map((interval) => chordIntervalName(interval, chord.intervals)).join(' '),
      notes: chord.intervals.map((interval) => nameOf(chord.root + interval)).join(' '),
      legend,
      anchors: progressionMotion()?.moves.some((move) => move.from === move.to) ?? false,
      focus,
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
    anchors: false,
    focus,
  };
}
