import { STRINGS } from './config';
import { availableShapes, BUILD_PART_LEVEL } from './levels';
import { markDirty, state } from './state';
import { BUILD_PARTS, buildFromIntervals, buildIntervals, dropRedundantParts, redundantOptions } from './theory/builder';
import { SHAPES } from './theory/shapes';

const byId = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

// Los controles de la sección Build: el acorde de partida y un selector por cada parte. `refresh` vuelve a dibujar los
// controles del acorde tras cambiar una parte y `sync` vuelca todo el estado en los selectores.
export function createBuildControls(hooks: { refresh: () => void; sync: () => void }): {
  fillPresets: () => void;
  refresh: () => void;
} {
  const buildGroup = byId('build-group');
  const buildPreset = byId<HTMLSelectElement>('build-preset');
  const buildHint = byId('build-hint');

  // Las partes del acorde se crean una vez a partir de los datos de BUILD_PARTS; cada una lleva su nivel mínimo
  const buildSelects = BUILD_PARTS.map(({ part, label, options }) => {
    const wrap = document.createElement('label');
    wrap.dataset.minLevel = BUILD_PART_LEVEL[part];
    const select = document.createElement('select');
    select.setAttribute('aria-label', `${label} of the chord`);
    select.replaceChildren(...options.map((option, i) => new Option(option.label, String(i))));
    wrap.append(`${label} `, select);
    buildGroup.append(wrap);
    select.addEventListener('change', () => {
      state.build[part] = Number(select.value);
      state.progression = null;
      hooks.refresh();
      markDirty();
    });
    return { part, select };
  });
  buildGroup.append(buildHint);

  // Un acorde de catálogo como punto de partida: el usuario cambia una parte y oye la diferencia
  function fillPresets(): void {
    buildPreset.replaceChildren(
      new Option('Pick a chord…', ''),
      ...availableShapes('chord', state.level).map((name) => new Option(name, name)),
    );
  }
  buildPreset.addEventListener('change', () => {
    const intervals = SHAPES.chord[buildPreset.value];
    if (intervals) state.build = buildFromIntervals(intervals);
    state.progression = null;
    buildPreset.value = '';
    hooks.sync();
    markDirty();
  });

  function refresh(): void {
    const building = state.view === 'build';
    buildGroup.hidden = !building;
    dropRedundantParts(state.build);
    // Una opción que repite una nota ya puesta por otra parte se ve pero no se puede elegir, con el motivo a la vista
    for (const { part, select } of buildSelects) {
      const redundant = redundantOptions(state.build, part);
      const options = BUILD_PARTS.find((spec) => spec.part === part)?.options ?? [];
      [...select.options].forEach((option, i) => {
        const owner = redundant.get(i);
        option.disabled = owner !== undefined;
        option.text = owner === undefined ? (options[i]?.label ?? '') : `${options[i]?.label} · same as ${owner}`;
      });
      select.value = String(state.build[part]);
    }
    const notes = buildIntervals(state.build).length;
    buildHint.hidden = !(building && notes > STRINGS);
    buildHint.textContent = `${notes} notes need more than ${STRINGS} strings: drop a part to see a playable shape.`;
  }

  return { fillPresets, refresh };
}
