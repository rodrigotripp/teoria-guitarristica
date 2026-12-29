import { state } from './state';
import { degreeName } from './theory/intervals';
import { noteName } from './theory/notes';
import { spellNote } from './theory/spelling';

// Un solo sitio decide cómo se escribe una nota suelta: notación (C o Do) y sostenidos o bemoles
export function nameOf(note: number): string {
  return noteName(note, state.notation, state.flats);
}

// Una nota dentro de una escala o un acorde se escribe por su grado (Mib en do dórico, Fa# en do lidio).
// Sin una etiqueta de grado válida se vuelve a la preferencia de sostenidos o bemoles.
export function spelledName(rootName: string, note: number, label: string): string {
  return spellNote(rootName, note, label, state.notation) ?? nameOf(note);
}

// El nombre de la raíz de un acorde construido sobre un grado de un modo: el II de do mayor es Re, el bII de do frigio es Reb
export function degreeRootName(modeRoot: number, scale: readonly number[], degree: number): string {
  const note = modeRoot + (scale[degree] ?? 0);
  return spelledName(nameOf(modeRoot), note, degreeName(note, modeRoot, scale));
}
