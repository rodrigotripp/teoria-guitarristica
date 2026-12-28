import { activeFretWindow } from '../selection';
import type { MarkerInfo } from '../selection';
import { buildNeck, createWindowBand } from './fretboard';
import { createMarkers, updateMarkers } from './markers';
import { camera, controls, renderer, scene } from './stage';

// Todo lo que depende de Three.js entra por aquí, así se carga solo cuando se necesita la vista 3D
export function createView3d() {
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
  addEventListener('resize', invalidate);

  return {
    update(infos: MarkerInfo[]): void {
      updateMarkers(markers, infos);
      updateBand(activeFretWindow());
      invalidate();
    },
    invalidate,
    frame(): void {
      controls.update(); // necesario cada frame para que el amortiguado termine de asentarse
      if (!needsRender) return;
      renderer.render(scene, camera);
      needsRender = false;
    },
  };
}

export type View3d = ReturnType<typeof createView3d>;
