import { describe, expect, it } from 'vitest';
import { reactive } from './reactive';

function watched<T extends object>(initial: T): { state: T; changes: () => number } {
  let count = 0;
  return { state: reactive(initial, () => count++), changes: () => count };
}

describe('reactive', () => {
  it('avisa al cambiar un valor, incluso anidado', () => {
    const { state, changes } = watched({ level: 'a', harmony: { key: { tonic: 0 } }, build: { third: 0 } });
    state.level = 'b';
    state.harmony.key.tonic = 7;
    state.build.third = 2;
    expect(changes()).toBe(3);
    expect(state.harmony.key.tonic).toBe(7);
  });

  it('no avisa si el valor asignado es el mismo', () => {
    const { state, changes } = watched({ n: 1, nested: { x: 'a' } });
    state.n = 1;
    state.nested.x = 'a';
    expect(changes()).toBe(0);
  });

  it('avisa al reemplazar un objeto y también al modificar el nuevo', () => {
    const { state, changes } = watched({ focus: null as { fret: number } | null });
    state.focus = { fret: 3 };
    state.focus.fret = 5;
    expect(changes()).toBe(2);
  });

  it('avisa con las operaciones de lista', () => {
    const { state, changes } = watched({ chords: [1, 2, 3] });
    state.chords.push(4);
    expect(changes()).toBeGreaterThan(0);
    const before = changes();
    state.chords.length = 0;
    expect(changes()).toBeGreaterThan(before);
    expect(state.chords).toEqual([]);
  });

  it('avisa al borrar una propiedad que existía y no si no existía', () => {
    const { state, changes } = watched<{ a?: number; b?: number }>({ a: 1 });
    delete state.b;
    expect(changes()).toBe(0);
    delete state.a;
    expect(changes()).toBe(1);
  });

  it('no deja proxies dentro de proxies al asignar un objeto ya envuelto', () => {
    const { state } = watched({ a: { n: 1 }, b: { n: 2 } });
    state.b = state.a;
    expect(state.b).toBe(state.a);
    expect(JSON.stringify(state)).toBe('{"a":{"n":1},"b":{"n":1}}');
  });
});
