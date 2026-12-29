import { FRET_WINDOWS, FRETS, STRINGS } from './config';
import { availableShapes, availableViews, enforceLevel, LEVELS } from './levels';
import type { Level } from './levels';
import { state } from './state';
import { PROGRESSIONS, resolveProgression } from './theory/harmony';
import { BUILD_PARTS, defaultBuild } from './theory/builder';
import type { View } from './theory/shapes';
import { TUNINGS } from './theory/tunings';

const STORAGE_KEY = 'guitar-theory-state';

// Solo se escribe lo que no es el valor por defecto, para que el enlace sea corto
export function serializeState(): string {
  const params = new URLSearchParams();
  const put = (name: string, value: string | number | boolean | null): void => {
    if (value === null || value === false) return;
    params.set(name, value === true ? '1' : String(value));
  };

  put('lv', state.level);
  put('dp', state.display);
  put('v', state.view);
  put('r', state.root);
  put('s', state.shape);
  put('d', state.degree);
  put('n', state.notation);
  put('fl', state.flats);
  put('lb', state.labels);
  put('tu', state.tuning || null);
  put('ss', state.stringSet);
  put('iv', state.inversion);
  put('fw', state.fretWindow);
  put('bd', state.backdrop);
  put('cp', state.compare);
  // El acorde construido solo viaja en el enlace si se está construyendo, para no ensuciar el resto de enlaces
  if (state.view === 'build') put('bc', BUILD_PARTS.map(({ part }) => state.build[part]).join(','));
  put('ky', `${state.harmony.key.tonic}${state.harmony.key.quality === 'major' ? 'M' : 'm'}`);
  put('sv', state.harmony.sevenths);
  put('hm', state.panel === 'harmony');
  if (state.progression && state.harmony.preset !== null) {
    put('pr', state.harmony.preset);
    put('st', state.progression.index);
  }
  if (state.focus) put('fo', `${state.focus.string}.${state.focus.fret}`);
  return params.toString();
}

// Un enlace puede estar escrito a mano o venir de una versión anterior: cada valor se valida y, si no sirve, se ignora
function applyParams(params: URLSearchParams): void {
  const integer = (name: string, min: number, max: number): number | null => {
    const raw = params.get(name);
    if (raw === null) return null;
    const value = Number(raw);
    return Number.isInteger(value) && value >= min && value <= max ? value : null;
  };

  const level = params.get('lv') as Level | null;
  if (level && LEVELS.includes(level)) state.level = level;

  state.display = params.get('dp') === '2d' ? '2d' : '3d';
  const view = params.get('v') as View | null;
  if (view && availableViews(state.level).includes(view)) state.view = view;
  const shape = params.get('s');
  const shapes = availableShapes(state.view, state.level);
  state.shape = shape && shapes.includes(shape) ? shape : (shapes[0] ?? '');
  // Un enlace puede traer una comparación que ya no existe en este nivel o catálogo: se ignora
  const compare = params.get('cp');
  const comparable = state.view === 'scale' || state.view === 'mode';
  state.compare = compare && comparable && compare !== state.shape && shapes.includes(compare) ? compare : null;

  state.root = integer('r', 0, 11) ?? 0;
  state.degree = state.view === 'mode' ? integer('d', 0, 6) : null;
  state.notation = params.get('n') === 'solfege' ? 'solfege' : 'letter';
  state.flats = params.get('fl') === '1';
  state.labels = params.get('lb') === 'intervals' ? 'intervals' : 'notes';
  state.tuning = integer('tu', 0, TUNINGS.length - 1) ?? 0;
  state.stringSet = integer('ss', 0, STRINGS - 2);
  state.inversion = integer('iv', 0, 4);
  state.fretWindow = integer('fw', 0, FRET_WINDOWS.length - 1);
  state.backdrop = params.get('bd') === '1';

  // Seis índices, uno por parte, cada uno dentro de las opciones de su parte; si alguno no cuadra se descarta todo
  const parts = (params.get('bc') ?? '').split(',').map(Number);
  const validBuild =
    parts.length === BUILD_PARTS.length &&
    BUILD_PARTS.every(({ options }, i) => Number.isInteger(parts[i]) && (parts[i] ?? -1) >= 0 && (parts[i] ?? 99) < options.length);
  state.build = defaultBuild();
  if (validBuild) BUILD_PARTS.forEach(({ part }, i) => (state.build[part] = parts[i] ?? 0));

  const key = /^(\d+)([Mm])$/.exec(params.get('ky') ?? '');
  if (key && Number(key[1]) <= 11) {
    state.harmony.key = { tonic: Number(key[1]), quality: key[2] === 'M' ? 'major' : 'minor' };
  }
  state.harmony.sevenths = params.get('sv') === '1';
  state.panel = params.get('hm') === '1' ? 'harmony' : null;

  const focus = /^(\d)\.(\d+)$/.exec(params.get('fo') ?? '');
  if (focus && Number(focus[1]) < STRINGS && Number(focus[2]) <= FRETS) {
    state.focus = { string: Number(focus[1]), fret: Number(focus[2]) };
  }

  // La progresión se reconstruye desde su tipo y su paso; el acorde de los selectores sale de ella para que coincidan
  const presetIndex = integer('pr', 0, PROGRESSIONS.length - 1);
  const preset = presetIndex === null ? undefined : PROGRESSIONS[presetIndex];
  if (preset && presetIndex !== null && preset.quality === state.harmony.key.quality) {
    const chords = resolveProgression(state.harmony.key, preset, state.harmony.sevenths);
    const index = Math.min(integer('st', 0, chords.length - 1) ?? 0, chords.length - 1);
    const chord = chords[index];
    if (chord) {
      state.harmony.preset = presetIndex;
      state.progression = { chords, index };
      state.view = 'chord';
      state.root = chord.root;
      state.shape = chord.shape;
      state.degree = null;
    }
  }
  enforceLevel();
}

// Las preferencias de sonido (volumen, tempo) son del usuario y no de lo que está mirando, así que viven aparte de la URL
const SOUND_KEY = 'guitar-theory-sound';

export function loadSoundPrefs(): void {
  try {
    const raw = localStorage.getItem(SOUND_KEY);
    if (!raw) return;
    const prefs = JSON.parse(raw) as Partial<typeof state.sound>;
    if (typeof prefs.enabled === 'boolean') state.sound.enabled = prefs.enabled;
    if (typeof prefs.volume === 'number' && prefs.volume >= 0 && prefs.volume <= 1) state.sound.volume = prefs.volume;
    if (typeof prefs.bpm === 'number' && prefs.bpm >= 40 && prefs.bpm <= 200) state.sound.bpm = prefs.bpm;
  } catch {
    // Almacenamiento bloqueado o valor corrupto: se usan los valores por defecto
  }
}

export function saveSoundPrefs(): void {
  try {
    localStorage.setItem(SOUND_KEY, JSON.stringify(state.sound));
  } catch {
    // Sin almacenamiento, las preferencias duran lo que dure la sesión
  }
}

// El enlace de la barra de direcciones manda sobre lo guardado: quien abre un enlace compartido quiere verlo tal cual
export function restoreState(): void {
  loadSoundPrefs();
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    // El almacenamiento puede estar bloqueado (modo privado): se sigue sin recordar la sesión
  }
  const source = location.hash.slice(1) || stored;
  if (!source) return;
  try {
    applyParams(new URLSearchParams(source));
  } catch {
    // Un estado corrupto no debe impedir que la app arranque: se queda con los valores por defecto
  }
}

export function saveState(): void {
  const text = serializeState();
  history.replaceState(null, '', `#${text}`);
  try {
    localStorage.setItem(STORAGE_KEY, text);
  } catch {
    // Sin almacenamiento, la URL sigue sirviendo para volver a este punto
  }
}
