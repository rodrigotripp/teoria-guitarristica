import * as THREE from 'three';
import {
  BOARD_END, fretMid, fretX, FRETS, INLAY_COLOR, INLAYS, OPEN_ZONE_COLOR, STRING_COLOR, STRINGS, WOOD_COLOR,
} from '../config';
import type { FretWindow } from '../config';

const STRING_SPACING = 1.2;
const BOARD_START = -2; // el tablero se extiende antes del cejuelo para alojar las cuerdas al aire
const STRING_RADII = [0.07, 0.06, 0.05, 0.04, 0.03, 0.025]; // índice 0 = cuerda 6, la más gruesa
const BOARD_WIDTH = STRING_SPACING * STRINGS;
const BOARD_LENGTH = BOARD_END - BOARD_START;
const BOARD_CENTER_Z = neckZ((BOARD_START + BOARD_END) / 2);

// El mástil corre hacia Z negativo: el cejuelo queda cerca de la cámara y los trastes altos al fondo
export function neckZ(distanceFromNut: number): number {
  return -distanceFromNut;
}

// Cuerda 6 al este (+X) y cuerda 1 al oeste (-X)
export function stringX(stringIndex: number): number {
  return (2.5 - stringIndex) * STRING_SPACING;
}

// Las cuerdas al aire no tienen traste: se dibujan un poco antes del cejuelo
export function fretZ(fret: number): number {
  return neckZ(fret === 0 ? -1 : fretMid(fret));
}

const wood = new THREE.MeshStandardMaterial({ color: WOOD_COLOR });

function addBoard(scene: THREE.Scene): void {
  const board = new THREE.Mesh(new THREE.BoxGeometry(BOARD_WIDTH, 0.4, BOARD_LENGTH), wood);
  board.position.set(0, -0.2, BOARD_CENTER_Z);
  scene.add(board);

  // Se queda un pelo antes del cejuelo para no solaparse con él
  const zoneLength = -BOARD_START - 0.06;
  const openZone = new THREE.Mesh(
    new THREE.BoxGeometry(BOARD_WIDTH + 0.04, 0.44, zoneLength),
    new THREE.MeshStandardMaterial({ color: OPEN_ZONE_COLOR, transparent: true, opacity: 0.35, depthWrite: false }),
  );
  openZone.position.set(0, -0.2, neckZ((BOARD_START + 0.06) / 2));
  scene.add(openZone);
}

function addFrets(scene: THREE.Scene): void {
  const metal = new THREE.MeshStandardMaterial({ color: '#c0c0c8', metalness: 0.8, roughness: 0.3 });
  const wireGeometry = new THREE.BoxGeometry(BOARD_WIDTH, 0.08, 0.08);
  for (let n = 0; n <= FRETS; n++) {
    // El traste 0 es el cejuelo: de madera y más grueso, no un alambre
    const wire = new THREE.Mesh(wireGeometry, n === 0 ? wood : metal);
    wire.position.set(0, 0.04, neckZ(fretX(n)));
    if (n === 0) wire.scale.set(1, 1.5, 2.5);
    scene.add(wire);
  }
}

function addInlays(scene: THREE.Scene): void {
  const geometry = new THREE.CylinderGeometry(0.2, 0.2, 0.02, 24);
  const material = new THREE.MeshStandardMaterial({ color: INLAY_COLOR });
  for (const { fret, double } of INLAYS) {
    for (const x of double ? [-STRING_SPACING, STRING_SPACING] : [0]) {
      const dot = new THREE.Mesh(geometry, material);
      dot.position.set(x, 0.01, fretZ(fret));
      scene.add(dot);
    }
  }
}

function addStrings(scene: THREE.Scene): void {
  const material = new THREE.MeshStandardMaterial({ color: STRING_COLOR, metalness: 0.9, roughness: 0.25 });
  STRING_RADII.forEach((radius, i) => {
    const string = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, BOARD_LENGTH, 8), material);
    string.rotation.x = Math.PI / 2;
    string.position.set(stringX(i), 0.12, BOARD_CENTER_Z);
    scene.add(string);
  });
}

export function buildNeck(scene: THREE.Scene): void {
  addBoard(scene);
  addFrets(scene);
  addInlays(scene);
  addStrings(scene);
}

// Banda translúcida sobre la zona de trastes elegida: en 3D no hay números de traste que lo indiquen
export function createWindowBand(scene: THREE.Scene): (zone: FretWindow | null) => void {
  const band = new THREE.Mesh(
    new THREE.BoxGeometry(BOARD_WIDTH + 0.04, 0.03, 1),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.14, depthWrite: false }),
  );
  band.position.y = 0.02;
  band.visible = false;
  scene.add(band);

  return (zone) => {
    band.visible = zone !== null;
    if (!zone) return;
    // El traste N cubre desde el alambre N-1 hasta el N; en la zona 0 no hay alambre previo
    const start = fretX(Math.max(zone.from - 1, 0));
    const end = fretX(zone.to);
    band.scale.z = end - start;
    band.position.z = neckZ((start + end) / 2);
  };
}
