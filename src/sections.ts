import { state } from './state';

export type Section = 'explore' | 'build' | 'harmony' | 'train';

// La sección no se guarda: sale de lo que ya dice el estado (qué panel está abierto y qué vista se ve), así nunca
// puede contradecirlo ni hace falta persistirla.
export function currentSection(): Section {
  if (state.panel) return state.panel;
  return state.view === 'build' ? 'build' : 'explore';
}
