import { FRET_WINDOWS, STRINGS } from './config';
import { activeChord, chordSize } from './selection';
import { markDirty, state } from './state';
import type { Display, LabelMode } from './state';
import { diatonicTriads } from './theory/chords';
import { noteName, NOTES } from './theory/notes';
import type { Notation } from './theory/notes';
import { SHAPES } from './theory/shapes';
import type { View } from './theory/shapes';

const SHAPE_LABELS: Record<View, string> = { scale: 'Scale', mode: 'Mode', chord: 'Chord', triad: 'Triad' };
const INVERSION_LABELS = ['Root position', '1st inversion', '2nd inversion', '3rd inversion'];

function byId<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

// Las opciones "sin filtro" usan value="" en el HTML y null en el estado
function optionalNumber(value: string): number | null {
  return value === '' ? null : Number(value);
}

// Todo cambio de un selector acaba pidiendo recalcular los marcadores
function onChange(select: HTMLSelectElement, handler: () => void): void {
  select.addEventListener('change', () => {
    handler();
    markDirty();
  });
}

// En móvil el panel se abre y se cierra; en escritorio siempre está desplegado y esto no tiene efecto
function initPanel(): void {
  const panel = byId('controls');
  const toggle = byId('controls-toggle');

  function setOpen(open: boolean): void {
    panel.toggleAttribute('data-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  }

  toggle.addEventListener('click', () => setOpen(!panel.hasAttribute('data-open')));
  // En fase de captura: OrbitControls gestiona el canvas por su cuenta y no debe impedir que el menú se cierre
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (event.target instanceof Node && !panel.contains(event.target)) setOpen(false);
    },
    true,
  );
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setOpen(false);
  });
}

function initDisplayToggle(): void {
  const canvas = byId('game');
  const board2d = byId('board2d-scroll');
  const select = byId<HTMLSelectElement>('display');

  select.addEventListener('change', () => {
    state.display = select.value as Display;
    canvas.toggleAttribute('hidden', state.display !== '3d');
    board2d.toggleAttribute('hidden', state.display !== '2d');
  });
}

function initSelectors(): void {
  const rootSelect = byId<HTMLSelectElement>('root');
  const viewSelect = byId<HTMLSelectElement>('view');
  const shapeSelect = byId<HTMLSelectElement>('shape');
  const shapeLabel = byId('shape-label');
  const degreeWrap = byId('degree-wrap');
  const degreeSelect = byId<HTMLSelectElement>('degree');
  const stringSetWrap = byId('string-set-wrap');
  const stringSetSelect = byId<HTMLSelectElement>('string-set');
  const inversionWrap = byId('inversion-wrap');
  const inversionSelect = byId<HTMLSelectElement>('inversion');
  const fretWindowSelect = byId<HTMLSelectElement>('fret-window');
  const notationSelect = byId<HTMLSelectElement>('notation');
  const labelsSelect = byId<HTMLSelectElement>('labels');

  function fillRoots(): void {
    rootSelect.replaceChildren(
      ...NOTES[state.notation].map((name, i) => new Option(name, String(i), false, i === state.root)),
    );
  }

  function fillFretWindows(): void {
    fretWindowSelect.replaceChildren(
      new Option('All frets', ''),
      ...FRET_WINDOWS.map((zone, i) => new Option(`${zone.from}–${zone.to}`, String(i))),
    );
  }

  // Los nombres dependen de la tónica, el modo y la notación, así que se regeneran cuando cambia cualquiera
  function fillDegrees(): void {
    const triads = state.view === 'mode' ? diatonicTriads(state.root, SHAPES.mode[state.shape] ?? []) : [];
    degreeSelect.replaceChildren(
      new Option('None', '', false, state.degree === null),
      ...triads.map((t) => {
        const label = `${t.numeral} – ${noteName(t.root, state.notation)}${t.suffix}`;
        return new Option(label, String(t.degree), false, t.degree === state.degree);
      }),
    );
  }

  // Un acorde de n notas ocupa n cuerdas contiguas, así que hay STRINGS - n + 1 grupos posibles
  function fillStringSets(size: number): void {
    const sets = size === 0 ? [] : Array.from({ length: STRINGS - size + 1 }, (_, i) => i);
    stringSetSelect.replaceChildren(
      new Option('All strings', '', false, state.stringSet === null),
      ...sets.map((i) => new Option(`${i + 1}–${i + size}`, String(i), false, i === state.stringSet)),
    );
  }

  function fillInversions(size: number): void {
    inversionSelect.replaceChildren(
      new Option('All', '', false, state.inversion === null),
      ...INVERSION_LABELS.slice(0, size).map((label, i) => new Option(label, String(i), false, i === state.inversion)),
    );
  }

  // Cuerdas e inversión solo tienen sentido con un acorde en pantalla, y sus opciones dependen de cuántas notas tiene
  function refreshChordControls(): void {
    const size = chordSize();
    // Al pasar de una tríada a un acorde de 7ª (o al revés) la selección anterior puede dejar de existir
    if (state.stringSet !== null && state.stringSet > STRINGS - size) state.stringSet = null;
    if (state.inversion !== null && state.inversion >= size) state.inversion = null;
    fillStringSets(size);
    fillInversions(size);
    degreeWrap.hidden = state.view !== 'mode';
    stringSetWrap.hidden = activeChord() === null;
    inversionWrap.hidden = activeChord() === null || state.stringSet === null;
  }

  // Cada vista tiene su propio catálogo: se vuelve al primero para no dejar un `shape` que no existe en la nueva
  function applyView(): void {
    const names = Object.keys(SHAPES[state.view]);
    state.shape = names[0] ?? '';
    state.degree = null;
    shapeSelect.replaceChildren(...names.map((name) => new Option(name, name)));
    shapeLabel.textContent = SHAPE_LABELS[state.view];
    fillDegrees();
    refreshChordControls();
  }

  fillRoots();
  fillFretWindows();
  applyView();

  onChange(rootSelect, () => {
    state.root = Number(rootSelect.value);
    fillDegrees();
  });
  onChange(viewSelect, () => {
    state.view = viewSelect.value as View;
    applyView();
  });
  onChange(shapeSelect, () => {
    state.shape = shapeSelect.value;
    fillDegrees();
    refreshChordControls();
  });
  onChange(degreeSelect, () => {
    state.degree = optionalNumber(degreeSelect.value);
    refreshChordControls();
  });
  onChange(stringSetSelect, () => {
    state.stringSet = optionalNumber(stringSetSelect.value);
    refreshChordControls();
  });
  onChange(inversionSelect, () => {
    state.inversion = optionalNumber(inversionSelect.value);
  });
  onChange(fretWindowSelect, () => {
    state.fretWindow = optionalNumber(fretWindowSelect.value);
  });
  onChange(notationSelect, () => {
    state.notation = notationSelect.value as Notation;
    fillRoots();
    fillDegrees();
  });
  onChange(labelsSelect, () => {
    state.labels = labelsSelect.value as LabelMode;
  });
}

export function initUi(): void {
  initPanel();
  initDisplayToggle();
  initSelectors();
}
