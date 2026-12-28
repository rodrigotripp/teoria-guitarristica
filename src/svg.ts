const SVG_NS = 'http://www.w3.org/2000/svg';

export function svgRoot(): SVGSVGElement {
  return document.createElementNS(SVG_NS, 'svg');
}

export function svgEl<T extends keyof SVGElementTagNameMap>(
  tag: T,
  attrs: Record<string, string | number>,
  parent: SVGElement,
): SVGElementTagNameMap[T] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  parent.appendChild(node);
  return node;
}
