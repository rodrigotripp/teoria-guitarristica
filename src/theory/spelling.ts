import type { Notation } from './notes';
import { mod12 } from './notes';

const LETTERS: Record<Notation, readonly string[]> = {
  letter: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
  solfege: ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'],
};

// Semitonos de cada letra natural sobre Do
const NATURAL_SEMITONES = [0, 2, 4, 5, 7, 9, 11] as const;

// Índice de la letra con la que empieza un nombre de nota (Db, F#, Sol#...), o -1 si no se reconoce
function letterIndex(name: string, notation: Notation): number {
  return LETTERS[notation].findIndex((letter) => name.startsWith(letter));
}

// El número de grado que lleva una etiqueta de intervalo: b3 → 3, #4 → 4, 9 → 9, R → 1. Sin número no hay grado.
function degreeNumber(label: string): number | null {
  if (label === 'R') return 1;
  const digits = /(\d+)$/.exec(label)?.[1];
  return digits ? Number(digits) : null;
}

// Cada grado de una escala usa una letra distinta, así que la letra sale del grado y el signo de lo que falte:
// la 3ª menor de Do es Mi bemol (la letra de una 3ª es E), no Re sostenido. Devuelve null si no hay con qué decidir.
export function spellNote(rootName: string, target: number, label: string, notation: Notation): string | null {
  const root = letterIndex(rootName, notation);
  const degree = degreeNumber(label);
  if (root < 0 || degree === null) return null;

  const letter = (root + degree - 1) % 7;
  // La diferencia se lleva al rango -6..5 para que Do# sea +1 y no -11
  const offset = mod12(target - (NATURAL_SEMITONES[letter] ?? 0));
  const accidental = offset > 6 ? offset - 12 : offset;
  const sign = accidental > 0 ? '#'.repeat(accidental) : 'b'.repeat(-accidental);
  return `${LETTERS[notation][letter] ?? ''}${sign}`;
}
