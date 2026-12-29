// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { byId, click, mountApp } from './test/page';

const SVG = 'http://www.w3.org/2000/svg';

describe('mástil 2D con teclado', () => {
  async function board() {
    await mountApp();
    const { state } = await import('./state');
    const { computeMarkers } = await import('./selection');
    const { createBoard2d } = await import('./scene/fretboard2d');
    const svg = document.createElementNS(SVG, 'svg') as SVGSVGElement;
    document.body.append(svg);
    const picked: number[] = [];
    const update = createBoard2d(svg, (index) => picked.push(index));
    state.view = 'chord';
    state.shape = 'Major';
    state.root = 0;
    update(computeMarkers());
    const markers = [...svg.querySelectorAll<SVGGElement>('.marker')];
    const visible = markers.filter((marker) => marker.style.display !== 'none');
    return { svg, markers, visible, picked, update, computeMarkers, state };
  }

  it('solo hay una nota en el orden de tabulación y todas las visibles tienen nombre accesible', async () => {
    const { visible } = await board();
    expect(visible.length).toBeGreaterThan(3);
    expect(visible.filter((marker) => marker.getAttribute('tabindex') === '0')).toHaveLength(1);
    for (const marker of visible) expect(marker.getAttribute('aria-label')).toMatch(/^[A-G]#?.*, string [1-6], fret \d+/);
  });

  it('las flechas pasan a la siguiente nota visible de la cuerda y Enter la elige', async () => {
    const { svg, markers, visible, picked } = await board();
    const start = visible[0] as SVGGElement;
    const press = (target: Element, key: string): void => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    };
    const fretOf = (marker: Element): number => Number(/fret (\d+)/.exec(marker.getAttribute('aria-label') ?? '')?.[1]);
    const stringOf = (marker: Element): number => Number(/string (\d)/.exec(marker.getAttribute('aria-label') ?? '')?.[1]);

    press(start, 'ArrowRight');
    const moved = svg.querySelector<SVGGElement>('.marker[tabindex="0"]');
    expect(moved).not.toBe(start);
    expect(stringOf(moved as Element)).toBe(stringOf(start));
    expect(fretOf(moved as Element)).toBeGreaterThan(fretOf(start));
    expect(visible).toContain(moved);

    press(moved as Element, 'Enter');
    expect(picked).toEqual([markers.indexOf(moved as SVGGElement)]);
  });

  it('al cambiar la selección cada nota visible conserva su nombre accesible', async () => {
    const { visible, update, computeMarkers, state } = await board();
    expect(visible.length).toBeGreaterThan(0);
    state.view = 'scale';
    state.shape = 'Major';
    state.compare = null;
    state.focus = null;
    state.fretWindow = 5;
    update(computeMarkers());
    for (const marker of document.querySelectorAll<SVGGElement>('.marker')) {
      if (marker.style.display !== 'none') expect(marker.getAttribute('aria-label')).toBeTruthy();
    }
  });
});

describe('tarjeta de información', () => {
  it('explica por qué el mástil queda vacío cuando los filtros no dejan ninguna forma', async () => {
    await mountApp();
    const { state } = await import('./state');
    const { computeMarkers } = await import('./selection');
    const { describeSelection } = await import('./description');
    state.level = 'advanced';
    state.view = 'chord';
    state.shape = 'Minor';
    state.root = 4;
    state.tuning = 3; // DADGAD
    state.stringSet = 0;
    state.fretWindow = 2;

    const blocks = describeSelection(computeMarkers()).blocks;
    expect(blocks.map((block) => block.title)).toContain('No shape fits');
    expect(blocks.find((block) => block.title === 'No shape fits')?.lines[0]).toContain('strings 1–3, frets 5–9');

    state.tuning = 0;
    state.stringSet = null;
    expect(describeSelection(computeMarkers()).blocks.map((block) => block.title)).not.toContain('No shape fits');
  });
});

describe('rueda del círculo de quintas', () => {
  it('marca la tonalidad actual y avisa al elegir otra con ratón o teclado', async () => {
    await mountApp();
    const { createWheel } = await import('./harmonyWheel');
    const chosen: { tonic: number; quality: string }[] = [];
    const wheel = createWheel((key) => chosen.push(key));
    document.body.append(wheel.element);
    wheel.render({ tonic: 2, quality: 'major' });

    const segments = [...wheel.element.querySelectorAll<SVGGElement>('.seg')];
    expect(segments).toHaveLength(24);
    const tonic = segments.filter((segment) => segment.classList.contains('tonic'));
    expect(tonic).toHaveLength(1);
    expect(tonic[0]?.getAttribute('aria-label')).toBe('D major key');
    expect(segments.filter((segment) => segment.classList.contains('family'))).toHaveLength(6);

    click(segments.find((segment) => segment.getAttribute('aria-label') === 'G major key') ?? null);
    segments
      .find((segment) => segment.getAttribute('aria-label') === 'Bm minor key')
      ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(chosen).toEqual([
      { tonic: 7, quality: 'major' },
      { tonic: 11, quality: 'minor' },
    ]);
  });
});

describe('entrenamiento de oído', () => {
  async function train() {
    await mountApp();
    vi.spyOn(Math, 'random').mockReturnValue(0.42);
    const { state } = await import('./state');
    const { createTrain } = await import('./train');
    const pitches: { pitches: number[]; style: string }[] = [];
    const playback = {
      playPitches: (notes: number[], style: string) => pitches.push({ pitches: notes, style }),
    } as unknown as Parameters<typeof createTrain>[2];
    const panel = createTrain(byId('train'), () => {}, playback);
    click(byId('train-toggle'));
    panel.render();
    return { state, pitches, panel };
  }

  it('un acorde: suena al empezar, ofrece opciones y revela la respuesta con el marcador', async () => {
    const { state, pitches } = await train();
    expect(state.panel).toBe('train');
    expect(byId('train').hidden).toBe(false);

    click([...byId('train').querySelectorAll('button')].find((b) => b.textContent?.includes('Play')) ?? null);
    expect(pitches).toHaveLength(1);
    expect(pitches[0]?.pitches.length).toBeGreaterThanOrEqual(3);
    const options = [...byId('train').querySelectorAll<HTMLButtonElement>('.option')];
    expect(options).toHaveLength(4);

    click(options[0] ?? null);
    expect(byId('train').querySelector('.train-result')).not.toBeNull();
    expect(byId('train').querySelectorAll<HTMLButtonElement>('.option:disabled')).toHaveLength(4);
    expect(byId('train').querySelector('.train-stats')?.textContent).toMatch(/^[01]\/1 correct/);
  });

  it('intervalos: dos notas a la distancia de la respuesta y un mini-mástil al revelar', async () => {
    const { pitches } = await train();
    click([...byId('train').querySelectorAll('.train-tabs button')].find((b) => b.textContent === 'Intervals') ?? null);
    click([...byId('train').querySelectorAll('button')].find((b) => b.textContent?.includes('Play')) ?? null);
    expect(pitches).toHaveLength(1);
    expect(pitches[0]?.pitches).toHaveLength(2);

    click(byId('train').querySelector('.option'));
    expect(byId('train').querySelector('.mini-board')).not.toBeNull();
    const text = byId('train').querySelector('.train-result')?.textContent ?? '';
    const semitones = Number(/(\d+) semitones/.exec(text)?.[1]);
    const [a, b] = pitches[0]?.pitches ?? [0, 0];
    expect(Math.abs((b ?? 0) - (a ?? 0))).toBe(semitones);
  });

  it('avisa si el sonido está silenciado y cada ejercicio conserva su marcador al cambiar de pestaña', async () => {
    const { state, panel } = await train();
    state.sound.enabled = false;
    panel.render();
    expect(byId('train').querySelector('.train-warn')).not.toBeNull();
    state.sound.enabled = true;
    panel.render();
    expect(byId('train').querySelector('.train-warn')).toBeNull();

    click([...byId('train').querySelectorAll('button')].find((b) => b.textContent?.includes('Play')) ?? null);
    click(byId('train').querySelector('.option'));
    const chordStats = byId('train').querySelector('.train-stats')?.textContent;
    click([...byId('train').querySelectorAll('.train-tabs button')].find((b) => b.textContent === 'Intervals') ?? null);
    expect(byId('train').querySelector('.train-stats')?.textContent).toBe('No answers yet this session.');
    click([...byId('train').querySelectorAll('.train-tabs button')].find((b) => b.textContent === 'Chords') ?? null);
    expect(byId('train').querySelector('.train-stats')?.textContent).toBe(chordStats);
  });

  it('cambiar de nivel reinicia las sesiones, porque cambia lo que se pregunta', async () => {
    const { state, panel } = await train();
    click([...byId('train').querySelectorAll('button')].find((b) => b.textContent?.includes('Play')) ?? null);
    click(byId('train').querySelector('.option'));
    expect(byId('train').querySelector('.train-stats')?.textContent).not.toBe('No answers yet this session.');
    state.level = 'advanced';
    panel.render();
    expect(byId('train').querySelector('.train-stats')?.textContent).toBe('No answers yet this session.');
  });
});
