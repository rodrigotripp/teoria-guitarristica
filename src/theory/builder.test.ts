import { describe, expect, it } from 'vitest';
import {
  BUILD_PARTS, buildFromIntervals, buildIntervals, catalogName, chordCharacter, chordSymbol, defaultBuild,
  dropRedundantParts, redundantOptions,
} from './builder';
import type { BuildState } from './builder';
import { CHORDS } from './chords';

const sorted = (values: readonly number[]): string => [...values].sort((a, b) => a - b).join();

describe('constructor de acordes', () => {
  it('cada acorde del catálogo se reconstruye con sus mismas notas', () => {
    for (const [name, intervals] of Object.entries(CHORDS)) {
      const build = buildFromIntervals(intervals);
      expect(sorted(buildIntervals(build)), name).toBe(sorted(intervals));
      expect(catalogName(build), name).not.toBeNull();
    }
  });

  it('nombra el acorde por lo que se eligió, no por los intervalos sueltos', () => {
    const build = (changes: Partial<BuildState>): BuildState => ({ ...defaultBuild(), ...changes });
    expect(chordSymbol(defaultBuild())).toBe('');
    expect(chordSymbol(build({ third: 1, fifth: 1, seventh: 1 }))).toBe('m7b5');
    expect(chordSymbol(build({ third: 1, fifth: 1, seventh: 3 }))).toBe('dim7');
    expect(chordSymbol(build({ third: 4, fifth: 0, seventh: 0 }))).toBe('5');
  });

  it('una opción que repite una nota ya puesta se marca como redundante y nombra a la parte que la cubre', () => {
    const minorThird = { ...defaultBuild(), third: 1 };
    expect(redundantOptions(minorThird, 'ninth').get(3)).toBe('3rd'); // #9 = 3ª menor
    expect(redundantOptions(defaultBuild(), 'ninth').size).toBe(0);
  });

  it('quitar las partes redundantes no cambia el acorde, su símbolo ni su descripción', () => {
    const counts = BUILD_PARTS.map((spec) => spec.options.length);
    const choice = counts.map(() => 0);
    const visit = (depth: number): void => {
      if (depth === counts.length) {
        const build = Object.fromEntries(BUILD_PARTS.map((spec, i) => [spec.part, choice[i]])) as BuildState;
        const before = [buildIntervals(build).join(), chordSymbol(build), chordCharacter(build)];
        dropRedundantParts(build);
        expect([buildIntervals(build).join(), chordSymbol(build), chordCharacter(build)]).toEqual(before);
        for (const spec of BUILD_PARTS) expect(redundantOptions(build, spec.part).has(build[spec.part])).toBe(false);
        return;
      }
      for (let i = 0; i < (counts[depth] ?? 0); i++) {
        choice[depth] = i;
        visit(depth + 1);
      }
    };
    visit(0);
  });
});
