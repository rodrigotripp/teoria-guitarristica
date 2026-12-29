import { state } from './state';
import { atLeast, LEVELS } from './theory/level';
import type { Level } from './theory/level';
import type { BuildPart } from './theory/builder';
import { TRAINING_INTERVALS } from './theory/intervals';
import { SHAPES } from './theory/shapes';
import type { View } from './theory/shapes';

export { atLeast, LEVELS };
export type { Level };

export const LEVEL_LABELS: Record<Level, string> = {
  essentials: 'Essentials',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

// Vistas disponibles: lo básico no necesita modos, tríadas por grupos de cuerdas ni construir acordes
const ESSENTIAL_VIEWS: readonly View[] = ['scale', 'chord'];

export function availableViews(level: Level): View[] {
  return (['scale', 'mode', 'chord', 'triad', 'build'] as const).filter(
    (view) => atLeast(level, 'intermediate') || ESSENTIAL_VIEWS.includes(view),
  );
}

// Las partes del constructor que se ofrecen en cada nivel: las extensiones son de nivel avanzado
export const BUILD_PART_LEVEL: Record<BuildPart, Level> = {
  third: 'intermediate',
  fifth: 'intermediate',
  seventh: 'intermediate',
  ninth: 'advanced',
  eleventh: 'advanced',
  thirteenth: 'advanced',
};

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
  build: {},
};

// Los intervalos del entrenamiento: lo básico son los que construyen acordes mayores y menores, y el trítono es de nivel avanzado
const INTERVAL_MIN_LEVEL: Record<string, Level> = {
  'Minor 3rd': 'essentials',
  'Major 3rd': 'essentials',
  'Perfect 4th': 'essentials',
  'Perfect 5th': 'essentials',
  Octave: 'essentials',
  Tritone: 'advanced',
};

export function availableIntervals(level: Level): string[] {
  return TRAINING_INTERVALS.map((interval) => interval.name).filter((name) =>
    atLeast(level, INTERVAL_MIN_LEVEL[name] ?? 'intermediate'),
  );
}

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
    if (state.panel === 'harmony') state.panel = null;
  }
  if (!atLeast(level, 'advanced')) {
    state.tuning = 0;
    // Al bajar de nivel las partes del constructor que ya no se ofrecen vuelven a "None"
    for (const part of Object.keys(BUILD_PART_LEVEL) as BuildPart[]) {
      if (!atLeast(level, BUILD_PART_LEVEL[part])) state.build[part] = 0;
    }
  }
  // Comparar es de nivel intermedio, y la segunda forma tiene que seguir existiendo en el catálogo del nivel
  if (!atLeast(level, 'intermediate') || (state.compare && !availableShapes(state.view, level).includes(state.compare))) {
    state.compare = null;
  }
}
