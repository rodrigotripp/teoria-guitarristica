import { createAudioEngine } from './audio';
import type { ScheduledNote } from './audio';
import { markDirty, state } from './state';
import { activeChord, activeComparison, currentTuning, playableVoicing } from './selection';
import { SHAPES } from './theory/shapes';
import { ascendingPitches, frequencyOf, midiAt } from './theory/pitch';

const STRUM_SECONDS_PER_STRING = 0.035;
const ARPEGGIO_SECONDS_PER_NOTE = 0.22;
const SCALE_SECONDS_PER_NOTE = 0.28;
// Un intervalo melódico necesita aire entre sus dos notas para que la primera se oiga entera antes de la segunda
const MELODY_SECONDS_PER_NOTE = 0.8;
// Un acorde dura dos tiempos: con el tempo por defecto (90) son unos 1,3 s, lo bastante para oírlo antes del siguiente
const BEATS_PER_CHORD = 2;

export type PitchStyle = 'strum' | 'arpeggio' | 'melody' | 'together';

const SECONDS_BETWEEN: Record<PitchStyle, number> = {
  strum: STRUM_SECONDS_PER_STRING,
  arpeggio: ARPEGGIO_SECONDS_PER_NOTE,
  melody: MELODY_SECONDS_PER_NOTE,
  together: 0,
};

export interface Playback {
  playPosition(string: number, fret: number): void;
  strum(): void;
  arpeggio(): void;
  playScale(): void;
  playComparison(which: 'a' | 'b' | 'both'): void;
  playPitches(pitches: number[], style: PitchStyle): void;
  startLoop(): void;
  stopLoop(): void;
  isLooping(): boolean;
  setVolume(volume: number): void;
}

export function createPlayback(deps: { goToStep: (index: number) => void }): Playback {
  const engine = createAudioEngine(frequencyOf);
  engine.setVolume(state.sound.volume);
  let timer: number | undefined;
  let looping = false;

  // Las notas de la forma que suena, de la cuerda grave a la aguda
  function voicingPitches(): number[] {
    const voicing = playableVoicing();
    const tuning = currentTuning();
    return (voicing?.positions ?? []).map((p) => midiAt(p.string, p.fret, tuning)).sort((a, b) => a - b);
  }

  // Con el sonido en silencio todo sigue funcionando (la progresión avanza, se ven los acordes), solo que sin tocar
  function play(pitches: number[], secondsBetween: number): void {
    if (!state.sound.enabled) return;
    engine.schedule(pitches.map((midi, i) => ({ midi, at: i * secondsBetween, velocity: 1 - i * 0.04 })));
  }

  function stopLoop(): void {
    window.clearTimeout(timer);
    timer = undefined;
    if (!looping) return;
    looping = false;
    engine.stopAll();
    markDirty();
  }

  return {
    playPosition(string, fret) {
      play([midiAt(string, fret, currentTuning())], 0);
    },
    strum() {
      play(voicingPitches(), STRUM_SECONDS_PER_STRING);
    },
    arpeggio() {
      play(voicingPitches(), ARPEGGIO_SECONDS_PER_NOTE);
    },
    playScale() {
      if (activeChord()) return;
      play(ascendingPitches(state.root, SHAPES[state.view][state.shape] ?? []), SCALE_SECONDS_PER_NOTE);
    },
    playPitches(pitches, style) {
      // Repetir un acorde corta el anterior: dos acordes sonando a la vez harían imposible oír cuál es cuál
      engine.stopAll();
      play(pitches, SECONDS_BETWEEN[style]);
    },
    playComparison(which) {
      const other = activeComparison();
      if (!other || !state.sound.enabled) return;
      const sequence = (pitches: number[], from: number): ScheduledNote[] =>
        pitches.map((midi, i) => ({ midi, at: from + i * SCALE_SECONDS_PER_NOTE, velocity: 1 }));
      const a = ascendingPitches(state.root, SHAPES[state.view][state.shape] ?? []);
      const b = ascendingPitches(state.root, other.intervals);
      // Entre las dos escalas se deja una pausa: sin ella el final de A y el principio de B se oyen como una sola frase
      const gap = a.length * SCALE_SECONDS_PER_NOTE + 0.5;
      engine.schedule(which === 'a' ? sequence(a, 0) : which === 'b' ? sequence(b, 0) : [...sequence(a, 0), ...sequence(b, gap)]);
    },
    startLoop() {
      const progression = state.progression;
      if (!progression || looping) return;
      looping = true;
      markDirty();

      let index = progression.index;
      let nextAt = performance.now();
      const tick = (): void => {
        // Si el usuario cambió un selector a mano, la progresión ya no existe y el bucle termina
        if (!looping || !state.progression) {
          stopLoop();
          return;
        }
        deps.goToStep(index);
        play(voicingPitches(), STRUM_SECONDS_PER_STRING);
        index = (index + 1) % state.progression.chords.length;
        // Se calcula desde la hora prevista y no desde ahora, para que los retrasos pequeños no se acumulen
        nextAt += (60 / state.sound.bpm) * BEATS_PER_CHORD * 1000;
        timer = window.setTimeout(tick, Math.max(0, nextAt - performance.now()));
      };
      tick();
    },
    stopLoop,
    isLooping: () => looping,
    setVolume: (volume) => engine.setVolume(volume),
  };
}
