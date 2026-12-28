// Intervalos en semitonos desde la tónica
export const SCALES: Record<string, readonly number[]> = {
  Major: [0, 2, 4, 5, 7, 9, 11],
  'Natural minor': [0, 2, 3, 5, 7, 8, 10],
  'Major pentatonic': [0, 2, 4, 7, 9],
  'Minor pentatonic': [0, 3, 5, 7, 10],
  Blues: [0, 3, 5, 6, 7, 10],
  // Avanzadas
  'Harmonic minor': [0, 2, 3, 5, 7, 8, 11],
  'Melodic minor': [0, 2, 3, 5, 7, 9, 11],
  'Whole tone': [0, 2, 4, 6, 8, 10],
  'Diminished (whole-half)': [0, 2, 3, 5, 6, 8, 9, 11],
  'Phrygian dominant': [0, 1, 4, 5, 7, 8, 10],
  'Lydian dominant': [0, 2, 4, 6, 7, 9, 10],
  Altered: [0, 1, 3, 4, 6, 8, 10],
};

// Ionian y Aeolian repiten Major y Natural minor a propósito: dentro de la vista Mode se comparan con los otros cinco
export const MODES: Record<string, readonly number[]> = {
  Ionian: [0, 2, 4, 5, 7, 9, 11],
  Dorian: [0, 2, 3, 5, 7, 9, 10],
  Phrygian: [0, 1, 3, 5, 7, 8, 10],
  Lydian: [0, 2, 4, 6, 7, 9, 11],
  Mixolydian: [0, 2, 4, 5, 7, 9, 10],
  Aeolian: [0, 2, 3, 5, 7, 8, 10],
  Locrian: [0, 1, 3, 5, 6, 8, 10],
};

// La nota que distingue a cada modo de su vecino más cercano; se resalta para que se vea por qué suena distinto
export const MODE_CHARACTERISTIC: Record<string, number> = {
  Ionian: 11, // 7 mayor
  Dorian: 9, // 6 natural
  Phrygian: 1, // b2
  Lydian: 6, // #4
  Mixolydian: 10, // b7
  Aeolian: 8, // b6
  Locrian: 6, // b5
};
