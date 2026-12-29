import { describe, expect, it } from 'vitest';
import { CHORDS } from './chords';
import { TRAINING_INTERVALS } from './intervals';
import { midiAt } from './pitch';
import {
  chooseOptions, chooseVoicing, intervalPitches, intervalPlacements, makeIntervalQuestion, makeQuestion,
} from './training';
import { TUNINGS } from './tunings';

// Generador determinista: los fallos se pueden reproducir
function seeded(seed: number): () => number {
  let value = seed;
  return () => (value = (value * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

const standard = TUNINGS[0]?.strings ?? [];
const chords = Object.fromEntries(Object.entries(CHORDS).filter(([name]) => name !== 'Power chord'));
const intervals = Object.fromEntries(TRAINING_INTERVALS.map((i) => [i.name, i.semitones]));

describe('chooseOptions', () => {
  it('incluye la respuesta, sin repetidos y con el tamaño pedido', () => {
    const rng = seeded(1);
    const names = ['a', 'b', 'c', 'd', 'e'];
    for (let i = 0; i < 200; i++) {
      const options = chooseOptions(names, 'c', 3, rng);
      expect(options).toHaveLength(3);
      expect(options).toContain('c');
      expect(new Set(options).size).toBe(3);
    }
  });

  it('con todas las opciones mantiene el orden del catálogo', () => {
    expect(chooseOptions(['a', 'b', 'c'], 'b', 99, seeded(2))).toEqual(['a', 'b', 'c']);
  });
});

describe('acordes', () => {
  it('todo acorde tiene forma fundamental en toda raíz y afinación', () => {
    for (const tuning of TUNINGS) {
      for (const [name, shape] of Object.entries(chords)) {
        for (let root = 0; root < 12; root++) {
          const voicing = chooseVoicing(root, shape, tuning.strings, seeded(root));
          expect(voicing, `${tuning.name} ${name} ${root}`).not.toBeNull();
          expect(voicing?.inversion).toBe(0);
        }
      }
    }
  });

  it('la pregunta incluye su respuesta y nunca repite la anterior', () => {
    const rng = seeded(3);
    let previous: string | undefined;
    for (let i = 0; i < 500; i++) {
      const question = makeQuestion({ chords, optionCount: 4, tuning: standard, rng, previous });
      expect(question).not.toBeNull();
      expect(question?.options).toContain(question?.answer);
      expect(question?.answer).not.toBe(previous);
      previous = question?.answer;
    }
  });

  it('con un solo acorde en el grupo sí puede repetir', () => {
    const question = makeQuestion({ chords: { Major: [0, 4, 7] }, optionCount: 4, tuning: standard, rng: seeded(4), previous: 'Major' });
    expect(question?.answer).toBe('Major');
  });
});

describe('intervalos', () => {
  it('cada intervalo se puede tocar en todas las afinaciones, a la distancia exacta y dentro del mástil', () => {
    for (const tuning of TUNINGS) {
      for (const { name, semitones } of TRAINING_INTERVALS) {
        const placements = intervalPlacements(semitones, tuning.strings);
        expect(placements.length, `${tuning.name} ${name}`).toBeGreaterThan(0);
        for (const { low, high } of placements) {
          expect(high.midi - low.midi).toBe(semitones);
          expect(midiAt(low.string, low.fret, tuning.strings)).toBe(low.midi);
          expect(midiAt(high.string, high.fret, tuning.strings)).toBe(high.midi);
          expect(Math.min(low.fret, high.fret)).toBeGreaterThanOrEqual(0);
          expect(Math.max(low.fret, high.fret)).toBeLessThanOrEqual(12);
        }
      }
    }
  });

  it('la pregunta es coherente y la dirección mezclada cubre las tres', () => {
    const rng = seeded(5);
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const q = makeIntervalQuestion({ intervals, optionCount: 4, tuning: standard, rng, direction: 'mixed' });
      expect(q?.options).toContain(q?.answer);
      expect(q && q.high.midi - q.low.midi).toBe(q?.semitones);
      seen.add(q?.direction ?? '');
    }
    expect([...seen].sort()).toEqual(['down', 'together', 'up']);
  });

  it('intervalPitches ordena las notas según la dirección', () => {
    expect(intervalPitches(40, 47, 'up')).toEqual([40, 47]);
    expect(intervalPitches(40, 47, 'down')).toEqual([47, 40]);
  });
});
