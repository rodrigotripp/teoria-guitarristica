import { ROLE_COLORS, ROLE_LABELS } from './config';
import type { Description } from './description';

function line(label: string, value: string): HTMLElement {
  const row = document.createElement('div');
  const name = document.createElement('span');
  name.className = 'info-label';
  name.textContent = label;
  row.append(name, value);
  return row;
}

function legendItem(role: Description['legend'][number]): HTMLElement {
  const item = document.createElement('li');
  const swatch = document.createElement('span');
  swatch.className = 'swatch';
  swatch.style.background = ROLE_COLORS[role];
  item.append(swatch, ROLE_LABELS[role]);
  return item;
}

// Se reconstruye entero en cada cambio: son pocas líneas y así nunca queda texto de una selección anterior
export function createInfo(container: HTMLElement): (description: Description) => void {
  return ({ title, formula, notes, legend }) => {
    const heading = document.createElement('div');
    heading.className = 'info-title';
    heading.textContent = title;

    const items = document.createElement('ul');
    items.className = 'legend';
    items.append(...legend.map(legendItem));

    container.replaceChildren(heading, line('Formula', formula), line('Notes', notes), items);
  };
}
