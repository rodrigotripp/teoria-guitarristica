// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { byId, choose, click, mountApp } from './test/page';

async function startUi() {
  await mountApp();
  const { state, consumeDirty } = await import('./state');
  const { initUi } = await import('./ui');
  const { currentSection } = await import('./sections');
  const ui = initUi();
  ui.renderSections();
  return { state, consumeDirty, currentSection, ui };
}

describe('secciones', () => {
  beforeEach(() => vi.resetModules());

  it('Build y Explore cambian la vista y la sección se deduce del estado', async () => {
    const { state, currentSection, ui } = await startUi();
    expect(currentSection()).toBe('explore');

    click(byId('tab-build'));
    ui.renderSections();
    expect(state.view).toBe('build');
    expect(currentSection()).toBe('build');
    expect(byId('tab-build').getAttribute('aria-current')).toBe('true');
    expect(byId('tab-explore').hasAttribute('aria-current')).toBe(false);

    click(byId('tab-explore'));
    ui.renderSections();
    expect(state.view).toBe('chord'); // al salir de Build se vuelve a una vista de explorar
    expect(currentSection()).toBe('explore');
  });

  it('un panel abierto manda sobre la vista y los controles de otra sección se ocultan', async () => {
    const { state, currentSection, ui } = await startUi();
    state.panel = 'train';
    ui.renderSections();
    expect(currentSection()).toBe('train');
    expect(document.body.dataset.section).toBe('train');
    const whatToShow = document.querySelector('[aria-label="What to show"]') as HTMLElement;
    expect(whatToShow.hasAttribute('data-section-hidden')).toBe(true);
    const filters = document.querySelector('[aria-label="Filters"]') as HTMLElement;
    expect(filters.hasAttribute('data-section-hidden')).toBe(true);

    state.panel = 'harmony';
    ui.renderSections();
    expect(filters.hasAttribute('data-section-hidden')).toBe(false); // Harmony también filtra cuerdas y trastes
    expect(whatToShow.hasAttribute('data-section-hidden')).toBe(true);
  });
});

describe('niveles', () => {
  it('Essentials oculta lo avanzado y volver a subir lo devuelve', async () => {
    const { state, ui } = await startUi();
    choose(byId<HTMLSelectElement>('level'), 'essentials');
    ui.renderSections();
    expect(state.level).toBe('essentials');
    expect(byId('tab-build').hasAttribute('data-level-hidden')).toBe(true);
    expect(byId('harmony-toggle').hasAttribute('data-level-hidden')).toBe(true);
    expect([...byId<HTMLSelectElement>('view').options].map((o) => o.value)).toEqual(['scale', 'chord']);

    choose(byId<HTMLSelectElement>('level'), 'advanced');
    expect(byId('tab-build').hasAttribute('data-level-hidden')).toBe(false);
    expect([...byId<HTMLSelectElement>('view').options].map((o) => o.value)).not.toContain('build');
  });

  it('bajar de nivel suelta la vista que ya no existe', async () => {
    const { state } = await startUi();
    click(byId('tab-build'));
    expect(state.view).toBe('build');
    choose(byId<HTMLSelectElement>('level'), 'essentials');
    expect(state.view).toBe('scale');
  });
});

describe('constructor de acordes', () => {
  it('desactiva las opciones que repiten una nota y las devuelve a None si otra parte las cubre', async () => {
    const { state } = await startUi();
    click(byId('tab-build'));
    choose(byId<HTMLSelectElement>('level'), 'advanced');
    const select = (label: string): HTMLSelectElement =>
      document.querySelector(`select[aria-label="${label} of the chord"]`) as HTMLSelectElement;

    choose(select('9th'), '3'); // #9 con 3ª mayor sí suena
    expect(state.build.ninth).toBe(3);
    choose(select('3rd'), '1'); // con 3ª menor la #9 es la misma nota
    expect(state.build.ninth).toBe(0);
    const sharpNine = select('9th').options[3];
    expect(sharpNine?.disabled).toBe(true);
    expect(sharpNine?.text).toContain('same as 3rd');
  });
});

describe('estado reactivo', () => {
  it('cambiar el estado marca que hay que redibujar, y asignar lo mismo no', async () => {
    const { state, consumeDirty } = await startUi();
    consumeDirty();
    state.root = state.root;
    expect(consumeDirty()).toBe(false);
    state.root = 5;
    expect(consumeDirty()).toBe(true);
    state.build.third = 2;
    expect(consumeDirty()).toBe(true);
  });

  it('un selector cambia el estado y avisa sin llamadas a mano', async () => {
    const { state, consumeDirty } = await startUi();
    consumeDirty();
    choose(byId<HTMLSelectElement>('root'), '7');
    expect(state.root).toBe(7);
    expect(consumeDirty()).toBe(true);
  });
});
