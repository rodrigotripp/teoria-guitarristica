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
};

export type ChordFunction = 'root' | 'third' | 'fifth' | 'seventh' | 'suspended';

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

export function chordFunction(interval: number): ChordFunction | undefined {
  return CHORD_FUNCTIONS[interval];
}

export interface DiatonicTriad {
  degree: number; // 0-6
  root: number;
  intervals: readonly number[]; // relativos a la raíz de la tríada, no a la tónica del modo
  numeral: string;
  suffix: string; // para nombrar el acorde: '', 'm', '°', '+'
}

interface TriadQuality {
  suffix: string;
  upperCase: boolean;
  mark: string;
}

// La clave son los intervalos de la 3ª y la 5ª sobre la raíz de la tríada
const TRIAD_QUALITIES: Record<string, TriadQuality> = {
  '4,7': { suffix: '', upperCase: true, mark: '' },
  '3,7': { suffix: 'm', upperCase: false, mark: '' },
  '3,6': { suffix: '°', upperCase: false, mark: '°' },
  '4,8': { suffix: '+', upperCase: true, mark: '+' },
};
const UNKNOWN_QUALITY: TriadQuality = { suffix: '', upperCase: true, mark: '' };

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'] as const;

// Apila terceras saltando de grado en grado (i, i+2, i+4); solo tiene sentido en escalas de 7 notas
export function diatonicTriads(root: number, scale: readonly number[]): DiatonicTriad[] {
  const semitonesAbove = (from: number, steps: number): number => {
    const index = from + steps;
    // Al pasar de la octava hay que sumar 12 para que el intervalo salga positivo
    return (scale[index % scale.length] ?? 0) + (index >= scale.length ? 12 : 0);
  };

  return scale.map((degreeSemitones, degree) => {
    const intervals = [
      0,
      semitonesAbove(degree, 2) - degreeSemitones,
      semitonesAbove(degree, 4) - degreeSemitones,
    ];
    const quality = TRIAD_QUALITIES[intervals.slice(1).join(',')] ?? UNKNOWN_QUALITY;
    const roman = ROMAN[degree] ?? '';
    return {
      degree,
      root: (root + degreeSemitones) % 12,
      intervals,
      numeral: (quality.upperCase ? roman : roman.toLowerCase()) + quality.mark,
      suffix: quality.suffix,
    };
  });
}
