import { nameOf } from './naming';
import { state } from './state';
import { svgEl, svgRoot } from './svg';
import { FIFTHS_ORDER, keySignature, majorTonicOf, prefersFlats, relativeMinor } from './theory/harmony';
import type { Key } from './theory/harmony';
import { noteName } from './theory/notes';

const CENTER = 150;
const OUTER_RING = [100, 146] as const; // tonalidades mayores
const INNER_RING = [62, 98] as const; // sus relativas menores

// Ángulos medidos en el sentido de las agujas del reloj desde arriba, como en el círculo
function polar(radius: number, degrees: number): [number, number] {
  const radians = ((degrees - 90) * Math.PI) / 180;
  return [CENTER + radius * Math.cos(radians), CENTER + radius * Math.sin(radians)];
}

// Cada ranura mide 30° y la primera (Do) queda centrada arriba
function sectorPath([inner, outer]: readonly [number, number], slot: number): string {
  const [x0, y0] = polar(outer, slot * 30 - 15);
  const [x1, y1] = polar(outer, slot * 30 + 15);
  const [x2, y2] = polar(inner, slot * 30 + 15);
  const [x3, y3] = polar(inner, slot * 30 - 15);
  return `M${x0} ${y0} A${outer} ${outer} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${inner} ${inner} 0 0 0 ${x3} ${y3} Z`;
}

function keyLabel(key: Key, slot: number): string {
  const suffix = key.quality === 'minor' ? 'm' : '';
  const spell = (flats: boolean): string => `${noteName(key.tonic, state.notation, flats)}${suffix}`;
  // La ranura de abajo es F#/Gb: no hay una única grafía correcta
  return slot === 6 ? `${spell(false)}/${spell(true)}` : spell(prefersFlats(key));
}

interface Segment {
  group: SVGGElement;
  text: SVGTextElement;
  key: Key;
  slot: number;
}

export function signatureText(key: Key): string {
  const { count, accidental } = keySignature(key);
  return count === 0 ? 'no sharps or flats' : `${count} ${accidental}${count > 1 ? 's' : ''}`;
}

// La rueda del círculo de quintas: no conoce el panel, solo avisa de la tonalidad elegida y se redibuja con la actual
export function createWheel(onSelect: (key: Key) => void): { element: SVGSVGElement; render: (key: Key) => void } {
  const wheel = svgRoot();
  wheel.setAttribute('viewBox', '0 0 300 300');
  wheel.classList.add('wheel');

  const segments: Segment[] = (['major', 'minor'] as const).flatMap((quality) =>
    FIFTHS_ORDER.map((majorTonic, slot) => {
      const key: Key = { tonic: quality === 'major' ? majorTonic : relativeMinor(majorTonic), quality };
      const ring = quality === 'major' ? OUTER_RING : INNER_RING;
      const group = svgEl('g', { class: 'seg', role: 'button', tabindex: 0 }, wheel);
      svgEl('path', { d: sectorPath(ring, slot) }, group);
      const [x, y] = polar((ring[0] + ring[1]) / 2, slot * 30);
      const text = svgEl('text', { x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, group);
      group.addEventListener('click', () => onSelect(key));
      group.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onSelect(key);
      });
      return { group, text, key, slot };
    }),
  );
  const centerName = svgEl('text', { x: CENTER, y: CENTER - 8, class: 'wheel-key', 'text-anchor': 'middle' }, wheel);
  const centerSignature = svgEl('text', { x: CENTER, y: CENTER + 14, class: 'wheel-sig', 'text-anchor': 'middle' }, wheel);


  function render(key: Key): void {
    const keySlot = FIFTHS_ORDER.indexOf(majorTonicOf(key) as (typeof FIFTHS_ORDER)[number]);
    for (const { group, text, key: segmentKey, slot } of segments) {
      const label = keyLabel(segmentKey, slot);
      text.textContent = label;
      text.setAttribute('font-size', String(label.length > 5 ? 8 : label.length > 3 ? 10 : 12));
      // La tonalidad y los dos vecinos de cada anillo contienen los acordes de la tonalidad
      const distance = (slot - keySlot + 12) % 12;
      group.classList.toggle('family', distance === 0 || distance === 1 || distance === 11);
      const selected = segmentKey.quality === key.quality && segmentKey.tonic === key.tonic;
      group.classList.toggle('tonic', selected);
      group.setAttribute('aria-label', `${label} ${segmentKey.quality} key`);
      group.setAttribute('aria-pressed', String(selected));
    }
    centerName.textContent = `${nameOf(key.tonic)}${key.quality === 'minor' ? 'm' : ''}`;
    centerSignature.textContent = signatureText(key);
  }


  return { element: wheel, render };
}
