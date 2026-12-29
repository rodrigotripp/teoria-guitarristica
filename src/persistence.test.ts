// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mountApp } from './test/page';

async function modules() {
  await mountApp();
  const state = (await import('./state')).state;
  const persistence = await import('./persistence');
  return { state, ...persistence };
}

describe('enlaces', () => {
  it('lo elegido sobrevive a un viaje por la URL', async () => {
    const first = await modules();
    first.state.level = 'advanced';
    first.state.view = 'chord';
    first.state.shape = 'Minor 7';
    first.state.root = 9;
    first.state.stringSet = 1;
    first.state.fretWindow = 2;
    first.state.tuning = 2;
    first.state.flats = true;
    first.state.harmony.key = { tonic: 7, quality: 'minor' };
    first.state.focus = { string: 2, fret: 5 };
    const link = first.serializeState();

    const second = await modules();
    location.hash = `#${link}`;
    second.restoreState();
    expect(second.state.level).toBe('advanced');
    expect(second.state.view).toBe('chord');
    expect(second.state.shape).toBe('Minor 7');
    expect(second.state.root).toBe(9);
    expect(second.state.stringSet).toBe(1);
    expect(second.state.fretWindow).toBe(2);
    expect(second.state.tuning).toBe(2);
    expect(second.state.flats).toBe(true);
    expect(second.state.harmony.key).toEqual({ tonic: 7, quality: 'minor' });
    expect(second.state.focus).toEqual({ string: 2, fret: 5 });
    expect(second.serializeState()).toBe(link);
  });

  it('un enlace escrito a mano o corrupto no rompe nada: cada valor inválido se ignora', async () => {
    const app = await modules();
    location.hash = '#lv=nope&v=zzz&s=Nada&r=99&ss=9&iv=-1&fw=abc&tu=77&bc=1,2&ky=99M&fo=9.9&pr=500&dp=4d';
    app.restoreState();
    expect(app.state.level).toBe('intermediate');
    expect(app.state.view).toBe('scale');
    expect(app.state.shape).toBe('Major');
    expect(app.state.root).toBe(0);
    expect(app.state.stringSet).toBeNull();
    expect(app.state.inversion).toBeNull();
    expect(app.state.fretWindow).toBeNull();
    expect(app.state.tuning).toBe(0);
    expect(app.state.build).toEqual({ third: 0, fifth: 0, seventh: 0, ninth: 0, eleventh: 0, thirteenth: 0 });
    expect(app.state.harmony.key).toEqual({ tonic: 0, quality: 'major' });
    expect(app.state.focus).toBeNull();
    expect(app.state.progression).toBeNull();
    expect(app.state.display).toBe('3d');
  });

  it('el nivel recorta lo que el enlace pide: una vista avanzada en Essentials vuelve a escala', async () => {
    const app = await modules();
    location.hash = '#lv=essentials&v=build&cp=Minor+pentatonic';
    app.restoreState();
    expect(app.state.view).toBe('scale');
    expect(app.state.compare).toBeNull();
  });

  it('el panel de armonía viaja en el enlace y el de entrenamiento no', async () => {
    const app = await modules();
    app.state.panel = 'harmony';
    expect(app.serializeState()).toContain('hm=1');
    app.state.panel = 'train';
    expect(app.serializeState()).not.toContain('hm=');
  });

  it('las preferencias de sonido viven aparte de la URL y se validan', async () => {
    const app = await modules();
    localStorage.setItem('guitar-theory-sound', JSON.stringify({ enabled: false, volume: 7, bpm: 120 }));
    app.loadSoundPrefs();
    expect(app.state.sound).toEqual({ enabled: false, volume: 0.8, bpm: 120 });
    localStorage.setItem('guitar-theory-sound', '{no es json');
    expect(() => app.loadSoundPrefs()).not.toThrow();
  });
});
