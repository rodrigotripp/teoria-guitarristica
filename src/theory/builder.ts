import { CHORDS, diatonicChords } from './chords';
import { HARMONIC_FUNCTIONS, keyScale } from './harmony';
import type { HarmonicFunction, KeyQuality } from './harmony';

export type BuildPart = 'third' | 'fifth' | 'seventh' | 'ninth' | 'eleventh' | 'thirteenth';
// Para cada parte, el índice de la opción elegida en BUILD_PARTS; 0 es siempre la opción por defecto
export type BuildState = Record<BuildPart, number>;

interface PartOption {
  label: string;
  interval: number | null; // semitonos sobre la raíz; null = esa parte no suena
}

interface PartSpec {
  part: BuildPart;
  label: string;
  options: PartOption[];
}

// El orden es el de apilar terceras: de él sale el orden de las notas, y con él qué cuenta como inversión
export const BUILD_PARTS: PartSpec[] = [
  {
    part: 'third',
    label: '3rd',
    options: [
      { label: 'Major', interval: 4 },
      { label: 'Minor', interval: 3 },
      { label: 'Sus2', interval: 2 },
      { label: 'Sus4', interval: 5 },
      { label: 'None', interval: null },
    ],
  },
  {
    part: 'fifth',
    label: '5th',
    options: [
      { label: 'Perfect', interval: 7 },
      { label: 'Flat (b5)', interval: 6 },
      { label: 'Sharp (#5)', interval: 8 },
      { label: 'None', interval: null },
    ],
  },
  {
    part: 'seventh',
    label: '7th',
    options: [
      { label: 'None', interval: null },
      { label: 'Minor (b7)', interval: 10 },
      { label: 'Major (maj7)', interval: 11 },
      { label: 'Diminished (bb7)', interval: 9 },
    ],
  },
  {
    part: 'ninth',
    label: '9th',
    options: [
      { label: 'None', interval: null },
      { label: 'Flat (b9)', interval: 1 },
      { label: 'Natural (9)', interval: 2 },
      { label: 'Sharp (#9)', interval: 3 },
    ],
  },
  {
    part: 'eleventh',
    label: '11th',
    options: [
      { label: 'None', interval: null },
      { label: 'Natural (11)', interval: 5 },
      { label: 'Sharp (#11)', interval: 6 },
    ],
  },
  {
    part: 'thirteenth',
    label: '13th',
    options: [
      { label: 'None', interval: null },
      { label: 'Flat (b13)', interval: 8 },
      { label: 'Natural (13)', interval: 9 },
    ],
  },
];

export const defaultBuild = (): BuildState => ({ third: 0, fifth: 0, seventh: 0, ninth: 0, eleventh: 0, thirteenth: 0 });

function intervalOf(build: BuildState, part: BuildPart): number | null {
  const spec = BUILD_PARTS.find((p) => p.part === part);
  return spec?.options[build[part]]?.interval ?? null;
}

// Las partes que de verdad aportan una nota: si una parte repite un intervalo ya puesto por otra anterior (una #9 con 3ª
// menor, una 9ª natural con sus2, una 13ª natural con una 7ª disminuida) no suma nada y no debe aparecer en el nombre.
function effectiveIntervals(build: BuildState): Record<BuildPart, number | null> {
  const seen = new Set([0]);
  const result = {} as Record<BuildPart, number | null>;
  for (const { part } of BUILD_PARTS) {
    const interval = intervalOf(build, part);
    result[part] = interval !== null && !seen.has(interval) ? interval : null;
    if (result[part] !== null) seen.add(interval as number);
  }
  return result;
}

// Las opciones de una parte que no añadirían nada porque otra parte anterior ya pone esa nota (una #9 con 3ª menor, una 11ª
// natural con sus4, una 13ª natural con 7ª disminuida). Devuelve el índice de cada una y el nombre de la parte que la cubre.
export function redundantOptions(build: BuildState, part: BuildPart): Map<number, string> {
  const placed = new Map<number, string>([[0, 'root']]);
  const effective = effectiveIntervals(build);
  for (const spec of BUILD_PARTS) {
    if (spec.part === part) break;
    const interval = effective[spec.part];
    if (interval !== null) placed.set(interval, spec.label);
  }
  const options = BUILD_PARTS.find((spec) => spec.part === part)?.options ?? [];
  const result = new Map<number, string>();
  options.forEach(({ interval }, i) => {
    const owner = interval === null ? undefined : placed.get(interval);
    if (owner) result.set(i, owner);
  });
  return result;
}

// Una parte elegida antes de que otra la cubriera no suena ni se nombra: se devuelve a "None" para que el selector
// no muestre una opción que no hace nada. El acorde resultante es el mismo.
export function dropRedundantParts(build: BuildState): void {
  for (const { part } of BUILD_PARTS) {
    if (redundantOptions(build, part).has(build[part])) build[part] = 0;
  }
}

// Intervalos del acorde en orden de apilado (raíz, 3ª, 5ª, 7ª, 9ª, 11ª, 13ª); si dos partes coinciden suena una sola vez
export function buildIntervals(build: BuildState): number[] {
  const effective = effectiveIntervals(build);
  return [0, ...BUILD_PARTS.flatMap(({ part }) => (effective[part] === null ? [] : [effective[part] as number]))];
}

const wrap = (items: string[]): string => (items.length > 0 ? `(${items.join(',')})` : '');

// El símbolo del acorde, a partir de lo que el usuario eligió y no de los intervalos sueltos: una 9ª aumentada y una 3ª
// menor son el mismo intervalo, y solo sabiendo qué parte los puso se puede nombrar bien.
export function chordSymbol(build: BuildState): string {
  const { third, fifth, seventh, ninth, eleventh, thirteenth } = effectiveIntervals(build);

  const minor = third === 3;
  const major = third === 4;
  const sus = third === 2 ? 'sus2' : third === 5 ? 'sus4' : '';
  const natural9 = ninth === 2;
  const natural11 = eleventh === 5;
  const natural13 = thirteenth === 9;
  const naturals = [natural9 ? '9' : '', natural11 ? '11' : '', natural13 ? '13' : ''].filter(Boolean);
  const altered = [
    ninth === 1 ? 'b9' : '',
    ninth === 3 ? '#9' : '',
    eleventh === 6 ? '#11' : '',
    thirteenth === 8 ? 'b13' : '',
  ].filter(Boolean);

  // Dos notas sin tercera no son mayores ni menores: es el acorde de potencia
  if (third === null && fifth === 7 && seventh === null && naturals.length + altered.length === 0) return '5';

  if (minor && fifth === 6) {
    const base = seventh === 9 ? 'dim7' : seventh === 10 ? 'm7b5' : seventh === 11 ? 'm(maj7)b5' : 'dim';
    return base + wrap([...naturals, ...altered]);
  }
  if (major && fifth === 8) {
    const base = seventh === 10 ? '7#5' : seventh === 11 ? 'maj7#5' : 'aug';
    return base + wrap([...naturals, ...altered]);
  }

  let name = '';
  const adds: string[] = [];
  if (seventh === null) {
    name = minor ? 'm' : '';
    if (natural13 && natural9) name += '6/9';
    else if (natural13) name += '6';
    else {
      if (natural9) adds.push('add9');
      if (natural11) adds.push('add11');
    }
  } else {
    // La extensión natural más alta da el número del acorde: con 7ª y 9ª es "9", con 13ª es "13"
    const top = natural13 ? 13 : natural11 ? 11 : natural9 ? 9 : 7;
    if (seventh === 11) name = minor ? `m(maj${top})` : `maj${top}`;
    else name = `${minor ? 'm' : ''}${top}`;
  }
  const notes: string[] = [];
  if (fifth === 6) notes.push('b5');
  if (fifth === 8) notes.push('#5');
  if (fifth === null) notes.push('no5');
  if (third === null && !(fifth === 7 && seventh === null)) notes.push('no3');
  if (seventh === 9) notes.push('bb7');
  return name + sus + adds.join('') + wrap([...notes, ...altered]);
}

// Si el acorde construido es uno del catálogo, su nombre; si no, null ("acorde propio")
export function catalogName(build: BuildState): string | null {
  const wanted = [...buildIntervals(build)].sort((a, b) => a - b).join(',');
  return Object.entries(CHORDS).find(([, intervals]) => [...intervals].sort((a, b) => a - b).join(',') === wanted)?.[0] ?? null;
}

// Lo contrario: qué partes producen unos intervalos dados. Sirve para empezar a construir desde un acorde conocido.
export function buildFromIntervals(intervals: readonly number[]): BuildState {
  const has = (i: number): boolean => intervals.includes(i);
  const indexOf = (part: BuildPart, interval: number | null): number => {
    const options = BUILD_PARTS.find((p) => p.part === part)?.options ?? [];
    return Math.max(0, options.findIndex((o) => o.interval === interval));
  };
  const hasThird = has(3) || has(4);
  const diminished = has(3) && has(6) && has(9);

  return {
    third: indexOf('third', has(4) ? 4 : has(3) ? 3 : has(2) ? 2 : has(5) ? 5 : null),
    fifth: indexOf('fifth', has(7) ? 7 : has(6) ? 6 : has(8) ? 8 : null),
    seventh: indexOf('seventh', has(10) ? 10 : has(11) ? 11 : diminished ? 9 : null),
    ninth: indexOf('ninth', has(1) ? 1 : has(2) && hasThird ? 2 : has(3) && has(4) ? 3 : null),
    eleventh: indexOf('eleventh', has(5) && hasThird ? 5 : has(6) && has(7) ? 6 : null),
    thirteenth: indexOf('thirteenth', has(8) && has(7) ? 8 : has(9) && !diminished ? 9 : null),
  };
}

// Cómo suena, en una o dos frases: lo que distingue a cada familia de acordes y por qué
export function chordCharacter(build: BuildState): string {
  const { third, fifth, seventh, ninth, eleventh, thirteenth } = effectiveIntervals(build);
  const altered = ninth === 1 || ninth === 3 || eleventh === 6 || thirteenth === 8;
  const extended = ninth !== null || eleventh !== null || thirteenth !== null;

  let text: string;
  if (third === null && fifth === 7 && seventh === null && !extended) {
    text = 'Neither major nor minor: with no 3rd it fits both, which is why it dominates distorted guitar.';
  } else if (third === 2 || third === 5) {
    text = 'Open and unsettled: the suspended note takes the place of the 3rd, so the chord leans toward resolving to it.';
  } else if (third === 3 && fifth === 6) {
    text = seventh === 9
      ? 'Symmetrical and very unstable: every note is a minor third apart, so it can resolve in several directions.'
      : seventh === 10
        ? 'Half-diminished: darker than a minor 7th. It is the ii chord of a minor key and likes to go to a dominant V7.'
        : 'Tense and compact: a minor 3rd with a flat 5th. It leans toward the chord a half step above its root.';
  } else if (third === 4 && fifth === 8) {
    text = 'Unresolved and floating: the raised 5th pulls upward and no note feels like home.';
  } else if (third === 4 && seventh === 10) {
    text = 'Tense: the major 3rd and the flat 7th form a tritone that wants to resolve, typically down a fifth (G7 to C).';
  } else if (third === 4 && seventh === 11) {
    text = 'Bright and dreamy: the major 7th sits a half step under the root, adding colour without much tension.';
  } else if (third === 3 && seventh === 10) {
    text = 'Soft and mellow: a minor chord with a gentle flat 7th. It works as ii, iii or vi in a major key.';
  } else if (third === 3 && seventh === 11) {
    text = 'Dark and cinematic: a minor sound with a major 7th, whose half step under the root adds a leading-tone tension.';
  } else if (third === 4 && seventh === null && !extended) {
    text = 'Bright and stable: a major 3rd over a perfect 5th.';
  } else if (third === 3 && seventh === null && !extended) {
    text = 'Darker and more inward: the minor 3rd changes the colour while the root and 5th stay the same.';
  } else if (seventh === null && extended) {
    text = 'A triad with an added colour note and no 7th, so it stays open and stable instead of leaning anywhere.';
  } else {
    text = 'A custom stack: change one part at a time and listen to what each note adds.';
  }
  return altered
    ? `${text} The altered notes add tension, and are most at home on dominant chords.`
    : text;
}

export interface DiatonicContext {
  tonic: number;
  quality: KeyQuality;
  numeral: string;
  harmonicFunction: HarmonicFunction;
}

// En qué tonalidades mayores y menores naturales aparece el acorde sin salirse de ellas, y con qué función
export function diatonicContexts(root: number, intervals: readonly number[]): DiatonicContext[] {
  const size = intervals.length;
  if (size !== 3 && size !== 4) return [];
  const wanted = [...intervals].sort((a, b) => a - b).join(',');
  const found: DiatonicContext[] = [];

  for (const quality of ['major', 'minor'] as const) {
    for (let tonic = 0; tonic < 12; tonic++) {
      for (const chord of diatonicChords(tonic, keyScale({ tonic, quality }), size)) {
        if (chord.root !== root || [...chord.intervals].sort((a, b) => a - b).join(',') !== wanted) continue;
        found.push({ tonic, quality, numeral: chord.numeral, harmonicFunction: HARMONIC_FUNCTIONS[chord.degree] ?? 'Tonic' });
      }
    }
  }
  return found;
}
