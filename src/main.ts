// El orden importa: las reglas de igual especificidad se resuelven por la última
import './styles/base.css';
import './styles/controls.css';
import './styles/info-card.css';
import './styles/panels.css';
import './styles/harmony.css';
import './styles/responsive.css';
import './styles/train.css';
import { POSITIONS } from './config';
import { describeSelection } from './description';
import { createHarmony } from './harmony';
import { createInfo } from './info';
import { restoreState, saveState } from './persistence';
import { createPlayback } from './playback';
import { createTrain } from './train';
import { createBoard2d } from './scene/fretboard2d';
import type { View3d } from './scene/view3d';
import { computeMarkers } from './selection';
import type { MarkerInfo } from './selection';
import { createSoundPanel } from './sound';
import { consumeDirty, state, toggleFocus } from './state';
import { dismissTip, initUi } from './ui';

// Un enlace compartido o la sesión anterior se aplica antes de crear los controles, para que nazcan ya con esos valores
restoreState();

// Pulsar una nota la elige y además la hace sonar: oír lo que se mira es lo que une teoría y práctica
function pick(positionIndex: number): void {
  const position = POSITIONS[positionIndex];
  if (!position) return;
  dismissTip();
  toggleFocus({ string: position.string, fret: position.fret });
  playback.playPosition(position.string, position.fret);
}

const updateBoard2d = createBoard2d(document.getElementById('board2d') as unknown as SVGSVGElement, pick);
const updateInfo = createInfo(document.getElementById('info') as HTMLElement);
const { syncControls, fallbackTo2d, renderSections } = initUi();
const harmony = createHarmony(document.getElementById('harmony') as HTMLElement, syncControls);
const playback = createPlayback({ goToStep: harmony.goToStep });
document.getElementById('reset-view')?.addEventListener('click', () => view3d?.resetCamera());
const train = createTrain(document.getElementById('train') as HTMLElement, syncControls, playback);
const renderSound = createSoundPanel(document.getElementById('sound') as HTMLElement, playback);

// Three.js pesa más que todo el resto: se descarga aparte y solo si se usa la vista 3D
let view3d: View3d | null = null;
let loading3d = false;
let wasShowing3d = false;
let latest: MarkerInfo[] = [];

function load3d(): void {
  loading3d = true;
  import('./scene/view3d')
    .then((m) => {
      view3d = m.createView3d(pick);
      view3d.update(latest);
    })
    .catch((error: unknown) => {
      console.error('Could not load the 3D view', error);
      fallbackTo2d();
    });
}

function loop(): void {
  // Ambas vistas se mantienen al día para que cambiar de una a otra sea instantáneo
  if (consumeDirty()) {
    latest = computeMarkers();
    updateBoard2d(latest);
    updateInfo(describeSelection(latest));
    renderSections();
    harmony.render();
    train.render();
    renderSound();
    view3d?.update(latest);
    saveState();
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
