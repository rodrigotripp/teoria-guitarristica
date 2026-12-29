import { buttonOf as button, h } from './dom';
import { createWheel, signatureText } from './harmonyWheel';
import { ROLE_LABELS, STRINGS } from './config';
import { degreeRootName, nameOf, spelledName } from './naming';
import { progressionMotion, currentTuning } from './selection';
import { closeControls } from './ui';
import { markDirty, state } from './state';
import { chordFunction, diatonicChords } from './theory/chords';
import type { DiatonicChord } from './theory/chords';
import {
  HARMONIC_FUNCTIONS, keyScale, PROGRESSIONS, prefersFlats, relativeMajor, relativeMinor, resolveProgression,
} from './theory/harmony';
import type { Key } from './theory/harmony';
import { chordIntervalName } from './theory/intervals';
import { semitonesFrom } from './theory/notes';
import { hasStandardSpacing } from './theory/tunings';

const FUNCTION_CLASSES = { Tonic: 'fn-tonic', Subdominant: 'fn-sub', Dominant: 'fn-dom' } as const;

// Los acordes de una tonalidad se escriben por su grado en ella: el vii° de Fa# mayor es Mi#°, no Fa°
const chordRootName = (chord: DiatonicChord): string =>
  degreeRootName(state.harmony.key.tonic, keyScale(state.harmony.key), chord.degree);
const chordName = (chord: DiatonicChord): string => `${chordRootName(chord)}${chord.suffix}`;

// Una nota de un acorde, escrita por el papel que tiene en él (3ª, 7ª...)
const noteInChord = (chord: DiatonicChord, note: number): string =>
  spelledName(chordRootName(chord), note, chordIntervalName(semitonesFrom(chord.root, note), chord.intervals));

// Qué papel tiene una nota dentro de un acorde: 3ª, 7ª, etc.
function roleIn(chord: DiatonicChord, note: number): string {
  return ROLE_LABELS[chordFunction(semitonesFrom(chord.root, note), chord.intervals) ?? 'tone'];
}

// Panel lateral que maneja el estado existente: elegir una tonalidad, un acorde o un paso de una progresión
// cambia la vista y los filtros, y el mástil lo dibuja igual que si lo hubieras elegido en los selectores
export function createHarmony(
  container: HTMLElement,
  syncControls: () => void,
): { render: () => void; goToStep: (index: number) => void } {
  const toggle = document.getElementById('harmony-toggle') as HTMLElement;

  function commit(): void {
    syncControls();
    markDirty();
  }

  // El panel se abre o se cierra desde aquí, pero también desde fuera (el nivel o un enlace guardado lo dejan cerrado o abierto)
  function applyOpen(): void {
    const open = state.panel === 'harmony';
    container.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    document.body.toggleAttribute('data-harmony', open);
  }

  function setOpen(open: boolean): void {
    if (open) {
      state.panel = 'harmony';
      closeControls();
    } else if (state.panel === 'harmony') {
      state.panel = null;
    }
    applyOpen();
    markDirty();
  }

  function selectKey(key: Key): void {
    state.harmony.key = key;
    state.harmony.preset = null;
    state.progression = null;
    state.flats = prefersFlats(key);
    state.view = 'scale';
    state.compare = null;
    state.shape = key.quality === 'major' ? 'Major' : 'Natural minor';
    state.root = key.tonic;
    state.degree = null;
    commit();
  }

  function showChord(chord: DiatonicChord): void {
    state.view = 'chord';
    state.root = chord.root;
    state.shape = chord.shape;
    state.degree = null;
  }

  function selectChord(chord: DiatonicChord): void {
    state.harmony.preset = null;
    state.progression = null;
    showChord(chord);
    commit();
  }

  function applyStep(index: number): void {
    const progression = state.progression;
    const chord = progression?.chords[index];
    if (!progression || !chord) return;
    progression.index = index;
    showChord(chord);
    commit();
  }

  function startProgression(index: number | null): void {
    state.harmony.preset = index;
    const preset = index === null ? undefined : PROGRESSIONS[index];
    if (!preset) {
      state.progression = null;
      commit();
      return;
    }
    state.progression = { chords: resolveProgression(state.harmony.key, preset, state.harmony.sevenths), index: 0 };
    applyStep(0);
  }

  function setSevenths(sevenths: boolean): void {
    state.harmony.sevenths = sevenths;
    const preset = state.harmony.preset === null ? undefined : PROGRESSIONS[state.harmony.preset];
    if (state.progression && preset) {
      const index = state.progression.index;
      state.progression.chords = resolveProgression(state.harmony.key, preset, sevenths);
      applyStep(Math.min(index, state.progression.chords.length - 1));
      return;
    }
    markDirty();
  }

  function showFifth(): void {
    state.harmony.preset = null;
    state.progression = null;
    state.view = 'chord';
    state.shape = 'Power chord';
    state.root = state.harmony.key.tonic;
    state.degree = null;
    state.inversion = null;
    state.stringSet = STRINGS - 2; // las dos cuerdas más graves
    commit();
  }

  function stepBy(delta: number): void {
    const progression = state.progression;
    if (!progression) return;
    const count = progression.chords.length;
    applyStep((progression.index + delta + count) % count);
  }

  const wheel = createWheel(selectKey);

  // Panel
  const closeButton = button('harmony-close', '×');
  closeButton.setAttribute('aria-label', 'Close harmony panel');
  const keyLine = h('p', 'key-line');

  const chordsSelect = h('select');
  chordsSelect.append(new Option('Triads', '0'), new Option('7th chords', '1'));
  const chordGrid = h('div', 'chord-grid');

  const presetSelect = h('select');
  const stepNav = h('div', 'step-nav');
  const previous = button('nav', '◀');
  const next = button('nav', '▶');
  previous.setAttribute('aria-label', 'Previous chord');
  next.setAttribute('aria-label', 'Next chord');
  const steps = h('div', 'steps');
  stepNav.append(previous, steps, next);
  const about = h('p', 'hint');
  const motion = h('div', 'motion');

  const fifthButton = button('action');
  const guitarTip = h(
    'p',
    'hint',
    'On guitar the strings are tuned in fourths, so a fifth sits on the same fret, one string toward the bass ' +
      '(across the G–B pair the shape shifts by one fret). That is why walking around the circle ' +
      'means repeating one shape.',
  );

  container.append(
    h('div', 'harmony-head', h('strong', '', 'Circle of fifths'), closeButton),
    wheel.element,
    h('p', 'hint', 'Clockwise: up a fifth, one more sharp. Counter-clockwise: up a fourth, one more flat.'),
    keyLine,
    h('label', 'field', 'Chords', chordsSelect),
    chordGrid,
    h(
      'p',
      'hint',
      'Tonic is home, subdominant is leaving home, dominant is tension that wants to resolve.',
    ),
    h('label', 'field', 'Progression', presetSelect),
    stepNav,
    motion,
    about,
    guitarTip,
    fifthButton,
  );

  toggle.addEventListener('click', () => setOpen(state.panel !== 'harmony'));
  closeButton.addEventListener('click', () => setOpen(false));
  chordsSelect.addEventListener('change', () => setSevenths(chordsSelect.value === '1'));
  presetSelect.addEventListener('change', () => startProgression(presetSelect.value === '' ? null : Number(presetSelect.value)));
  previous.addEventListener('click', () => stepBy(-1));
  next.addEventListener('click', () => stepBy(1));
  fifthButton.addEventListener('click', showFifth);

  // Las listas se reconstruyen solo si su contenido cambió: así un clic no pierde el foco del teclado
  let chordSignature = '';
  let stepSignature = '';
  let presetQuality = '';

  function renderChords(key: Key): void {
    const chords = diatonicChords(key.tonic, keyScale(key), state.harmony.sevenths ? 4 : 3);
    const signature = chords.map((c) => `${c.numeral}${chordName(c)}`).join('|');
    if (signature !== chordSignature) {
      chordSignature = signature;
      chordGrid.replaceChildren(
        ...chords.map((chord, i) => {
          const fn = HARMONIC_FUNCTIONS[i] ?? 'Tonic';
          const item = button(`chord ${FUNCTION_CLASSES[fn]}`, h('small', '', chord.numeral), chordName(chord));
          item.title = fn;
          item.addEventListener('click', () => selectChord(chord));
          return item;
        }),
      );
    }
    chords.forEach((chord, i) => {
      const active = !state.progression && state.view === 'chord' && state.root === chord.root && state.shape === chord.shape;
      chordGrid.children[i]?.classList.toggle('active', active);
    });
  }

  function renderProgression(key: Key): void {
    if (presetQuality !== key.quality) {
      presetQuality = key.quality;
      presetSelect.replaceChildren(
        new Option('None', ''),
        ...PROGRESSIONS.flatMap((preset, i) => (preset.quality === key.quality ? [new Option(preset.name, String(i))] : [])),
      );
    }
    presetSelect.value = state.progression && state.harmony.preset !== null ? String(state.harmony.preset) : '';

    const progression = state.progression;
    const signature = progression ? progression.chords.map((c) => `${c.numeral}${chordName(c)}`).join('|') : '';
    if (signature !== stepSignature) {
      stepSignature = signature;
      steps.replaceChildren(
        ...(progression?.chords ?? []).map((chord, i) => {
          const chip = button('chip', h('small', '', chord.numeral), chordName(chord));
          chip.addEventListener('click', () => applyStep(i));
          return chip;
        }),
      );
    }
    progression?.chords.forEach((_, i) => steps.children[i]?.classList.toggle('active', i === progression.index));
    previous.disabled = next.disabled = !progression;
    const preset = progression && state.harmony.preset !== null ? PROGRESSIONS[state.harmony.preset] : undefined;
    about.textContent = preset?.about ?? '';
    about.hidden = !preset;
  }

  // Qué hace cada dedo al pasar del acorde anterior al actual, cuerda por cuerda
  function renderMotion(): void {
    motion.hidden = !state.progression;
    if (!state.progression) return;
    const heading = h('strong', '', 'Voice leading');

    if (state.stringSet === null) {
      motion.replaceChildren(heading, h('p', 'hint', 'Pick a group in Strings to see how the hand moves between chords.'));
      return;
    }
    const move = progressionMotion();
    if (!move) {
      motion.replaceChildren(heading, h('p', 'hint', 'This is the first chord. Go to the next one to see the movement.'));
      return;
    }

    const stays = move.moves.filter((m) => m.from === m.to).length;
    // La cuerda 1 (la más aguda) primero, como se lee en una tablatura
    const rows = [...move.moves]
      .sort((a, b) => b.string - a.string)
      .map((m) => {
        const delta = m.to - m.from;
        const arrow = delta === 0 ? 'stays' : `${delta > 0 ? '↑' : '↓'}${Math.abs(delta)}`;
        const row = h(
          'div',
          delta === 0 ? 'move held' : 'move',
          h('span', 'string-no', String(STRINGS - m.string)),
          `${noteInChord(move.from, m.fromNote)} `,
          h('small', '', roleIn(move.from, m.fromNote)),
          ' → ',
          `${noteInChord(move.to, m.toNote)} `,
          h('small', '', roleIn(move.to, m.toNote)),
          h('em', '', arrow),
        );
        row.title = delta === 0 ? 'The finger stays on the same fret' : `${Math.abs(delta)} half steps ${delta > 0 ? 'up' : 'down'}`;
        return row;
      });
    motion.replaceChildren(
      heading,
      h('p', 'hint', `${chordName(move.from)} → ${chordName(move.to)} · ${stays} of ${move.moves.length} fingers stay put`),
      ...rows,
    );
  }

  function render(): void {
    const key = state.harmony.key;
    keyLine.textContent =
      `${nameOf(key.tonic)} ${key.quality} · ${signatureText(key)} · ` +
      (key.quality === 'major'
        ? `relative minor: ${nameOf(relativeMinor(key.tonic))}m`
        : `relative major: ${nameOf(relativeMajor(key.tonic))}`);
    chordsSelect.value = state.harmony.sevenths ? '1' : '0';
    fifthButton.textContent = `Show ${nameOf(key.tonic)} and its fifth on the neck`;
    // Lo de las cuartas y las quintas solo es cierto mientras las cuerdas guarden la afinación estándar
    const standard = hasStandardSpacing(currentTuning());
    guitarTip.hidden = !standard;
    fifthButton.hidden = !standard;
    applyOpen();
    wheel.render(key);
    renderChords(key);
    renderProgression(key);
    renderMotion();
  }

  return {
    render,
    // Lo necesita la reproducción en bucle: cambiar de acorde debe actualizar también los selectores y el mástil
    goToStep: applyStep,
  };
}
