export const CHORDS: Record<string, readonly number[]> = {
  Major: [0, 4, 7],
  Minor: [0, 3, 7],
  Diminished: [0, 3, 6],
  Augmented: [0, 4, 8],
  Sus2: [0, 2, 7],
  Sus4: [0, 5, 7],
  'Dominant 7': [0, 4, 7, 10],
  'Major 7': [0, 4, 7, 11],
  'Minor 7': [0, 3, 7, 10],
  'Half-diminished 7': [0, 3, 6, 10],
  'Power chord': [0, 7],
  // Avanzados. Las notas van apiladas (R, 3ª, 5ª, 7ª, 9ª) para que la inversión se cuente igual que en los demás
  'Major 6': [0, 4, 7, 9],
  'Minor 6': [0, 3, 7, 9],
  'Diminished 7': [0, 3, 6, 9],
  'Minor-major 7': [0, 3, 7, 11],
  'Dominant 9': [0, 4, 7, 10, 2],
  'Major 9': [0, 4, 7, 11, 2],
  'Minor 9': [0, 3, 7, 10, 2],
};

export const TRIADS: Record<string, readonly number[]> = {
  Major: [0, 4, 7],
  Minor: [0, 3, 7],
  Diminished: [0, 3, 6],
  Augmented: [0, 4, 8],
};

export const CHORD_SYMBOLS: Record<string, string> = {
  Major: '',
  Minor: 'm',
  Diminished: 'dim',
  Augmented: 'aug',
  Sus2: 'sus2',
  Sus4: 'sus4',
  'Dominant 7': '7',
  'Major 7': 'maj7',
  'Minor 7': 'm7',
  'Half-diminished 7': 'm7b5',
  'Power chord': '5',
  'Major 6': '6',
  'Minor 6': 'm6',
  'Diminished 7': 'dim7',
  'Minor-major 7': 'm(maj7)',
  'Dominant 9': '9',
  'Major 9': 'maj9',
  'Minor 9': 'm9',
};

export type ChordFunction = 'root' | 'third' | 'fifth' | 'seventh' | 'suspended' | 'extension';

// Se clasifica por intervalo y no por posición en la lista: en un sus2 el 2º grado ocupa el lugar de la 3ª
const CHORD_FUNCTIONS: Record<number, ChordFunction> = {
  0: 'root',
  2: 'suspended',
  3: 'third',
  4: 'third',
  5: 'suspended',
  6: 'fifth', // b5 de un disminuido
  7: 'fifth',
  8: 'fifth', // #5 de un aumentado
  9: 'seventh', // 7ª disminuida
  10: 'seventh',
  11: 'seventh',
};

// Un mismo intervalo hace de cosas distintas según el acorde: el 2 es una suspensión en un sus2 pero una 9ª
// si el acorde ya tiene 3ª; y el 9 es la 7ª de un disminuido pero una 6ª o 13ª en los demás. Por eso se pasa el acorde.
export function chordFunction(interval: number, chord: readonly number[] = []): ChordFunction | undefined {
  const hasThird = chord.includes(3) || chord.includes(4);
  if (hasThird && (interval === 2 || interval === 5)) return 'extension';
  if (interval === 9 && !(chord.includes(3) && chord.includes(6))) return 'extension';
  // Las extensiones alteradas se reconocen porque el intervalo "normal" de su función ya está en el acorde
  if (interval === 1) return 'extension'; // b9
  if (interval === 3 && chord.includes(4)) return 'extension'; // #9, con 3ª mayor
  if ((interval === 6 || interval === 8) && chord.includes(7)) return 'extension'; // #11 y b13, con 5ª justa
  return CHORD_FUNCTIONS[interval];
}

export interface ChordShape {
  root: number;
  intervals: readonly number[]; // relativos a la raíz del acorde, no a la tónica de la tonalidad
}

export interface DiatonicChord extends ChordShape {
  degree: number; // 0-6
  shape: string; // clave en CHORDS
  numeral: string;
  suffix: string; // para nombrar el acorde: '', 'm', '°', '7'...
}

interface ChordQuality {
  shape: string;
  suffix: string;
  upperCase: boolean;
  mark: string;
}

// La clave son los intervalos del acorde; el numeral es en mayúscula si la 3ª es mayor y en minúscula si es menor
const CHORD_QUALITIES: Record<string, ChordQuality> = {
  '0,4,7': { shape: 'Major', suffix: '', upperCase: true, mark: '' },
  '0,3,7': { shape: 'Minor', suffix: 'm', upperCase: false, mark: '' },
  '0,3,6': { shape: 'Diminished', suffix: '°', upperCase: false, mark: '°' },
  '0,4,8': { shape: 'Augmented', suffix: '+', upperCase: true, mark: '+' },
  '0,4,7,11': { shape: 'Major 7', suffix: 'maj7', upperCase: true, mark: 'maj7' },
  '0,3,7,10': { shape: 'Minor 7', suffix: 'm7', upperCase: false, mark: '7' },
  '0,4,7,10': { shape: 'Dominant 7', suffix: '7', upperCase: true, mark: '7' },
  '0,3,6,10': { shape: 'Half-diminished 7', suffix: 'ø7', upperCase: false, mark: 'ø7' },
};

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'] as const;

// Nombre y numeral romano de un acorde construido sobre un grado; sirve también para acordes que no son diatónicos
export function describeChord(degree: number, intervals: readonly number[]): Pick<DiatonicChord, 'shape' | 'numeral' | 'suffix'> {
  const roman = ROMAN[degree] ?? '';
  const quality = CHORD_QUALITIES[intervals.join(',')];
  if (!quality) return { shape: '', numeral: roman, suffix: '' };
  return {
    shape: quality.shape,
    numeral: (quality.upperCase ? roman : roman.toLowerCase()) + quality.mark,
    suffix: quality.suffix,
  };
}

// Apila terceras saltando de grado en grado (i, i+2, i+4, i+6); solo tiene sentido en escalas de 7 notas
export function diatonicChords(root: number, scale: readonly number[], size = 3): DiatonicChord[] {
  const semitonesAbove = (from: number, steps: number): number => {
    const index = from + steps;
    // Al pasar de la octava hay que sumar 12 para que el intervalo salga positivo
    return (scale[index % scale.length] ?? 0) + (index >= scale.length ? 12 : 0);
  };

  return scale.map((degreeSemitones, degree) => {
    const intervals = Array.from({ length: size }, (_, i) =>
      i === 0 ? 0 : semitonesAbove(degree, 2 * i) - degreeSemitones,
    );
    return { degree, root: (root + degreeSemitones) % 12, intervals, ...describeChord(degree, intervals) };
  });
}
