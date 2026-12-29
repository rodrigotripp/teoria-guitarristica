// Lo que el panel de entrenamiento necesita de cada ejercicio. Cada ejercicio guarda su ronda actual: solo hay una
// activa a la vez, y así el panel no tiene que conocer los datos de acordes ni de intervalos.
export interface Round {
  answer: string;
  options: string[];
}

export interface Action {
  label: string;
  run: () => void;
}

export interface Exercise {
  label: string;
  intro: string;
  pool(): string[];
  optionTitle(name: string): string;
  settings(): HTMLElement[];
  next(optionCount: number, previous: string | undefined): Round | null;
  plays(): Action[]; // la primera suena sola al empezar la ronda y con la tecla R
  reveal(choice: string): HTMLElement;
  actions(choice: string): Action[];
}
