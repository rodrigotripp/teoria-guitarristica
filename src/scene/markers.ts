import * as THREE from 'three';
import { POSITIONS, ROLE_COLORS } from '../config';
import type { Role } from '../config';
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
  labels: THREE.Sprite[]; // mismo orden que POSITIONS
  matrices: THREE.Matrix4[]; // ídem: dónde va cada instancia
}

const sphereGeometry = new THREE.SphereGeometry(0.38, 24, 16);
const roleColors: Record<Role, THREE.Color> = {
  root: new THREE.Color(ROLE_COLORS.root),
  third: new THREE.Color(ROLE_COLORS.third),
  characteristic: new THREE.Color(ROLE_COLORS.characteristic),
  tone: new THREE.Color(ROLE_COLORS.tone),
};

export function createMarkers(scene: THREE.Scene): Markers {
  const spheres = new THREE.InstancedMesh(sphereGeometry, new THREE.MeshStandardMaterial(), POSITIONS.length);
  spheres.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  spheres.count = 0;
  // El conjunto visible cambia, así que la esfera envolvente calculada la primera vez no sirve
  spheres.frustumCulled = false;
  scene.add(spheres);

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
  return { spheres, labels, matrices };
}

export function updateMarkers({ spheres, labels, matrices }: Markers, infos: MarkerInfo[]): void {
  // Las instancias se compactan: solo ocupan hueco las visibles
  let used = 0;
  infos.forEach((info, i) => {
    const label = labels[i];
    const matrix = matrices[i];
    if (!label || !matrix) return;
    label.visible = info.visible;
    if (!info.visible) return;
    label.material = labelMaterial(info.text);
    spheres.setMatrixAt(used, matrix);
    spheres.setColorAt(used, roleColors[info.role]);
    used++;
  });
  spheres.count = used;
  spheres.instanceMatrix.needsUpdate = true;
  if (spheres.instanceColor) spheres.instanceColor.needsUpdate = true;
}
