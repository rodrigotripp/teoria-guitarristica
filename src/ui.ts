import { FRET_WINDOWS, STRINGS } from './config';
import { nameOf } from './naming';
import { activeChord, chordSize } from './selection';
import { markDirty, state } from './state';
import type { Display, LabelMode } from './state';
import { diatonicChords } from './theory/chords';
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

// Devuelve la función que vuelca el estado en los selectores: el panel de armonía cambia el estado por su cuenta
function initSelectors(): () => void {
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
  const accidentalsSelect = byId<HTMLSelectElement>('accidentals');
  const labelsSelect = byId<HTMLSelectElement>('labels');

  function fillRoots(): void {
    rootSelect.replaceChildren(
      ...Array.from({ length: 12 }, (_, i) => new Option(nameOf(i), String(i), false, i === state.root)),
    );
  }

  function fillFretWindows(): void {
    fretWindowSelect.replaceChildren(
      new Option('All frets', ''),
      ...FRET_WINDOWS.map((zone, i) => new Option(`${zone.from}–${zone.to}`, String(i))),
    );
  }

  function fillShapes(): void {
    const names = Object.keys(SHAPES[state.view]);
    shapeSelect.replaceChildren(...names.map((name) => new Option(name, name, false, name === state.shape)));
    shapeLabel.textContent = SHAPE_LABELS[state.view];
  }

  // Los nombres dependen de la tónica, el modo y la notación, así que se regeneran cuando cambia cualquiera
  function fillDegrees(): void {
    const chords = state.view === 'mode' ? diatonicChords(state.root, SHAPES.mode[state.shape] ?? []) : [];
    degreeSelect.replaceChildren(
      new Option('None', '', false, state.degree === null),
      ...chords.map((chord) => {
        const label = `${chord.numeral} – ${nameOf(chord.root)}${chord.suffix}`;
        return new Option(label, String(chord.degree), false, chord.degree === state.degree);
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
    // En una progresión la forma la elige la cercanía al acorde anterior, no la inversión
    inversionWrap.hidden = activeChord() === null || state.stringSet === null || state.progression !== null;
  }

  function syncControls(): void {
    viewSelect.value = state.view;
    accidentalsSelect.value = state.flats ? 'flat' : 'sharp';
    fillRoots();
    fillShapes();
    fillDegrees();
    refreshChordControls();
  }

  // Cada vista tiene su propio catálogo: se vuelve al primero para no dejar un `shape` que no existe en la nueva
  function applyView(): void {
    state.shape = Object.keys(SHAPES[state.view])[0] ?? '';
    state.degree = null;
    syncControls();
  }

  fillFretWindows();
  applyView();

  // Cambiar a mano la tónica o el acorde deja de ser seguir la progresión
  onChange(rootSelect, () => {
    state.root = Number(rootSelect.value);
    state.progression = null;
    fillDegrees();
  });
  onChange(viewSelect, () => {
    state.view = viewSelect.value as View;
    state.progression = null;
    applyView();
  });
  onChange(shapeSelect, () => {
    state.shape = shapeSelect.value;
    state.progression = null;
    fillDegrees();
    refreshChordControls();
  });
  onChange(degreeSelect, () => {
    state.degree = optionalNumber(degreeSelect.value);
    state.progression = null;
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
  onChange(accidentalsSelect, () => {
    state.flats = accidentalsSelect.value === 'flat';
    fillRoots();
    fillDegrees();
  });
  onChange(labelsSelect, () => {
    state.labels = labelsSelect.value as LabelMode;
  });

  return syncControls;
}

export function initUi(): { syncControls: () => void } {
  initPanel();
  initDisplayToggle();
  return { syncControls: initSelectors() };
}
