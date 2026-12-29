import * as THREE from 'three';
import { activeFretWindow } from '../selection';
import type { MarkerInfo } from '../selection';
import { buildNeck, createWindowBand } from './fretboard';
import { createMarkers, updateMarkers } from './markers';
import { camera, canvas, controls, renderer, scene } from './stage';

// Un toque que se mueve más que esto es un arrastre de cámara, no una selección
const CLICK_MAX_DISTANCE = 5;
const CLICK_MAX_MILLISECONDS = 500;

// Todo lo que depende de Three.js entra por aquí, así se carga solo cuando se necesita la vista 3D
export function createView3d(onPick: (positionIndex: number) => void) {
  buildNeck(scene);
  const updateBand = createWindowBand(scene);
  const markers = createMarkers(scene);

  // Se dibuja solo cuando algo cambió; en reposo no se gasta GPU
  let needsRender = true;
  const invalidate = (): void => {
    needsRender = true;
  };
  // 'change' cubre la cámara movida por el ratón, que OrbitControls actualiza por su cuenta
  controls.addEventListener('change', invalidate);
  controls.saveState(); // la vista de partida, a la que vuelve resetCamera
  addEventListener('resize', invalidate);

  // OrbitControls usa el mismo botón para arrastrar, así que un clic se distingue por lo poco que se mueve
  const raycaster = new THREE.Raycaster();
  let press: { x: number; y: number; time: number } | null = null;
  canvas.addEventListener('pointerdown', (event) => {
    press = { x: event.clientX, y: event.clientY, time: performance.now() };
  });
  canvas.addEventListener('pointerup', (event) => {
    const start = press;
    press = null;
    if (!start) return;
    const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    if (moved > CLICK_MAX_DISTANCE || performance.now() - start.time > CLICK_MAX_MILLISECONDS) return;

    const rect = canvas.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObject(markers.spheres)[0];
    const position = hit?.instanceId === undefined ? undefined : markers.shown[hit.instanceId];
    if (position !== undefined) onPick(position);
  });

  return {
    update(infos: MarkerInfo[]): void {
      updateMarkers(markers, infos);
      updateBand(activeFretWindow());
      invalidate();
    },
    invalidate,
    resetCamera(): void {
      controls.reset();
    },
    frame(): void {
      controls.update(); // necesario cada frame para que el amortiguado termine de asentarse
      if (!needsRender) return;
      renderer.render(scene, camera);
      needsRender = false;
    },
  };
}

export type View3d = ReturnType<typeof createView3d>;
