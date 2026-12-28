import { ROLE_LABELS, STRINGS } from './config';
import { nameOf } from './naming';
import { progressionMotion, currentTuning } from './selection';
import { closeControls } from './ui';
import { markDirty, state } from './state';
import { svgEl, svgRoot } from './svg';
import { chordFunction, diatonicChords } from './theory/chords';
import type { DiatonicChord } from './theory/chords';
import {
  FIFTHS_ORDER, HARMONIC_FUNCTIONS, keyScale, keySignature, majorTonicOf, PROGRESSIONS, prefersFlats,
  relativeMajor, relativeMinor, resolveProgression,
} from './theory/harmony';
import type { Key } from './theory/harmony';
import { noteName, semitonesFrom } from './theory/notes';
import { hasStandardSpacing } from './theory/tunings';

const CENTER = 150;
const OUTER_RING = [100, 146] as const; // tonalidades mayores
const INNER_RING = [62, 98] as const; // sus relativas menores

function h<T extends keyof HTMLElementTagNameMap>(
  tag: T,
  className = '',
  ...children: (Node | string)[]
): HTMLElementTagNameMap[T] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

function button(className: string, ...children: (Node | string)[]): HTMLButtonElement {
  const node = h('button', className, ...children);
  node.type = 'button';
  return node;
}

// Ángulos medidos en el sentido de las agujas del reloj desde arriba, como en el círculo
function polar(radius: number, degrees: number): [number, number] {
  const radians = ((degrees - 90) * Math.PI) / 180;
  return [CENTER + radius * Math.cos(radians), CENTER + radius * Math.sin(radians)];
}

// Cada ranura mide 30° y la primera (Do) queda centrada arriba
function sectorPath([inner, outer]: readonly [number, number], slot: number): string {
  const [x0, y0] = polar(outer, slot * 30 - 15);
  const [x1, y1] = polar(outer, slot * 30 + 15);
  const [x2, y2] = polar(inner, slot * 30 + 15);
  const [x3, y3] = polar(inner, slot * 30 - 15);
  return `M${x0} ${y0} A${outer} ${outer} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${inner} ${inner} 0 0 0 ${x3} ${y3} Z`;
}

function keyLabel(key: Key, slot: number): string {
  const suffix = key.quality === 'minor' ? 'm' : '';
  const spell = (flats: boolean): string => `${noteName(key.tonic, state.notation, flats)}${suffix}`;
  // La ranura de abajo es F#/Gb: no hay una única grafía correcta
  return slot === 6 ? `${spell(false)}/${spell(true)}` : spell(prefersFlats(key));
}

function signatureText(key: Key): string {
  const { count, accidental } = keySignature(key);
  return count === 0 ? 'no sharps or flats' : `${count} ${accidental}${count > 1 ? 's' : ''}`;
}

interface Segment {
  group: SVGGElement;
  text: SVGTextElement;
  key: Key;
  slot: number;
}

const FUNCTION_CLASSES = { Tonic: 'fn-tonic', Subdominant: 'fn-sub', Dominant: 'fn-dom' } as const;

const chordName = (chord: DiatonicChord): string => `${nameOf(chord.root)}${chord.suffix}`;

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
    container.hidden = !state.harmony.open;
    toggle.setAttribute('aria-expanded', String(state.harmony.open));
    document.body.toggleAttribute('data-harmony', state.harmony.open);
  }

  function setOpen(open: boolean): void {
    state.harmony.open = open;
    if (open) closeControls();
    applyOpen();
    markDirty();
  }

  function selectKey(key: Key): void {
    state.harmony.key = key;
    state.harmony.preset = null;
    state.progression = null;
    state.flats = prefersFlats(key);
    state.view = 'scale';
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

  // Rueda
  const wheel = svgRoot();
  wheel.setAttribute('viewBox', '0 0 300 300');
  wheel.classList.add('wheel');

  const segments: Segment[] = (['major', 'minor'] as const).flatMap((quality) =>
    FIFTHS_ORDER.map((majorTonic, slot) => {
      const key: Key = { tonic: quality === 'major' ? majorTonic : relativeMinor(majorTonic), quality };
      const ring = quality === 'major' ? OUTER_RING : INNER_RING;
      const group = svgEl('g', { class: 'seg', role: 'button', tabindex: 0 }, wheel);
      svgEl('path', { d: sectorPath(ring, slot) }, group);
      const [x, y] = polar((ring[0] + ring[1]) / 2, slot * 30);
      const text = svgEl('text', { x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, group);
      group.addEventListener('click', () => selectKey(key));
      group.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        selectKey(key);
      });
      return { group, text, key, slot };
    }),
  );
  const centerName = svgEl('text', { x: CENTER, y: CENTER - 8, class: 'wheel-key', 'text-anchor': 'middle' }, wheel);
  const centerSignature = svgEl('text', { x: CENTER, y: CENTER + 14, class: 'wheel-sig', 'text-anchor': 'middle' }, wheel);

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
    wheel,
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

  toggle.addEventListener('click', () => setOpen(!state.harmony.open));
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

  function renderWheel(key: Key): void {
    const keySlot = FIFTHS_ORDER.indexOf(majorTonicOf(key) as (typeof FIFTHS_ORDER)[number]);
    for (const { group, text, key: segmentKey, slot } of segments) {
      const label = keyLabel(segmentKey, slot);
      text.textContent = label;
      text.setAttribute('font-size', String(label.length > 5 ? 8 : label.length > 3 ? 10 : 12));
      // La tonalidad y los dos vecinos de cada anillo contienen los acordes de la tonalidad
      const distance = (slot - keySlot + 12) % 12;
      group.classList.toggle('family', distance === 0 || distance === 1 || distance === 11);
      const selected = segmentKey.quality === key.quality && segmentKey.tonic === key.tonic;
      group.classList.toggle('tonic', selected);
      group.setAttribute('aria-label', `${label} ${segmentKey.quality} key`);
      group.setAttribute('aria-pressed', String(selected));
    }
    centerName.textContent = `${nameOf(key.tonic)}${key.quality === 'minor' ? 'm' : ''}`;
    centerSignature.textContent = signatureText(key);
  }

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
          `${nameOf(m.fromNote)} `,
          h('small', '', roleIn(move.from, m.fromNote)),
          ' → ',
          `${nameOf(m.toNote)} `,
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
    renderWheel(key);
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
