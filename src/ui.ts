import { FRET_WINDOWS, STRINGS } from './config';
import { atLeast, availableShapes, availableViews, enforceLevel, LEVEL_LABELS, LEVELS } from './levels';
import type { Level } from './levels';
import { nameOf } from './naming';
import { saveState } from './persistence';
import { activeChord, chordSize } from './selection';
import { markDirty, state, toggleFocus } from './state';
import type { Display, LabelMode } from './state';
import { diatonicChords } from './theory/chords';
import type { Notation } from './theory/notes';
import { SHAPES } from './theory/shapes';
import type { View } from './theory/shapes';
import { TUNINGS } from './theory/tunings';

const SHAPE_LABELS: Record<View, string> = { scale: 'Scale', mode: 'Mode', chord: 'Chord', triad: 'Triad' };
const INVERSION_LABELS = ['Root position', '1st inversion', '2nd inversion', '3rd inversion', '4th inversion'];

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

let closeControlsPanel: () => void = () => {};

// El panel de armonía y el menú comparten pantalla en móvil: abrir uno cierra el otro
export function closeControls(): void {
  closeControlsPanel();
}

// En móvil el panel se abre y se cierra; en escritorio siempre está desplegado y esto no tiene efecto
function initPanel(): void {
  const panel = byId('controls');
  const toggle = byId('controls-toggle');

  function setOpen(open: boolean): void {
    panel.toggleAttribute('data-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    if (open && state.harmony.open) {
      state.harmony.open = false;
      markDirty();
    }
  }
  closeControlsPanel = () => setOpen(false);

  toggle.addEventListener('click', () => setOpen(!panel.hasAttribute('data-open')));
  // En fase de captura: OrbitControls gestiona el canvas por su cuenta y no debe impedir que el menú se cierre
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (event.target instanceof Node && !panel.contains(event.target)) setOpen(false);
    },
    true,
  );
  // Escape devuelve la pantalla a su estado normal: cierra el menú y suelta la nota elegida
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    setOpen(false);
    if (state.focus) toggleFocus(null);
  });
}

// Tarjeta plegable: solo se nota en pantallas estrechas (el CSS ignora el atributo en las anchas)
function initInfoCard(): void {
  const card = byId('info-card');
  const toggle = byId('info-toggle');
  toggle.addEventListener('click', () => {
    const collapsed = card.toggleAttribute('data-collapsed');
    toggle.setAttribute('aria-expanded', String(!collapsed));
    toggle.textContent = collapsed ? 'Details' : 'Hide';
  });
}

function initDisplayToggle(): () => void {
  const canvas = byId('game');
  const board2d = byId('board2d-scroll');
  const select = byId<HTMLSelectElement>('display');
  const error = byId('display-error');

  function apply(): void {
    select.value = state.display;
    canvas.toggleAttribute('hidden', state.display !== '3d');
    board2d.toggleAttribute('hidden', state.display !== '2d');
  }
  apply();
  select.addEventListener('change', () => {
    state.display = select.value as Display;
    apply();
    markDirty();
  });
  return () => {
    state.display = '2d';
    const option = select.querySelector<HTMLOptionElement>('option[value="3d"]');
    if (option) option.disabled = true;
    error.textContent = '3D unavailable. Showing 2D; reload and select 3D to retry.';
    error.hidden = false;
    apply();
    markDirty();
  };
}

function initShare(): void {
  const button = byId('share');
  button.addEventListener('click', async () => {
    const label = button.textContent;
    saveState(); // el enlace debe reflejar justo lo que se ve ahora
    try {
      await navigator.clipboard.writeText(location.href);
      button.textContent = 'Copied!';
    } catch {
      button.textContent = 'Copy the address bar';
    }
    setTimeout(() => (button.textContent = label), 1800);
  });
}

// Devuelve la función que vuelca el estado en los selectores: el panel de armonía cambia el estado por su cuenta
function initSelectors(): () => void {
  const levelSelect = byId<HTMLSelectElement>('level');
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
  const backdropWrap = byId('backdrop-wrap');
  const backdropSelect = byId<HTMLSelectElement>('backdrop');
  const fretWindowSelect = byId<HTMLSelectElement>('fret-window');
  const tuningSelect = byId<HTMLSelectElement>('tuning');
  const notationSelect = byId<HTMLSelectElement>('notation');
  const accidentalsSelect = byId<HTMLSelectElement>('accidentals');
  const labelsSelect = byId<HTMLSelectElement>('labels');

  // Lo que se ofrece depende del nivel; el HTML marca cada control con el nivel mínimo en data-min-level
  function applyLevelVisibility(): void {
    document.querySelectorAll<HTMLElement>('[data-min-level]').forEach((element) => {
      const minimum = element.dataset.minLevel as Level;
      element.toggleAttribute('data-level-hidden', !atLeast(state.level, minimum));
    });
  }

  function fillStatic(): void {
    levelSelect.replaceChildren(...LEVELS.map((level) => new Option(LEVEL_LABELS[level], level)));
    tuningSelect.replaceChildren(...TUNINGS.map((tuning, i) => new Option(tuning.name, String(i))));
    fretWindowSelect.replaceChildren(
      new Option('All frets', ''),
      ...FRET_WINDOWS.map((zone, i) => new Option(`${zone.from}–${zone.to}`, String(i))),
    );
  }

  function fillViews(): void {
    viewSelect.replaceChildren(
      ...availableViews(state.level).map((view) => new Option(SHAPE_LABELS[view], view, false, view === state.view)),
    );
  }

  function fillRoots(): void {
    rootSelect.replaceChildren(
      ...Array.from({ length: 12 }, (_, i) => new Option(nameOf(i), String(i), false, i === state.root)),
    );
  }

  function fillShapes(): void {
    const names = availableShapes(state.view, state.level);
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

  // La tonalidad cambia desde el círculo de quintas, así que la opción de fondo la nombra para que se sepa cuál es
  function fillBackdrop(): void {
    const { tonic, quality } = state.harmony.key;
    backdropSelect.replaceChildren(
      new Option('None', '', false, !state.backdrop),
      new Option(`Key scale: ${nameOf(tonic)} ${quality}`, 'key', false, state.backdrop),
    );
  }

  // Cuerdas, inversión y fondo solo tienen sentido con un acorde en pantalla, y sus opciones dependen de cuántas notas tiene
  function refreshChordControls(): void {
    const size = chordSize();
    // Al pasar de una tríada a un acorde de 7ª (o al revés) la selección anterior puede dejar de existir
    if (state.stringSet !== null && state.stringSet > STRINGS - size) state.stringSet = null;
    if (state.inversion !== null && state.inversion >= size) state.inversion = null;
    fillStringSets(size);
    fillInversions(size);
    fillBackdrop();
    degreeWrap.hidden = state.view !== 'mode';
    stringSetWrap.hidden = activeChord() === null;
    backdropWrap.hidden = activeChord() === null;
    // En una progresión la forma la elige la cercanía al acorde anterior, no la inversión
    inversionWrap.hidden = activeChord() === null || state.stringSet === null || state.progression !== null;
  }

  function syncControls(): void {
    enforceLevel();
    applyLevelVisibility();
    levelSelect.value = state.level;
    tuningSelect.value = String(state.tuning);
    accidentalsSelect.value = state.flats ? 'flat' : 'sharp';
    notationSelect.value = state.notation;
    labelsSelect.value = state.labels;
    fretWindowSelect.value = state.fretWindow === null ? '' : String(state.fretWindow);
    fillViews();
    fillRoots();
    fillShapes();
    fillDegrees();
    refreshChordControls();
  }

  // Cada vista tiene su propio catálogo: se vuelve al primero para no dejar un `shape` que no existe en la nueva
  function applyView(): void {
    state.shape = availableShapes(state.view, state.level)[0] ?? '';
    state.degree = null;
    syncControls();
  }

  fillStatic();
  syncControls();

  onChange(levelSelect, () => {
    state.level = levelSelect.value as Level;
    syncControls();
  });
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
  onChange(backdropSelect, () => {
    state.backdrop = backdropSelect.value === 'key';
  });
  onChange(fretWindowSelect, () => {
    state.fretWindow = optionalNumber(fretWindowSelect.value);
  });
  onChange(tuningSelect, () => {
    state.tuning = Number(tuningSelect.value);
  });
  onChange(notationSelect, () => {
    state.notation = notationSelect.value as Notation;
    fillRoots();
    fillDegrees();
    fillBackdrop();
  });
  onChange(accidentalsSelect, () => {
    state.flats = accidentalsSelect.value === 'flat';
    fillRoots();
    fillDegrees();
    fillBackdrop();
  });
  onChange(labelsSelect, () => {
    state.labels = labelsSelect.value as LabelMode;
  });

  return syncControls;
}

export function initUi(): { syncControls: () => void; fallbackTo2d: () => void } {
  initPanel();
  initInfoCard();
  const fallbackTo2d = initDisplayToggle();
  initShare();
  return { syncControls: initSelectors(), fallbackTo2d };
}
