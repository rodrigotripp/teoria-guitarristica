import {
  BOARD_END, fretMid, fretX, FRETS, INLAY_COLOR, INLAYS, OPEN_ZONE_COLOR, POSITIONS, RING_COLORS, ROLE_COLORS,
  STRING_COLOR, STRINGS, WOOD_COLOR,
} from '../config';
import type { FretWindow } from '../config';
import { activeFretWindow } from '../selection';
import type { MarkerInfo } from '../selection';
import { svgEl as el } from '../svg';

const FONT_FAMILY = 'system-ui, sans-serif';
const SCALE = 48; // píxeles SVG por unidad de fretX
const PAD_LEFT = 80; // sitio para las cuerdas al aire, que van antes del cejuelo
const OPEN_ZONE_WIDTH = 64;
const OPEN_MARKER_X = PAD_LEFT - 32;
const PAD_TOP = 40;
const STRING_GAP = 40;
const BOARD_MARGIN = 20; // el tablero sobresale de las cuerdas de los extremos
const BOARD_TOP = PAD_TOP - BOARD_MARGIN;
const BOARD_HEIGHT = (STRINGS - 1) * STRING_GAP + 2 * BOARD_MARGIN;
const BOARD_RIGHT = PAD_LEFT + BOARD_END * SCALE;
const FRET_NUMBERS_ROOM = 40; // espacio bajo el tablero para los números de traste
const MARKER_RADIUS = 15;

// Cuerda 1 arriba y cuerda 6 abajo, como en cualquier diagrama o tablatura
function stringY(stringIndex: number): number {
  return PAD_TOP + (STRINGS - 1 - stringIndex) * STRING_GAP;
}

function fretCenterX(fret: number): number {
  return fret === 0 ? OPEN_MARKER_X : PAD_LEFT + fretMid(fret) * SCALE;
}

function drawBoard(svg: SVGSVGElement): void {
  el('rect', { x: PAD_LEFT, y: BOARD_TOP, width: BOARD_RIGHT - PAD_LEFT, height: BOARD_HEIGHT, fill: WOOD_COLOR }, svg);
  el(
    'rect',
    {
      x: PAD_LEFT - OPEN_ZONE_WIDTH, y: BOARD_TOP, width: OPEN_ZONE_WIDTH - 2, height: BOARD_HEIGHT,
      fill: OPEN_ZONE_COLOR, 'fill-opacity': 0.25,
    },
    svg,
  );

  for (let n = 0; n <= FRETS; n++) {
    const x = PAD_LEFT + fretX(n) * SCALE;
    const isNut = n === 0;
    el(
      'line',
      {
        x1: x, y1: BOARD_TOP, x2: x, y2: BOARD_TOP + BOARD_HEIGHT,
        stroke: isNut ? INLAY_COLOR : '#9a9aa6', 'stroke-width': isNut ? 6 : 2,
      },
      svg,
    );
  }
}

function drawInlays(svg: SVGSVGElement): void {
  const midY = (stringY(0) + stringY(STRINGS - 1)) / 2;
  for (const { fret, double } of INLAYS) {
    for (const y of double ? [midY - STRING_GAP, midY + STRING_GAP] : [midY]) {
      el('circle', { cx: fretCenterX(fret), cy: y, r: 7, fill: INLAY_COLOR, 'fill-opacity': 0.5 }, svg);
    }
    const number = el(
      'text',
      {
        x: fretCenterX(fret), y: BOARD_TOP + BOARD_HEIGHT + 24, fill: '#9a9aa6',
        'font-size': 14, 'text-anchor': 'middle', 'font-family': FONT_FAMILY,
      },
      svg,
    );
    number.textContent = String(fret);
  }
}

function drawStrings(svg: SVGSVGElement): void {
  for (let s = 0; s < STRINGS; s++) {
    el(
      'line',
      {
        x1: PAD_LEFT - OPEN_ZONE_WIDTH, y1: stringY(s), x2: BOARD_RIGHT, y2: stringY(s),
        stroke: STRING_COLOR, 'stroke-width': 3.2 - s * 0.4, // las graves son más gruesas
      },
      svg,
    );
  }
}

// Zona de trastes elegida; se pinta bajo los marcadores para no tapar las notas
function createWindowBand(svg: SVGSVGElement): (zone: FretWindow | null) => void {
  const band = el(
    'rect',
    { y: BOARD_TOP, height: BOARD_HEIGHT, fill: '#ffffff', 'fill-opacity': 0.12 },
    svg,
  );
  return (zone) => {
    band.style.display = zone ? '' : 'none';
    if (!zone) return;
    // El traste N cubre desde el alambre N-1 hasta el N; en la zona 0 no hay alambre previo
    const start = PAD_LEFT + fretX(Math.max(zone.from - 1, 0)) * SCALE;
    const end = PAD_LEFT + fretX(zone.to) * SCALE;
    band.setAttribute('x', String(start));
    band.setAttribute('width', String(end - start));
  };
}

function createMarkers(svg: SVGSVGElement, onPick: (positionIndex: number) => void) {
  return POSITIONS.map(({ string, fret }, index) => {
    const group = el('g', { class: 'marker', role: 'button', tabindex: -1 }, svg);
    group.addEventListener('click', () => onPick(index));
    const circle = el(
      'circle',
      { cx: fretCenterX(fret), cy: stringY(string), r: MARKER_RADIUS, stroke: 'none', 'stroke-width': 3 },
      group,
    );
    const text = el(
      'text',
      {
        x: fretCenterX(fret), y: stringY(string), 'text-anchor': 'middle', 'dominant-baseline': 'central',
        fill: '#111', 'font-weight': 'bold', 'font-family': FONT_FAMILY, 'pointer-events': 'none',
      },
      group,
    );
    return { group, circle, text };
  });
}

const at = (string: number, fret: number): number => string * (FRETS + 1) + fret;

// Se dibuja el mástil una vez; la función devuelta solo cambia colores y textos de los marcadores
export function createBoard2d(
  svg: SVGSVGElement,
  onPick: (positionIndex: number) => void,
): (infos: MarkerInfo[]) => void {
  svg.setAttribute('viewBox', `0 0 ${BOARD_RIGHT + 20} ${BOARD_TOP + BOARD_HEIGHT + FRET_NUMBERS_ROOM}`);
  drawBoard(svg);
  drawInlays(svg);
  drawStrings(svg);
  const updateBand = createWindowBand(svg);
  const markers = createMarkers(svg, onPick);
  let latest: MarkerInfo[] = [];
  // Solo una nota está en el orden de tabulación y las flechas mueven entre las visibles: con decenas de notas,
  // pasar por todas con Tab haría el mástil inutilizable con teclado
  let current = -1;
  const visible = (index: number): boolean => latest[index]?.visible === true;

  function focusMarker(index: number): void {
    current = index;
    markers.forEach((marker, i) => marker.group.setAttribute('tabindex', i === index ? '0' : '-1'));
    markers[index]?.group.focus();
  }

  // La nota visible más cercana en la dirección pedida: a lo largo de la cuerda, o en la cuerda de al lado
  function neighbour(index: number, key: string): number {
    const position = POSITIONS[index];
    if (!position) return index;
    const { string, fret } = position;
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const step = key === 'ArrowRight' ? 1 : -1;
      for (let f = fret + step; f >= 0 && f <= FRETS; f += step) if (visible(at(string, f))) return at(string, f);
      return index;
    }
    const step = key === 'ArrowUp' ? 1 : -1;
    for (let s = string + step; s >= 0 && s < STRINGS; s += step) {
      const candidates = Array.from({ length: FRETS + 1 }, (_, f) => f).filter((f) => visible(at(s, f)));
      const closest = candidates.sort((a, b) => Math.abs(a - fret) - Math.abs(b - fret))[0];
      if (closest !== undefined) return at(s, closest);
    }
    return index;
  }

  svg.addEventListener('keydown', (event) => {
    const index = markers.findIndex((marker) => marker.group === event.target);
    if (index < 0) return;
    if (event.key === 'Enter' || event.key === ' ') {
      onPick(index);
    } else if (event.key.startsWith('Arrow')) {
      focusMarker(neighbour(index, event.key));
    } else {
      return;
    }
    event.preventDefault();
  });
  svg.addEventListener('focusin', (event) => {
    const index = markers.findIndex((marker) => marker.group === event.target);
    if (index >= 0) current = index;
  });

  return (infos) => {
    latest = infos;
    updateBand(activeFretWindow());
    if (!visible(current)) current = infos.findIndex((info) => info.visible);
    markers.forEach((marker, i) => {
      const info = infos[i];
      const position = POSITIONS[i];
      if (!info || !position) return;
      marker.group.style.display = info.visible ? '' : 'none';
      marker.group.setAttribute('tabindex', i === current ? '0' : '-1');
      marker.circle.setAttribute('fill', ROLE_COLORS[info.role]);
      marker.circle.setAttribute('stroke', info.ring ? RING_COLORS[info.ring] : 'none');
      // Los nombres largos (Sol#, b3) no caben en el círculo con la tipografía normal
      marker.text.setAttribute('font-size', info.text.length > 2 ? '11' : '14');
      marker.text.textContent = info.text;
      if (info.visible) {
        const alias = info.text === info.name ? '' : ` (${info.text})`;
        const chosen = info.ring === 'focus' ? ', selected' : '';
        marker.group.setAttribute('aria-label', `${info.name}${alias}, string ${STRINGS - position.string}, fret ${position.fret}${chosen}`);
      }
    });
  };
}
