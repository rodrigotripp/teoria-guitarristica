import './style.css';
import { createHarmony } from './harmony';
import { createInfo } from './info';
import { describeSelection } from './description';
import { createBoard2d } from './scene/fretboard2d';
import type { View3d } from './scene/view3d';
import { computeMarkers } from './selection';
import type { MarkerInfo } from './selection';
import { consumeDirty, state } from './state';
import { initUi } from './ui';

const updateBoard2d = createBoard2d(document.getElementById('board2d') as unknown as SVGSVGElement);
const updateInfo = createInfo(document.getElementById('info') as HTMLElement);
const { syncControls } = initUi();
const renderHarmony = createHarmony(document.getElementById('harmony') as HTMLElement, syncControls);

// Three.js pesa más que todo el resto: se descarga aparte y solo si se usa la vista 3D
let view3d: View3d | null = null;
let loading3d = false;
let wasShowing3d = false;
let latest: MarkerInfo[] = [];

function load3d(): void {
  loading3d = true;
  import('./scene/view3d')
    .then((m) => {
      view3d = m.createView3d();
      view3d.update(latest);
    })
    .catch((error: unknown) => console.error('Could not load the 3D view', error));
}

function loop(): void {
  // Ambas vistas se mantienen al día para que cambiar de una a otra sea instantáneo
  if (consumeDirty()) {
    latest = computeMarkers();
    updateBoard2d(latest);
    updateInfo(describeSelection());
    renderHarmony();
    view3d?.update(latest);
  }

  const showing3d = state.display === '3d';
  if (showing3d) {
    if (!view3d && !loading3d) load3d();
    if (view3d) {
      if (!wasShowing3d) view3d.invalidate();
      view3d.frame();
    }
  }
  wasShowing3d = showing3d;
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
