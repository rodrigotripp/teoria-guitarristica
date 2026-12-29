export type Level = 'essentials' | 'intermediate' | 'advanced';

export const LEVELS: readonly Level[] = ['essentials', 'intermediate', 'advanced'];

export const atLeast = (level: Level, minimum: Level): boolean => LEVELS.indexOf(level) >= LEVELS.indexOf(minimum);
