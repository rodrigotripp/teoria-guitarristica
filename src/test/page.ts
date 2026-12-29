import { vi } from 'vitest';
import indexHtml from '../../index.html?raw';

// Lo que la página real le da a los módulos: el marcado de index.html sin sus scripts, y los pocos servicios
// del navegador que happy-dom no trae
export async function mountApp(): Promise<void> {
  const body = /<body>([\s\S]*)<\/body>/.exec(indexHtml)?.[1] ?? '';
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, '');
  document.body.removeAttribute('data-section');
  localStorage.clear();
  history.replaceState(null, '', '#');
  globalThis.ResizeObserver ??= class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
  // happy-dom no define el constructor Option, que la interfaz usa para rellenar los selectores
  globalThis.Option ??= function (text = '', value?: string, defaultSelected?: boolean, selected?: boolean) {
    const option = document.createElement('option');
    option.text = text;
    if (value !== undefined) option.value = value;
    option.defaultSelected = Boolean(defaultSelected);
    option.selected = Boolean(selected);
    return option;
  } as unknown as typeof Option;
  // El estado es un singleton de módulo: cada test parte de módulos nuevos para no heredar el del anterior
  vi.resetModules();
}

// Un evento y no `element.click()`: los elementos SVG no tienen ese método
export const click = (element: Element | null): void => {
  element?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
};

export function choose(select: HTMLSelectElement, value: string): void {
  select.value = value;
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

export const byId = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
