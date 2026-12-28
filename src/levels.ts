import { state } from './state';
import { SHAPES } from './theory/shapes';
import type { View } from './theory/shapes';

export type Level = 'essentials' | 'intermediate' | 'advanced';

export const LEVELS: readonly Level[] = ['essentials', 'intermediate', 'advanced'];

export const LEVEL_LABELS: Record<Level, string> = {
  essentials: 'Essentials',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

export const atLeast = (level: Level, minimum: Level): boolean => LEVELS.indexOf(level) >= LEVELS.indexOf(minimum);

// Vistas disponibles: lo básico no necesita modos ni tríadas por grupos de cuerdas
const ESSENTIAL_VIEWS: readonly View[] = ['scale', 'chord'];

export function availableViews(level: Level): View[] {
  return (['scale', 'mode', 'chord', 'triad'] as const).filter(
    (view) => atLeast(level, 'intermediate') || ESSENTIAL_VIEWS.includes(view),
  );
}

// Nivel mínimo de cada forma; lo que no aparece aquí es de nivel intermedio.
// El catálogo vive en los datos de teoría y esto solo decide qué parte se ofrece, sin tocar la lógica.
const MIN_LEVEL: Record<View, Record<string, Level>> = {
  scale: {
    Major: 'essentials',
    'Natural minor': 'essentials',
    'Major pentatonic': 'essentials',
    'Minor pentatonic': 'essentials',
    'Harmonic minor': 'advanced',
    'Melodic minor': 'advanced',
    'Whole tone': 'advanced',
    'Diminished (whole-half)': 'advanced',
    'Phrygian dominant': 'advanced',
    'Lydian dominant': 'advanced',
    Altered: 'advanced',
  },
  mode: {},
  chord: {
    Major: 'essentials',
    Minor: 'essentials',
    'Dominant 7': 'essentials',
    'Power chord': 'essentials',
    'Major 6': 'advanced',
    'Minor 6': 'advanced',
    'Diminished 7': 'advanced',
    'Minor-major 7': 'advanced',
    'Dominant 9': 'advanced',
    'Major 9': 'advanced',
    'Minor 9': 'advanced',
  },
  triad: {},
};

export function availableShapes(view: View, level: Level): string[] {
  return Object.keys(SHAPES[view]).filter((name) => atLeast(level, MIN_LEVEL[view][name] ?? 'intermediate'));
}

// Al bajar de nivel hay que soltar todo lo que el nivel nuevo ya no ofrece, o se vería una forma que no existe en los selectores
export function enforceLevel(): void {
  const { level } = state;
  const views = availableViews(level);
  if (!views.includes(state.view)) {
    state.view = 'scale';
    state.shape = '';
    state.degree = null;
    state.progression = null;
  }
  const shapes = availableShapes(state.view, level);
  if (!shapes.includes(state.shape)) {
    state.shape = shapes[0] ?? '';
    state.degree = null;
    state.progression = null;
  }
  if (!atLeast(level, 'intermediate')) {
    state.stringSet = null;
    state.inversion = null;
    state.fretWindow = null;
    state.backdrop = false;
    state.degree = null;
    state.progression = null;
    state.harmony.open = false;
  }
  if (!atLeast(level, 'advanced')) state.tuning = 0;
}
