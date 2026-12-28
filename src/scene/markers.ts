import * as THREE from 'three';
import { POSITIONS, RING_COLORS, ROLE_COLORS } from '../config';
import type { Ring, Role } from '../config';
import type { MarkerInfo } from '../selection';
import { fretZ, stringX } from './fretboard';

const LABEL_TEXTURE_SIZE = 128;

// Cada texto se dibuja una sola vez: crear texturas en cada cambio de estado sería caro
const labelMaterials = new Map<string, THREE.SpriteMaterial>();
function labelMaterial(text: string): THREE.SpriteMaterial {
  let material = labelMaterials.get(text);
  if (!material) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = LABEL_TEXTURE_SIZE;
    const g = canvas.getContext('2d')!;
    g.font = 'bold 48px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#111';
    // +4 px de ajuste óptico: 'middle' deja el texto algo alto respecto al centro
    g.fillText(text, LABEL_TEXTURE_SIZE / 2, LABEL_TEXTURE_SIZE / 2 + 4);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    // Sin depthTest para que el texto no quede tapado por la esfera que tiene debajo
    material = new THREE.SpriteMaterial({ map, depthTest: false });
    labelMaterials.set(text, material);
  }
  return material;
}

export interface Markers {
  spheres: THREE.InstancedMesh; // una sola draw call para todas las esferas
  rings: THREE.InstancedMesh; // aro sobre las notas que se quedan entre acordes o que el usuario eligió
  labels: THREE.Sprite[]; // mismo orden que POSITIONS
  matrices: THREE.Matrix4[]; // ídem: dónde va cada instancia
  shown: number[]; // índice en POSITIONS de cada instancia de `spheres`; sirve para saber qué nota se pulsó
}

const sphereGeometry = new THREE.SphereGeometry(0.38, 24, 16);
// El toro nace de pie; se tumba para que rodee la esfera horizontalmente, visible desde arriba
const ringGeometry = new THREE.TorusGeometry(0.5, 0.06, 8, 32).rotateX(Math.PI / 2);
const roleColors = Object.fromEntries(
  Object.entries(ROLE_COLORS).map(([role, color]) => [role, new THREE.Color(color)]),
) as Record<Role, THREE.Color>;
const ringColors = Object.fromEntries(
  Object.entries(RING_COLORS).map(([ring, color]) => [ring, new THREE.Color(color)]),
) as Record<Ring, THREE.Color>;

// Las instancias visibles se reparten desde el principio y `count` marca hasta dónde se dibuja
function instancedMesh(
  scene: THREE.Scene,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, POSITIONS.length);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  // El conjunto visible cambia, así que la esfera envolvente calculada la primera vez no sirve
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}

export function createMarkers(scene: THREE.Scene): Markers {
  const spheres = instancedMesh(scene, sphereGeometry, new THREE.MeshStandardMaterial());
  const rings = instancedMesh(scene, ringGeometry, new THREE.MeshBasicMaterial({ color: '#ffffff' }));

  const points = POSITIONS.map(({ string, fret }) => new THREE.Vector3(stringX(string), 0.2, fretZ(fret)));
  const matrices = points.map((point) => new THREE.Matrix4().makeTranslation(point));
  const labels = points.map((point) => {
    const label = new THREE.Sprite(labelMaterial(''));
    label.position.copy(point);
    label.scale.set(0.8, 0.8, 1);
    label.renderOrder = 1;
    scene.add(label);
    return label;
  });
  return { spheres, rings, labels, matrices, shown: [] };
}

export function updateMarkers({ spheres, rings, labels, matrices, shown }: Markers, infos: MarkerInfo[]): void {
  // Las instancias se compactan: solo ocupan hueco las visibles
  shown.length = 0;
  let ringed = 0;
  infos.forEach((info, i) => {
    const label = labels[i];
    const matrix = matrices[i];
    if (!label || !matrix) return;
    label.visible = info.visible;
    if (!info.visible) return;
    label.material = labelMaterial(info.text);
    spheres.setMatrixAt(shown.length, matrix);
    spheres.setColorAt(shown.length, roleColors[info.role]);
    shown.push(i);
    if (info.ring) {
      rings.setMatrixAt(ringed, matrix);
      rings.setColorAt(ringed, ringColors[info.ring]);
      ringed++;
    }
  });
  spheres.count = shown.length;
  spheres.instanceMatrix.needsUpdate = true;
  if (spheres.instanceColor) spheres.instanceColor.needsUpdate = true;
  // El raycast usa una esfera envolvente que se calcula una vez; con otro conjunto visible hay que recalcularla
  spheres.computeBoundingSphere();
  rings.count = ringed;
  rings.instanceMatrix.needsUpdate = true;
  if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
}
