import { FRET_WINDOWS } from './config';
import { h } from './dom';
import { availableShapes } from './levels';
import { nameOf, spelledName } from './naming';
import type { Playback } from './playback';
import { currentTuning } from './selection';
import { markDirty, state, toggleFocus } from './state';
import { buildFromIntervals, chordCharacter } from './theory/builder';
import { CHORD_SYMBOLS } from './theory/chords';
import { chordIntervalName } from './theory/intervals';
import { midiAt } from './theory/pitch';
import { SHAPES } from './theory/shapes';
import { anchorOf, chooseVoicing, makeQuestion } from './theory/training';
import type { Question } from './theory/training';
import type { Voicing } from './theory/voicings';
import type { Exercise } from './trainExercise';

const symbolOf = (name: string): string => CHORD_SYMBOLS[name] ?? '';

// El power chord no tiene tercera: no es mayor ni menor, y mezclarlo con los demás no enseña a distinguir calidades
function pool(): Record<string, readonly number[]> {
  const names = availableShapes('chord', state.level).filter((name) => name !== 'Power chord');
  return Object.fromEntries(names.map((name) => [name, SHAPES.chord[name] ?? []]));
}

export function createChordExercise(deps: {
  playback: Playback;
  syncControls: () => void;
  leavePanel: () => void; // en móvil el panel taparía el mástil al que se acaba de ir
}): Exercise {
  const { playback } = deps;
  let question: Question | null = null;

  const pitchesOf = (voicing: Voicing): number[] =>
    voicing.positions.map((p) => midiAt(p.string, p.fret, currentTuning())).sort((a, b) => a - b);

  const play = (style: 'strum' | 'arpeggio'): void => {
    if (question) playback.playPitches(pitchesOf(question.voicing), style);
  };

  // Oír lo que se eligió sobre la misma raíz y en el mismo sitio del mástil: así solo cambia el acorde
  function hearGuess(guess: string): void {
    if (!question) return;
    const intervals = SHAPES.chord[guess];
    const voicing =
      intervals && chooseVoicing(question.root, intervals, currentTuning(), Math.random, anchorOf(question.voicing));
    if (voicing) playback.playPitches(pitchesOf(voicing), 'strum');
  }

  // Lleva el acorde al mástil con su forma y su zona, para ver lo que se acaba de oír
  function showOnNeck(): void {
    if (!question) return;
    const { root, answer: name, voicing } = question;
    const frets = voicing.positions.map((p) => p.fret);
    const zone = FRET_WINDOWS.findIndex((w) => frets.every((f) => f >= w.from && f <= w.to));
    state.view = 'chord';
    state.shape = name;
    state.root = root;
    state.degree = null;
    state.progression = null;
    state.compare = null;
    state.inversion = 0;
    state.stringSet = currentTuning().length - voicing.positions.length - (voicing.positions[0]?.string ?? 0);
    state.fretWindow = zone >= 0 ? zone : null;
    toggleFocus(null);
    deps.syncControls();
    markDirty();
    deps.leavePanel();
  }

  return {
    label: 'Chords',
    intro: 'Hear a chord and name its type. The root changes every time, so you learn the sound itself rather than a pitch.',
    pool: () => Object.keys(pool()),
    optionTitle: (name) => symbolOf(name) || 'major',
    settings: () => [],
    next(optionCount, previous) {
      question = makeQuestion({ chords: pool(), optionCount, tuning: currentTuning(), rng: Math.random, previous });
      return question;
    },
    plays: () => [
      { label: '▶ Replay', run: () => play('strum') },
      { label: '▶ Arpeggio', run: () => play('arpeggio') },
    ],
    reveal(choice) {
      if (!question) return h('div');
      const q = question;
      const intervals = SHAPES.chord[q.answer] ?? [];
      const rootName = nameOf(q.root);
      const notes = intervals
        .map((i) => spelledName(rootName, q.root + i, chordIntervalName(i, intervals)))
        .join(' ');
      const correct = choice === q.answer;
      const characterOf = (name: string): string => chordCharacter(buildFromIntervals(SHAPES.chord[name] ?? []));

      const box = h('div', correct ? 'train-result ok' : 'train-result miss');
      box.append(h('strong', '', correct ? '✓ Correct' : `✗ It was ${q.answer}`));
      box.append(h('div', 'train-chord', `${rootName}${symbolOf(q.answer)} · ${notes}`));
      box.append(h('p', 'hint', characterOf(q.answer)));
      if (!correct) box.append(h('p', 'hint', `You heard ${choice}: ${characterOf(choice)}`));
      return box;
    },
    actions: (choice) => [
      ...(question && choice !== question.answer
        ? [
            { label: `▶ Hear ${choice}`, run: () => hearGuess(choice) },
            { label: `▶ Hear ${question.answer}`, run: () => play('strum') },
          ]
        : []),
      { label: 'Show on neck', run: showOnNeck },
    ],
  };
}
