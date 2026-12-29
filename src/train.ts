import { button, h } from './dom';
import { saveSoundPrefs } from './persistence';
import type { Playback } from './playback';
import { markDirty, state } from './state';
import { createChordExercise } from './trainChords';
import type { Exercise, Round } from './trainExercise';
import { createIntervalExercise } from './trainIntervals';
import { closeControls } from './ui';

interface Session {
  total: number;
  correct: number;
  streak: number;
  best: number;
  mixups: Map<string, number>; // "respuesta real>respuesta elegida" → veces
}

const emptySession = (): Session => ({ total: 0, correct: 0, streak: 0, best: 0, mixups: new Map() });

// Cada ejercicio conserva su ronda y su marcador al cambiar de pestaña: volver no obliga a empezar de nuevo
interface Track {
  session: Session;
  round: Round | null;
  guess: string | null;
  previous: string | undefined;
}

const emptyTrack = (): Track => ({ session: emptySession(), round: null, guess: null, previous: undefined });

type Kind = 'chords' | 'intervals';

// El oído se entrena con la sesión, no con una puntuación que desbloquee nada: todo está siempre disponible y
// los números solo sirven para ver qué cuesta más.
export function createTrain(
  container: HTMLElement,
  syncControls: () => void,
  playback: Playback,
): { render: () => void } {
  const toggle = document.getElementById('train-toggle') as HTMLElement;
  const mobile = (): boolean => matchMedia('(max-width: 720px)').matches;

  const exercises: Record<Kind, Exercise> = {
    chords: createChordExercise({ playback, syncControls, leavePanel: () => mobile() && setOpen(false) }),
    intervals: createIntervalExercise({
      playback,
      changed: () => {
        track().round = null;
        track().guess = null;
        draw();
      },
    }),
  };
  const tracks: Record<Kind, Track> = { chords: emptyTrack(), intervals: emptyTrack() };
  let kind: Kind = 'chords';
  let optionCount = 4;
  let poolKey = '';

  const exercise = (): Exercise => exercises[kind];
  const track = (): Track => tracks[kind];

  function applyOpen(): void {
    const open = state.panel === 'train';
    container.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    document.body.toggleAttribute('data-train', open);
  }

  function setOpen(open: boolean): void {
    if (open) {
      state.panel = 'train';
      closeControls();
    } else if (state.panel === 'train') {
      state.panel = null;
    }
    applyOpen();
    markDirty();
    if (open) draw();
  }

  function playFirst(): void {
    exercise().plays()[0]?.run();
  }

  function nextQuestion(): void {
    const t = track();
    t.round = exercise().next(optionCount, t.previous);
    t.guess = null;
    t.previous = t.round?.answer;
    draw();
    if (t.round) {
      playFirst();
      container.querySelector<HTMLElement>('.options button')?.focus();
    }
  }

  function answer(choice: string): void {
    const t = track();
    if (!t.round || t.guess !== null) return;
    t.guess = choice;
    const { session } = t;
    session.total++;
    if (choice === t.round.answer) {
      session.correct++;
      session.streak++;
      session.best = Math.max(session.best, session.streak);
    } else {
      session.streak = 0;
      const key = `${t.round.answer}>${choice}`;
      session.mixups.set(key, (session.mixups.get(key) ?? 0) + 1);
    }
    draw();
    container.querySelector<HTMLElement>('.next')?.focus();
  }

  function statsLine(): HTMLElement {
    const { total, correct, streak, best, mixups } = track().session;
    const line = h('div', 'train-stats');
    if (total === 0) {
      line.textContent = 'No answers yet this session.';
      return line;
    }
    line.textContent = `${correct}/${total} correct (${Math.round((correct / total) * 100)}%) · streak ${streak} · best ${best}`;
    const worst = [...mixups.entries()].sort((a, b) => b[1] - a[1])[0];
    if (worst) {
      const [actual, heard] = worst[0].split('>');
      line.append(h('div', 'train-mixup', `Most mixed up: ${actual} heard as ${heard} (${worst[1]}×)`));
    }
    return line;
  }

  function mutedNotice(): HTMLElement | null {
    if (state.sound.enabled) return null;
    return h(
      'div',
      'train-warn',
      'Sound is muted, so there is nothing to hear. ',
      button('link', 'Unmute', () => {
        state.sound.enabled = true;
        saveSoundPrefs();
        markDirty();
        draw();
      }),
    );
  }

  function tabs(): HTMLElement {
    const row = h('div', 'train-tabs');
    for (const id of Object.keys(exercises) as Kind[]) {
      const tab = button('', exercises[id].label, () => {
        kind = id;
        draw();
      });
      tab.setAttribute('aria-pressed', String(id === kind));
      row.append(tab);
    }
    return row;
  }

  function answersSelect(): HTMLElement {
    const pool = exercise().pool().length;
    const choices = h('select');
    choices.setAttribute('aria-label', 'Answers shown');
    choices.append(
      ...[3, 4, 6].filter((n) => n < pool).map((n) => new Option(`${n} answers`, String(n), false, n === optionCount)),
      new Option(`All ${pool}`, 'all', false, optionCount >= pool),
    );
    choices.addEventListener('change', () => {
      optionCount = choices.value === 'all' ? 99 : Number(choices.value);
      for (const t of Object.values(tracks)) {
        t.round = null;
        t.guess = null;
      }
      draw();
    });
    return h('label', 'field', 'Answers shown', choices);
  }

  function roundBody(round: Round, guess: string | null): HTMLElement[] {
    const plays = exercise().plays();
    const options = h('div', 'options');
    round.options.forEach((name, i) => {
      const item = button('option', `${i < 9 ? `${i + 1} ` : ''}${name}`, () => answer(name));
      item.title = exercise().optionTitle(name);
      if (guess !== null) {
        item.disabled = true;
        item.classList.toggle('right', name === round.answer);
        item.classList.toggle('wrong', name === guess && name !== round.answer);
      }
      options.append(item);
    });

    const body: HTMLElement[] = [h('div', 'train-row', ...plays.map(({ label, run }) => button('', label, run))), options];
    if (guess === null) {
      body.push(h('p', 'hint', 'Keys: 1–9 answer · R replay'));
      return body;
    }
    body.push(
      exercise().reveal(guess),
      h(
        'div',
        'train-row',
        ...exercise()
          .actions(guess)
          .map(({ label, run }) => button('', label, run)),
        button('primary next', 'Next ▶', nextQuestion),
      ),
    );
    return body;
  }

  function draw(): void {
    const t = track();
    const notice = mutedNotice();
    const body = t.round
      ? roundBody(t.round, t.guess)
      : [h('p', 'hint', exercise().intro), button('primary', '▶ Play', nextQuestion)];

    const closeButton = button('harmony-close', '×', () => setOpen(false));
    closeButton.setAttribute('aria-label', 'Close ear training');
    container.replaceChildren(
      h('div', 'harmony-head', h('strong', '', 'Ear training'), closeButton),
      tabs(),
      h('p', 'hint', `Level: ${state.level}. What's on offer grows with it.`),
      answersSelect(),
      ...exercise().settings(),
      ...(notice ? [notice] : []),
      ...body,
      statsLine(),
      t.session.total > 0
        ? button('link', 'Reset score', () => {
            t.session = emptySession();
            draw();
          })
        : h('span'),
    );
  }

  toggle.addEventListener('click', () => setOpen(state.panel !== 'train'));

  document.addEventListener('keydown', (event) => {
    if (state.panel !== 'train' || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement | null;
    if (target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return;
    if (event.key === 'Escape') {
      setOpen(false);
      return;
    }
    const { round, guess } = track();
    if (!round) return;
    const index = Number(event.key) - 1;
    if (guess === null && index >= 0 && index < round.options.length) answer(round.options[index] as string);
    else if (event.key.toLowerCase() === 'r') playFirst();
    else if (event.key.toLowerCase() === 'n' && guess !== null) nextQuestion();
  });

  let wasEnabled = state.sound.enabled;

  return {
    render(): void {
      // El aviso de silencio depende del sonido, que también se cambia desde la tarjeta
      if (state.sound.enabled !== wasEnabled) {
        wasEnabled = state.sound.enabled;
        if (state.panel === 'train') draw();
      }
      // Cambiar de nivel o de afinación cambia lo que se puede preguntar: se empieza de nuevo para no mezclar dificultades
      const key = `${state.level}|${state.tuning}`;
      if (key !== poolKey) {
        if (poolKey !== '') {
          tracks.chords = emptyTrack();
          tracks.intervals = emptyTrack();
          if (state.panel === 'train') draw();
        }
        poolKey = key;
      }
      applyOpen();
    },
  };
}
