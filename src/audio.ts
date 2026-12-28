// Motor de sonido: sin DOM ni estado de la aplicación, solo síntesis y Web Audio.
// La cuerda pulsada se genera con el algoritmo de Karplus-Strong: un pellizco de ruido que recorre una línea de retardo
// con un promedio de dos muestras, que es justo lo que hace una cuerda real (los agudos se apagan antes que los graves).

const NOTE_SECONDS = 2;
const HALF_LIFE_SECONDS = 1.1; // cada cuánto se reduce a la mitad la amplitud, igual para graves y agudos
const MAX_CACHED_NOTES = 48;

// Generador pseudoaleatorio con semilla: la misma nota suena siempre igual y el resultado se puede comprobar
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface PluckedNote {
  samples: Float32Array<ArrayBuffer>;
  // La línea de retardo solo admite periodos enteros, así que el tono real se desvía un poco del pedido;
  // al reproducir con esta velocidad el resultado cae exactamente en la frecuencia buscada
  playbackRate: number;
}

export function synthesizePluck(sampleRate: number, frequency: number, seconds = NOTE_SECONDS): PluckedNote {
  const period = Math.max(2, Math.round(sampleRate / frequency));
  const samples = new Float32Array(Math.floor(sampleRate * seconds));
  const random = seededRandom(period);

  // El ruido se suaviza una vez: un pellizco con la yema suena más redondo que ruido blanco
  let smoothed = 0;
  for (let i = 0; i < period; i++) {
    smoothed = 0.5 * smoothed + 0.5 * (random() * 2 - 1);
    samples[i] = smoothed;
  }

  const damping = 0.5 ** (1 / (frequency * HALF_LIFE_SECONDS));
  for (let i = period; i < samples.length; i++) {
    const a = samples[i - period] ?? 0;
    const b = samples[i - period - 1] ?? a;
    samples[i] = damping * 0.5 * (a + b);
  }

  let peak = 0;
  for (const value of samples) peak = Math.max(peak, Math.abs(value));
  if (peak > 0) for (let i = 0; i < samples.length; i++) samples[i] = (samples[i] ?? 0) / peak * 0.9;

  // El promedio de dos muestras añade medio periodo de retardo, así que el tono real es sampleRate / (period + 0.5)
  return { samples, playbackRate: frequency / (sampleRate / (period + 0.5)) };
}

export interface ScheduledNote {
  midi: number;
  at: number; // segundos desde ahora
  velocity: number;
}

export interface AudioEngine {
  schedule(notes: ScheduledNote[]): void;
  setVolume(volume: number): void; // 0-1
  stopAll(): void;
}

// El primer sonido tarda en salir si hay que sintetizarlo o despertar el contexto: este margen evita que empiece cortado
const LOOKAHEAD_SECONDS = 0.03;

// El contexto se crea al primer sonido: los navegadores solo lo permiten tras un gesto del usuario
export function createAudioEngine(frequencyOf: (midi: number) => number): AudioEngine {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let volume = 0.8;
  const cache = new Map<number, { buffer: AudioBuffer; playbackRate: number }>();
  const active = new Set<{ source: AudioBufferSourceNode; gain: GainNode }>();

  const loudness = (value: number): number => value * value; // el oído percibe el volumen de forma logarítmica

  function ensure(): AudioContext | null {
    if (!context) {
      try {
        context = new AudioContext();
      } catch {
        return null; // sin Web Audio la app sigue funcionando, solo que en silencio
      }
      master = context.createGain();
      master.gain.value = loudness(volume);
      // Seis notas a la vez pueden pasar de 1 y saturar; el compresor lo evita
      const compressor = context.createDynamicsCompressor();
      master.connect(compressor).connect(context.destination);
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  }

  function pluck(ctx: AudioContext, midi: number): { buffer: AudioBuffer; playbackRate: number } {
    const cached = cache.get(midi);
    if (cached) return cached;
    const { samples, playbackRate } = synthesizePluck(ctx.sampleRate, frequencyOf(midi));
    const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buffer.copyToChannel(samples, 0);
    const entry = { buffer, playbackRate };
    cache.set(midi, entry);
    // Cada nota ocupa unos 350 kB: se tira la más antigua para no crecer sin límite
    if (cache.size > MAX_CACHED_NOTES) cache.delete(cache.keys().next().value as number);
    return entry;
  }

  return {
    // Todas las notas se programan desde un mismo instante: leer el reloj nota a nota metería en el rasgueo
    // la irregularidad de lo que tarda cada una en prepararse
    schedule(notes) {
      const ctx = ensure();
      if (!ctx || !master) return;
      const base = ctx.currentTime + LOOKAHEAD_SECONDS;
      for (const { midi, at, velocity } of notes) {
        const { buffer, playbackRate } = pluck(ctx, midi);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.playbackRate.value = playbackRate;
        const gain = ctx.createGain();
        gain.gain.value = velocity;
        source.connect(gain).connect(master);
        const entry = { source, gain };
        active.add(entry);
        source.onended = () => active.delete(entry);
        source.start(base + at);
      }
    },
    setVolume(value) {
      volume = value;
      if (master) master.gain.value = loudness(value);
    },
    stopAll() {
      if (!context) return;
      const end = context.currentTime + 0.05;
      for (const { source, gain } of active) {
        // Un corte seco suena a chasquido: se baja el volumen en 50 ms antes de parar
        gain.gain.setTargetAtTime(0, context.currentTime, 0.015);
        try {
          source.stop(end);
        } catch {
          // La nota ya había terminado
        }
      }
    },
  };
}
