import type { Playback } from './playback';
import { saveSoundPrefs } from './persistence';
import { activeChord } from './selection';
import { state } from './state';

function button(label: string, onClick: () => void): HTMLButtonElement {
  const node = document.createElement('button');
  node.type = 'button';
  node.textContent = label;
  node.addEventListener('click', onClick);
  return node;
}

function row(...children: HTMLElement[]): HTMLElement {
  const node = document.createElement('div');
  node.className = 'sound-row';
  node.append(...children);
  return node;
}

// Controles de sonido dentro de la tarjeta de información: lo que se puede tocar depende de lo que hay en pantalla
export function createSoundPanel(container: HTMLElement, playback: Playback): () => void {
  const mute = button('', () => {
    state.sound.enabled = !state.sound.enabled;
    if (!state.sound.enabled) playback.stopLoop();
    saveSoundPrefs();
    render();
  });
  const volume = document.createElement('input');
  volume.type = 'range';
  volume.min = '0';
  volume.max = '1';
  volume.step = '0.05';
  volume.setAttribute('aria-label', 'Volume');
  volume.addEventListener('input', () => {
    state.sound.volume = Number(volume.value);
    playback.setVolume(state.sound.volume);
    saveSoundPrefs();
  });

  const actions = document.createElement('div');
  const hint = document.createElement('p');
  hint.className = 'hint';

  const tempo = document.createElement('input');
  tempo.type = 'range';
  tempo.min = '40';
  tempo.max = '200';
  tempo.step = '5';
  tempo.setAttribute('aria-label', 'Tempo');
  const tempoLabel = document.createElement('span');
  tempo.addEventListener('input', () => {
    state.sound.bpm = Number(tempo.value);
    tempoLabel.textContent = `${state.sound.bpm} BPM`;
    saveSoundPrefs();
  });

  container.append(row(mute, volume), actions, hint);

  // Los botones se reconstruyen solo cuando cambia qué se puede tocar, no en cada cambio de estado
  let signature = '';

  function render(): void {
    mute.textContent = state.sound.enabled ? '🔊 Sound on' : '🔇 Muted';
    volume.value = String(state.sound.volume);
    volume.disabled = !state.sound.enabled;

    const chord = activeChord() !== null;
    const progression = state.progression !== null;
    const looping = playback.isLooping();
    const next = `${chord ? 'chord' : 'scale'}|${progression}|${looping}`;
    if (next !== signature) {
      signature = next;
      const buttons: HTMLElement[] = [];
      if (chord) {
        buttons.push(button('▶ Strum', playback.strum), button('▶ Arpeggio', playback.arpeggio));
      } else {
        buttons.push(button('▶ Play scale', playback.playScale));
      }
      actions.replaceChildren(row(...buttons));
      if (progression) {
        const loop = button(looping ? '■ Stop' : '▶ Loop progression', looping ? playback.stopLoop : playback.startLoop);
        loop.classList.toggle('playing', looping);
        actions.append(row(loop, tempo, tempoLabel));
      }
    }
    tempo.value = String(state.sound.bpm);
    tempoLabel.textContent = `${state.sound.bpm} BPM`;
    // Sin grupo de cuerdas elegido hay varias formas posibles: el sonido usa la más cómoda
    hint.hidden = !(chord && state.stringSet === null);
    hint.textContent = 'No string group chosen: plays a comfortable shape. Pick one under Strings to hear it.';
  }

  return render;
}
