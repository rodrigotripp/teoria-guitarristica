import { RING_COLORS, ROLE_COLORS, ROLE_LABELS } from './config';
import type { Description, InfoBlock } from './description';

function line(label: string, value: string): HTMLElement {
  const row = document.createElement('div');
  const name = document.createElement('span');
  name.className = 'info-label';
  name.textContent = label;
  row.append(name, value);
  return row;
}

function legendItem(label: string, swatchClass: string, color?: string, ring?: string): HTMLElement {
  const item = document.createElement('li');
  const swatch = document.createElement('span');
  swatch.className = swatchClass;
  if (color) swatch.style.background = color;
  if (ring) swatch.style.borderColor = ring;
  item.append(swatch, label);
  return item;
}

function blockElement({ title, lines }: InfoBlock): HTMLElement {
  const block = document.createElement('div');
  block.className = 'focus';
  const name = document.createElement('div');
  name.className = 'info-title';
  name.textContent = title;
  const rows = lines.map((text) => {
    const row = document.createElement('div');
    row.textContent = text;
    return row;
  });
  block.append(name, ...rows);
  return block;
}

// Se reconstruye entero en cada cambio: son pocas líneas y así nunca queda texto de una selección anterior
export function createInfo(container: HTMLElement): (description: Description) => void {
  return ({ title, formula, notes, legend, anchors, blocks }) => {
    const heading = document.createElement('div');
    heading.className = 'info-title';
    heading.textContent = title;

    const items = document.createElement('ul');
    items.className = 'legend';
    items.append(
      ...legend.map(({ role, label }) => legendItem(label ?? ROLE_LABELS[role], 'swatch', ROLE_COLORS[role])),
    );
    if (anchors) items.append(legendItem('Finger stays', 'swatch ring', undefined, RING_COLORS.held));

    container.replaceChildren(heading, line('Formula', formula), line('Notes', notes), items, ...blocks.map(blockElement));
  };
}
