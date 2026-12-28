import { describeChord, diatonicChords, CHORDS } from './chords';
import type { ChordShape, DiatonicChord } from './chords';
import { mod12 } from './notes';
import { MODES } from './scales';

export type KeyQuality = 'major' | 'minor';

export interface Key {
  tonic: number;
  quality: KeyQuality;
}

// Tónicas mayores en el sentido de las agujas del reloj: cada una está una quinta por encima de la anterior
export const FIFTHS_ORDER = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5] as const;

// Las tonalidades mayores que se escriben con bemoles (F, Bb, Eb, Ab, Db); F#/Gb queda del lado de los sostenidos
const FLAT_MAJOR_TONICS = new Set([5, 10, 3, 8, 1]);

export const relativeMinor = (majorTonic: number): number => mod12(majorTonic + 9);
export const relativeMajor = (minorTonic: number): number => mod12(minorTonic + 3);

// Una tonalidad menor comparte armadura con su relativa mayor, así que todo se mide desde ella
export function majorTonicOf(key: Key): number {
  return key.quality === 'major' ? key.tonic : relativeMajor(key.tonic);
}

export function prefersFlats(key: Key): boolean {
  return FLAT_MAJOR_TONICS.has(majorTonicOf(key));
}

// Cada paso a la derecha del círculo añade un sostenido; cada paso a la izquierda, un bemol
export function keySignature(key: Key): { count: number; accidental: 'sharp' | 'flat' } {
  const slot = FIFTHS_ORDER.indexOf(majorTonicOf(key) as (typeof FIFTHS_ORDER)[number]);
  return slot <= 6 ? { count: slot, accidental: 'sharp' } : { count: 12 - slot, accidental: 'flat' };
}

// La menor natural usa las mismas notas que su relativa mayor; por eso el círculo sirve para las dos
export function keyScale(key: Key): readonly number[] {
  return (key.quality === 'major' ? MODES.Ionian : MODES.Aeolian) ?? [];
}

export type HarmonicFunction = 'Tonic' | 'Subdominant' | 'Dominant';

// El mismo patrón vale en mayor y en menor natural: iii/III y vi/VI hacen de tónica, y vii/VII de dominante
export const HARMONIC_FUNCTIONS: readonly HarmonicFunction[] = [
  'Tonic', 'Subdominant', 'Tonic', 'Subdominant', 'Dominant', 'Tonic', 'Dominant',
];

export interface ProgressionStep {
  degree: number; // 0-6
  shape?: string; // fuerza la calidad del acorde (por ejemplo, el V7 de la tonalidad menor)
}

export interface Progression {
  name: string;
  quality: KeyQuality;
  steps: ProgressionStep[];
  size?: 3 | 4; // acordes de 7ª o tríadas fijos; sin él se respeta la opción del usuario
  about: string;
}

const dominant = (degree: number): ProgressionStep => ({ degree, shape: 'Dominant 7' });

export const PROGRESSIONS: Progression[] = [
  {
    name: 'I – V – vi – IV',
    quality: 'major',
    steps: [{ degree: 0 }, { degree: 4 }, { degree: 5 }, { degree: 3 }],
    about: 'The pop loop: home, tension, a detour through the relative minor, then back toward home.',
  },
  {
    name: 'I – vi – IV – V',
    quality: 'major',
    steps: [{ degree: 0 }, { degree: 5 }, { degree: 3 }, { degree: 4 }],
    about: 'The 50s progression. It ends on the dominant, so the loop pulls itself back to the start.',
  },
  {
    name: 'I – IV – V',
    quality: 'major',
    steps: [{ degree: 0 }, { degree: 3 }, { degree: 4 }],
    about: 'The three primary chords, one for each harmonic function. The base of folk, country and rock.',
  },
  {
    name: 'ii – V – I',
    quality: 'major',
    size: 4,
    steps: [{ degree: 1 }, { degree: 4 }, { degree: 0 }],
    about: 'The core jazz cadence. The V7\'s 7th falls a half step onto the I\'s 3rd, and its 3rd rises a half step to the I\'s root, or stays put as the maj7.',
  },
  {
    name: '12-bar blues',
    quality: 'major',
    size: 4,
    steps: [0, 0, 0, 0, 3, 3, 0, 0, 4, 3, 0, 4].map(dominant),
    about: 'Three dominant 7th chords (I7, IV7, V7) over 12 bars. The final V7 is the turnaround back to the top.',
  },
  {
    name: 'i – VI – III – VII',
    quality: 'minor',
    steps: [{ degree: 0 }, { degree: 5 }, { degree: 2 }, { degree: 6 }],
    about: 'A rock and epic-minor loop made only of notes from the natural minor scale.',
  },
  {
    name: 'i – iv – v',
    quality: 'minor',
    steps: [{ degree: 0 }, { degree: 3 }, { degree: 4 }],
    about: 'The natural-minor version of I–IV–V. The v is minor, so it resolves more softly than a major V.',
  },
  {
    name: 'ii° – V7 – i',
    quality: 'minor',
    size: 4,
    steps: [{ degree: 1 }, dominant(4), { degree: 0 }],
    about: 'The minor ii–V–i. The V7 borrows a raised 7th (the major 3rd of the chord) so it resolves strongly to i.',
  },
];

// Convierte los grados de la progresión en acordes concretos de la tonalidad elegida
export function resolveProgression(key: Key, progression: Progression, sevenths: boolean): DiatonicChord[] {
  const size = progression.size ?? (sevenths ? 4 : 3);
  const diatonic = diatonicChords(key.tonic, keyScale(key), size);

  return progression.steps.flatMap((step) => {
    const base = diatonic[step.degree];
    if (!base) return [];
    if (!step.shape) return [base];
    const intervals = CHORDS[step.shape] ?? base.intervals;
    const chord: ChordShape = { root: base.root, intervals };
    return [{ ...chord, degree: step.degree, ...describeChord(step.degree, intervals) }];
  });
}
