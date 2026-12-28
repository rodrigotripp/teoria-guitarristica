import { state } from './state';
import { noteName } from './theory/notes';

// Un solo sitio decide cómo se escribe una nota: notación (C o Do) y sostenidos o bemoles
export function nameOf(note: number): string {
  return noteName(note, state.notation, state.flats);
}
