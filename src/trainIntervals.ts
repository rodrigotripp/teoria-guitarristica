import { fretX, ROLE_COLORS, STRINGS, WOOD_COLOR, STRING_COLOR, INLAY_COLOR } from './config';
import { h } from './dom';
import { availableIntervals } from './levels';
import { nameOf, spelledName } from './naming';
import type { Playback, PitchStyle } from './playback';
import { currentTuning } from './selection';
import { state } from './state';
import { intervalName, TRAINING_INTERVALS } from './theory/intervals';
import { makeIntervalQuestion, intervalPitches } from './theory/training';
import type { Direction, IntervalQuestion, PlacedNote } from './theory/training';
import { svgEl as el, svgRoot } from './svg';
import type { Exercise } from './trainExercise';

const DIRECTIONS: readonly { value: Direction | 'mixed'; label: string }[] = [
  { value: 'up', label: 'Ascending' },
  { value: 'down', label: 'Descending' },
  { value: 'together', label: 'Together' },
  { value: 'mixed', label: 'Mixed' },
];

const byName = (name: string) => TRAINING_INTERVALS.find((interval) => interval.name === name);

// Un diagrama pequeño de los trastes 0-12 con las dos notas que sonaron: es lo que hay que llevar a la guitarra
const BOARD_WIDTH = 300;
const BOARD_LEFT = 14;
const STRING_GAP = 13;
const BOARD_TOP = 8;
const BOARD_FRETS = 12;
const NUMBERED_FRETS = [3, 5, 7, 9, 12];

function miniBoard(low: PlacedNote, high: PlacedNote): SVGSVGElement {
  const svg = svgRoot();
  const boardWidth = BOARD_WIDTH - BOARD_LEFT - 6;
  const boardHeight = (STRINGS - 1) * STRING_GAP;
  const x = (fret: number): number => BOARD_LEFT + (fretX(fret) / fretX(BOARD_FRETS)) * boardWidth;
  // Cuerda 1 arriba, como en cualquier diagrama
  const y = (string: number): number => BOARD_TOP + (STRINGS - 1 - string) * STRING_GAP;
  const centerX = (fret: number): number => (fret === 0 ? BOARD_LEFT - 8 : (x(fret - 1) + x(fret)) / 2);

  svg.setAttribute('viewBox', `0 0 ${BOARD_WIDTH} ${boardHeight + BOARD_TOP + 22}`);
  svg.setAttribute('class', 'mini-board');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `String ${STRINGS - low.string} fret ${low.fret} and string ${STRINGS - high.string} fret ${high.fret}`);
  el('rect', { x: BOARD_LEFT, y: BOARD_TOP - 4, width: boardWidth, height: boardHeight + 8, fill: WOOD_COLOR }, svg);
  for (let n = 0; n <= BOARD_FRETS; n++) {
    el('line', { x1: x(n), y1: BOARD_TOP - 4, x2: x(n), y2: BOARD_TOP + boardHeight + 4, stroke: n === 0 ? INLAY_COLOR : '#9a9aa6', 'stroke-width': n === 0 ? 3 : 1 }, svg);
  }
  for (let s = 0; s < STRINGS; s++) {
    el('line', { x1: BOARD_LEFT, y1: y(s), x2: BOARD_LEFT + boardWidth, y2: y(s), stroke: STRING_COLOR, 'stroke-width': 1 }, svg);
  }
  for (const fret of NUMBERED_FRETS) {
    const label = el('text', { x: centerX(fret), y: BOARD_TOP + boardHeight + 18, fill: '#9399b2', 'font-size': 9, 'text-anchor': 'middle' }, svg);
    label.textContent = String(fret);
  }
  // La nota grave es la tónica del intervalo (naranja) y la aguda, el intervalo mismo (azul)
  for (const [note, color] of [[low, ROLE_COLORS.root], [high, ROLE_COLORS.third]] as const) {
    el('circle', { cx: centerX(note.fret), cy: y(note.string), r: 5.5, fill: color, stroke: '#11111b', 'stroke-width': 1 }, svg);
  }
  return svg;
}

export function createIntervalExercise(deps: { playback: Playback; changed: () => void }): Exercise {
  const { playback } = deps;
  let question: IntervalQuestion | null = null;
  let direction: Direction | 'mixed' = 'up';

  const pool = (): Record<string, number> =>
    Object.fromEntries(availableIntervals(state.level).map((name) => [name, byName(name)?.semitones ?? 0]));

  function sound(low: number, high: number, how: Direction): void {
    const style: PitchStyle = how === 'together' ? 'together' : 'melody';
    playback.playPitches(intervalPitches(low, high, how), style);
  }

  const replay = (): void => {
    if (question) sound(question.low.midi, question.high.midi, question.direction);
  };

  // Cambiar la forma de oírlo (a la vez o nota a nota) ayuda a fijar el intervalo con las dos escuchas
  const otherWay = (q: IntervalQuestion): Direction => (q.direction === 'together' ? 'up' : 'together');

  return {
    label: 'Intervals',
    intro: 'Hear two notes and name the distance between them. The starting note changes every time.',
    pool: () => Object.keys(pool()),
    optionTitle: (name) => {
      const interval = byName(name);
      return interval ? `${interval.short} · ${interval.semitones} semitones` : name;
    },
    settings: () => {
      const select = h('select');
      select.setAttribute('aria-label', 'How the notes are played');
      select.append(...DIRECTIONS.map(({ value, label }) => new Option(label, value, false, value === direction)));
      select.addEventListener('change', () => {
        direction = select.value as Direction | 'mixed';
        deps.changed();
      });
      return [h('label', 'field', 'Played', select)];
    },
    next(optionCount, previous) {
      question = makeIntervalQuestion({
        intervals: pool(),
        optionCount,
        tuning: currentTuning(),
        rng: Math.random,
        direction,
        previous,
      });
      return question;
    },
    plays: () => [
      { label: '▶ Replay', run: replay },
      ...(question
        ? [
            {
              label: question.direction === 'together' ? '▶ One by one' : '▶ Together',
              run: () => question && sound(question.low.midi, question.high.midi, otherWay(question)),
            },
          ]
        : []),
    ],
    reveal(choice) {
      if (!question) return h('div');
      const q = question;
      const info = byName(q.answer);
      const rootName = nameOf(q.low.midi % 12);
      // Por grado una 3ª mayor sobre Re# es Fa##; en un ejercicio de oído eso solo estorba, así que se usa el nombre corriente
      const spelled = spelledName(rootName, q.high.midi % 12, intervalName(q.high.midi % 12, q.low.midi % 12));
      const upperName = /##|bb/.test(spelled) ? nameOf(q.high.midi % 12) : spelled;
      const sounded = q.direction === 'down' ? [upperName, rootName] : [rootName, upperName];
      const correct = choice === q.answer;

      const box = h('div', correct ? 'train-result ok' : 'train-result miss');
      box.append(h('strong', '', correct ? '✓ Correct' : `✗ It was ${q.answer}`));
      box.append(h('div', 'train-chord', `${sounded.join(q.direction === 'together' ? ' + ' : ' → ')} · ${info?.short ?? ''} · ${q.semitones} semitones`));
      box.append(h('p', 'hint', info?.character ?? ''));
      if (!correct) box.append(h('p', 'hint', `You heard ${choice}: ${byName(choice)?.character ?? ''}`));
      const where = `String ${STRINGS - q.low.string}, fret ${q.low.fret} · string ${STRINGS - q.high.string}, fret ${q.high.fret}`;
      box.append(miniBoard(q.low, q.high), h('p', 'hint', where));
      return box;
    },
    actions: (choice) => {
      const q = question;
      const guessed = byName(choice);
      if (!q || !guessed || choice === q.answer) return [];
      return [
        { label: `▶ Hear ${guessed.short}`, run: () => sound(q.low.midi, q.low.midi + guessed.semitones, q.direction) },
        { label: `▶ Hear ${byName(q.answer)?.short ?? q.answer}`, run: replay },
      ];
    },
  };
}
