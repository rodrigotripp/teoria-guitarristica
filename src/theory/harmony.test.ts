import { describe, expect, it } from 'vitest';
import { CHORDS, diatonicChords } from './chords';
import { compareScales } from './compare';
import { keyScale, keySignature, prefersFlats, PROGRESSIONS, resolveProgression } from './harmony';
import { chordIntervalName } from './intervals';
import { MODES, SCALES } from './scales';

describe('tonalidades', () => {
  it('las armaduras y la preferencia de bemoles salen del círculo de quintas', () => {
    expect(keySignature({ tonic: 0, quality: 'major' }).count).toBe(0);
    expect(keySignature({ tonic: 7, quality: 'major' })).toEqual({ count: 1, accidental: 'sharp' });
    expect(keySignature({ tonic: 5, quality: 'major' })).toEqual({ count: 1, accidental: 'flat' });
    expect(prefersFlats({ tonic: 5, quality: 'major' })).toBe(true);
    expect(prefersFlats({ tonic: 2, quality: 'major' })).toBe(false);
  });

  it('la menor natural usa las mismas notas que su relativa mayor', () => {
    const major = keyScale({ tonic: 0, quality: 'major' }).map((n) => n % 12);
    const minor = keyScale({ tonic: 9, quality: 'minor' }).map((n) => (n + 9) % 12);
    expect([...minor].sort((a, b) => a - b)).toEqual([...major].sort((a, b) => a - b));
  });
});

describe('acordes diatónicos', () => {
  it('Do mayor: I mayor, ii menor, vii disminuido', () => {
    const chords = diatonicChords(0, SCALES.Major ?? []);
    expect(chords.map((c) => c.root)).toEqual([0, 2, 4, 5, 7, 9, 11]);
    expect(chords[0]?.intervals).toEqual(CHORDS.Major);
    expect(chords[1]?.intervals).toEqual(CHORDS.Minor);
    expect(chords[6]?.intervals).toEqual(CHORDS.Diminished);
  });

  it('con cuatro notas el V es de séptima dominante', () => {
    expect(diatonicChords(0, SCALES.Major ?? [], 4)[4]?.intervals).toEqual(CHORDS['Dominant 7']);
  });

  it('toda progresión se resuelve a acordes en cualquier tonalidad', () => {
    for (const progression of PROGRESSIONS) {
      for (let tonic = 0; tonic < 12; tonic++) {
        const chords = resolveProgression({ tonic, quality: progression.quality }, progression, false);
        expect(chords).toHaveLength(progression.steps.length);
      }
    }
  });
});

describe('intervalos y comparación', () => {
  it('las extensiones se nombran según el acorde que las contiene', () => {
    expect(chordIntervalName(2, CHORDS['Dominant 9'] ?? [])).toBe('9');
    expect(chordIntervalName(9, CHORDS['Diminished 7'] ?? [])).toBe('bb7');
    expect(chordIntervalName(8, CHORDS.Augmented ?? [])).toBe('#5');
    expect(chordIntervalName(9, CHORDS['Major 6'] ?? [])).toBe('6');
  });

  it('comparar dórico con jónico solo cambia la 3ª y la 7ª', () => {
    const { onlyA, onlyB, changes } = compareScales(MODES.Dorian ?? [], MODES.Ionian ?? []);
    expect(onlyA).toEqual([3, 10]);
    expect(onlyB).toEqual([4, 11]);
    expect(changes.map((c) => c.degree)).toEqual([2, 6]);
  });

  it('entre escalas de distinto tamaño no hay cambios grado a grado', () => {
    expect(compareScales(SCALES['Major pentatonic'] ?? [], SCALES.Major ?? []).changes).toEqual([]);
  });
});
