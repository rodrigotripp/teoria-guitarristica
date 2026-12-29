import { describe, expect, it } from 'vitest';
import { CHORDS, TRIADS } from './chords';
import { noteAt, pitchClasses, STANDARD_TUNING } from './notes';
import { chordVoicings, nearestVoicing } from './voicings';

describe('chordVoicings', () => {
  it('cada forma lleva una nota del acorde por cuerda, contigua y al alcance de una mano', () => {
    const intervals = TRIADS.Major ?? [];
    const voicings = chordVoicings(0, intervals, 0, 15, 4);
    expect(voicings.length).toBeGreaterThan(0);
    for (const { positions } of voicings) {
      expect(positions).toHaveLength(3);
      expect(new Set(positions.map((p) => noteAt(p.string, p.fret))).size).toBe(3);
      positions.forEach((p, i) => expect(p.string).toBe((positions[0]?.string ?? 0) + i));
      const frets = positions.map((p) => p.fret);
      expect(Math.max(...frets) - Math.min(...frets)).toBeLessThanOrEqual(4);
      const tones = pitchClasses(0, intervals);
      for (const p of positions) expect(tones.has(noteAt(p.string, p.fret))).toBe(true);
    }
  });

  it('la inversión es el intervalo que queda en el bajo', () => {
    const intervals = TRIADS.Major ?? [];
    for (const { inversion, positions } of chordVoicings(7, intervals, 1, 15)) {
      const bass = positions[0];
      expect(bass && noteAt(bass.string, bass.fret)).toBe((7 + (intervals[inversion] ?? 0)) % 12);
    }
  });

  it('no hay formas si el acorde tiene más notas que cuerdas ni si el grupo no cabe', () => {
    expect(chordVoicings(0, [0, 2, 4, 5, 7, 9, 11], 0, 15)).toEqual([]);
    expect(chordVoicings(0, CHORDS['Dominant 7'] ?? [], 3, 15)).toEqual([]);
  });

  it('respeta la afinación', () => {
    const dropD = [2, 9, 2, 7, 11, 4];
    const [voicing] = chordVoicings(2, CHORDS['Power chord'] ?? [], 4, 12, 4, dropD);
    expect(voicing?.positions.map((p) => p.fret)).toEqual([0, 0]); // Re y La al aire
    expect(STANDARD_TUNING).not.toEqual(dropD);
  });

  it('nearestVoicing elige la forma cuya mano está más cerca del objetivo', () => {
    const voicings = chordVoicings(0, TRIADS.Major ?? [], 0, 15);
    const near = nearestVoicing(voicings, 12);
    const center = (v: { positions: { fret: number }[] }): number => v.positions.reduce((s, p) => s + p.fret, 0) / v.positions.length;
    const best = Math.min(...voicings.map((v) => Math.abs(center(v) - 12)));
    expect(near && Math.abs(center(near) - 12)).toBe(best);
  });
});
