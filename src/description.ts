import { POSITIONS, ROLE_LABELS, STRINGS } from './config';
import type { Role } from './config';
import { degreeRootName, nameOf, spelledName } from './naming';
import { activeChord, activeComparison, activeFretWindow, currentTuning, focusedNote, progressionMotion, shownRootName } from './selection';
import type { MarkerInfo } from './selection';
import { state } from './state';
import { catalogName, chordCharacter, chordSymbol, diatonicContexts } from './theory/builder';
import { CHORD_SYMBOLS, chordFunction, diatonicChords } from './theory/chords';
import { compareScales } from './theory/compare';
import { keyScale, prefersFlats } from './theory/harmony';
import type { Key } from './theory/harmony';
import { chordIntervalName, scaleLabel } from './theory/intervals';
import { noteAt, noteName, pitchClasses, semitonesFrom } from './theory/notes';
import { SHAPES } from './theory/shapes';

export interface InfoBlock {
  title: string;
  lines: string[];
}

export interface LegendEntry {
  role: Role;
  label?: string; // sustituye al nombre genérico del rol, por ejemplo "Only in Dorian"
}

export interface Description {
  title: string;
  formula: string;
  notes: string;
  legend: LegendEntry[];
  anchors: boolean; // hay notas marcadas con aro blanco: el dedo se queda respecto al acorde anterior
  blocks: InfoBlock[]; // explicaciones extra: qué cambia al comparar, qué es la nota elegida
}

function chordTitle(rootName: string): string {
  const step = state.progression ? `Step ${state.progression.index + 1}/${state.progression.chords.length} · ` : '';
  if (state.view === 'build') {
    return `${rootName}${chordSymbol(state.build)} · ${catalogName(state.build) ?? 'Custom chord'}`;
  }
  if (state.view === 'chord') {
    return `${step}${rootName} ${state.shape} · ${rootName}${CHORD_SYMBOLS[state.shape] ?? ''}`;
  }
  if (state.view === 'triad') return `${rootName} ${state.shape} triad`;

  const chord = diatonicChords(state.root, SHAPES.mode[state.shape] ?? [])[state.degree ?? 0];
  return `${chord?.numeral ?? ''} · ${rootName}${chord?.suffix ?? ''}  (in ${nameOf(state.root)} ${state.shape})`;
}

// Qué significa la nota elegida en la forma que se está viendo y en la tonalidad del círculo de quintas
function describeFocus(infos: MarkerInfo[]): InfoBlock | null {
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
    const label = scaleLabel(note, state.root, intervals);
    if (!intervals.includes(interval)) lines.push(`Not in this ${state.view}`);
    else if (label === 'R') lines.push('Root of this scale');
    else if (intervals.length === 7) lines.push(`Degree ${label} of this ${state.view === 'mode' ? 'mode' : 'scale'}`);
    else lines.push(`Interval ${label} above the root`);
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
      .map((c) => `${degreeRootName(key.tonic, scale, c.degree)}${c.suffix} (${c.numeral})`);
    lines.push(`Degree ${degree + 1} of ${keyName}, in ${containing.join(', ')}`);
  }

  const tuning = currentTuning();
  const count = POSITIONS.filter((p) => noteAt(p.string, p.fret, tuning) === note).length;
  lines.push(`${count} places on the neck`);

  // El nombre de la nota es el mismo que lleva en el mástil: así la tarjeta y el diagrama no se contradicen
  const index = POSITIONS.findIndex((p) => p.string === focus.string && p.fret === focus.fret);
  const name = infos[index]?.name ?? nameOf(note);
  const where = focus.fret === 0 ? 'open string' : `fret ${focus.fret}`;
  return { title: `${name} · string ${STRINGS - focus.string}, ${where}`, lines };
}

// Qué notas comparten dos escalas y cuáles cambian; entre escalas del mismo tamaño, grado a grado
function describeComparison(): InfoBlock | null {
  const other = activeComparison();
  if (!other) return null;
  const a = SHAPES[state.view][state.shape] ?? [];
  const result = compareScales(a, other.intervals);
  const rootName = nameOf(state.root);
  const label = (interval: number, scale: readonly number[]): string => scaleLabel(state.root + interval, state.root, scale);
  const spell = (interval: number, scale: readonly number[]): string =>
    spelledName(rootName, state.root + interval, label(interval, scale));
  const list = (intervals: number[], scale: readonly number[]): string =>
    intervals.length === 0 ? 'nothing' : intervals.map((i) => `${spell(i, scale)} (${label(i, scale)})`).join(', ');

  const lines: string[] = [];
  if (result.changes.length > 0) {
    lines.push(
      `${result.changes.length} of ${a.length} notes change from ${state.shape} to ${other.name}:`,
      ...result.changes.map(
        (c) =>
          `${label(c.from, a)} → ${label(c.to, other.intervals)}  (${spell(c.from, a)} → ${spell(c.to, other.intervals)})`,
      ),
      `Everything else, including the root ${rootName}, stays.`,
    );
  } else {
    lines.push(`Only in ${state.shape}: ${list(result.onlyA, a)}`, `Only in ${other.name}: ${list(result.onlyB, other.intervals)}`);
    if (result.onlyA.length + result.onlyB.length === 0) lines.push('Same notes, different order: the interval pattern from the root is what differs.');
  }
  return { title: 'What changes', lines };
}

// Qué se está oyendo al construir un acorde: cómo suena y en qué tonalidades aparece sin salirse de ellas
function describeBuild(): InfoBlock | null {
  const chord = activeChord();
  if (state.view !== 'build' || !chord) return null;

  const lines = [chordCharacter(state.build)];
  if (chord.intervals.length > STRINGS) {
    lines.push(`${chord.intervals.length} notes don't fit on ${STRINGS} strings at once: drop one part (the 5th is the usual one) to play it.`);
  }
  const contexts = diatonicContexts(chord.root, chord.intervals);
  if (contexts.length > 0) {
    const where = contexts
      .slice(0, 5)
      .map((c) => {
        const key: Key = { tonic: c.tonic, quality: c.quality };
        return `${c.numeral} in ${noteName(c.tonic, state.notation, prefersFlats(key))} ${c.quality} (${c.harmonicFunction.toLowerCase()})`;
      })
      .join('; ');
    lines.push(`Fits inside: ${where}${contexts.length > 5 ? '…' : ''}.`);
  } else if (chord.intervals.length === 3 || chord.intervals.length === 4) {
    lines.push('Not built from the notes of any major or natural minor key: it borrows from outside, which is where its colour comes from.');
  }
  return { title: "What you're hearing", lines };
}

// Los filtros pueden dejar el mástil vacío (un grupo de cuerdas y una zona donde el acorde no cabe): sin esta explicación
// parecería un fallo
function describeNoShape(infos: MarkerInfo[]): InfoBlock | null {
  const chord = activeChord();
  if (!chord || state.stringSet === null || chord.intervals.length > STRINGS) return null;
  if (infos.some((info) => info.visible && info.role !== 'ghost' && info.role !== 'backdrop')) return null;
  const filters = [`strings ${state.stringSet + 1}–${state.stringSet + chord.intervals.length}`];
  if (state.inversion !== null) filters.push('this inversion');
  const zone = activeFretWindow();
  if (zone) filters.push(`frets ${zone.from}–${zone.to}`);
  return {
    title: 'No shape fits',
    lines: [`No playable shape of this chord on ${filters.join(', ')}.`, 'Widen the frets, pick another string group or show all inversions.'],
  };
}

// Lo que explica la tarjeta de información: qué se está viendo, de qué notas se forma y qué significa cada color
export function describeSelection(infos: MarkerInfo[]): Description {
  const blocks = [describeNoShape(infos), describeBuild(), describeComparison(), describeFocus(infos)].filter(
    (block): block is InfoBlock => block !== null,
  );
  const chord = activeChord();
  if (chord) {
    const functions = chord.intervals.map((interval) => chordFunction(interval, chord.intervals) ?? 'tone');
    const legend: LegendEntry[] = [...new Set(functions)].map((role) => ({ role }));
    if (state.backdrop) legend.push({ role: 'backdrop' });
    const rootName = shownRootName();
    return {
      title: chordTitle(rootName),
      formula: chord.intervals.map((interval) => chordIntervalName(interval, chord.intervals)).join(' '),
      notes: chord.intervals
        .map((interval) => spelledName(rootName, chord.root + interval, chordIntervalName(interval, chord.intervals)))
        .join(' '),
      legend,
      anchors: progressionMotion()?.moves.some((move) => move.from === move.to) ?? false,
      blocks,
    };
  }

  const intervals = SHAPES[state.view][state.shape] ?? [];
  const isMode = state.view === 'mode';
  const other = activeComparison();
  const legend: LegendEntry[] = other
    ? [
        { role: 'root' },
        { role: 'tone', label: 'In both' },
        { role: 'onlyA', label: `Only in ${state.shape}` },
        { role: 'onlyB', label: `Only in ${other.name}` },
      ]
    : (isMode ? ['root', 'characteristic', 'tone'] : ['root', 'tone']).map((role) => ({ role: role as Role }));
  const rootName = nameOf(state.root);
  const label = (interval: number): string => scaleLabel(state.root + interval, state.root, intervals);
  return {
    title: other ? `${rootName} ${state.shape} vs ${other.name}` : `${rootName} ${state.shape}`,
    formula: intervals.map(label).join(' '),
    notes: intervals.map((interval) => spelledName(rootName, state.root + interval, label(interval))).join(' '),
    legend,
    anchors: false,
    blocks,
  };
}
