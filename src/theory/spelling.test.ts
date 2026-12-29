import { describe, expect, it } from 'vitest';
import { spellNote } from './spelling';

describe('spellNote', () => {
  it('escribe cada grado con su letra: Mib en do dórico, Fa# en do lidio', () => {
    expect(spellNote('C', 3, 'b3', 'letter')).toBe('Eb');
    expect(spellNote('C', 6, '#4', 'letter')).toBe('F#');
  });

  it('usa dobles alteraciones cuando el grado lo exige', () => {
    expect(spellNote('C', 9, 'bb7', 'letter')).toBe('Bbb');
    expect(spellNote('D#', 7, '3', 'letter')).toBe('F##');
  });

  it('respeta la notación de solfeo', () => {
    expect(spellNote('Do', 3, 'b3', 'solfege')).toBe('Mib');
  });

  it('devuelve null si no hay con qué decidir', () => {
    expect(spellNote('X', 3, 'b3', 'letter')).toBeNull();
    expect(spellNote('C', 3, 'sin número', 'letter')).toBeNull();
  });
});
