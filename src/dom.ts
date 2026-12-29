export function h<T extends keyof HTMLElementTagNameMap>(
  tag: T,
  className = '',
  ...children: (Node | string)[]
): HTMLElementTagNameMap[T] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

export function buttonOf(className: string, ...children: (Node | string)[]): HTMLButtonElement {
  const node = h('button', className, ...children);
  node.type = 'button';
  return node;
}

export function button(className: string, label: string, onClick: () => void): HTMLButtonElement {
  const node = buttonOf(className, label);
  node.addEventListener('click', onClick);
  return node;
}
