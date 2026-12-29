export interface DegreeChange {
  degree: number; // posición en la escala (0 = tónica)
  from: number; // semitonos en A
  to: number; // semitonos en B
}

export interface Comparison {
  onlyA: number[];
  onlyB: number[];
  // Solo tiene sentido entre escalas con el mismo número de notas: cada grado se compara con su homólogo
  // (3 → b3 en dórico frente a jónico). Entre una pentatónica y una heptatónica no hay correspondencia grado a grado.
  changes: DegreeChange[];
}

export function compareScales(a: readonly number[], b: readonly number[]): Comparison {
  const inA = new Set(a);
  const inB = new Set(b);
  return {
    onlyA: a.filter((interval) => !inB.has(interval)),
    onlyB: b.filter((interval) => !inA.has(interval)),
    changes:
      a.length === b.length
        ? a.flatMap((from, degree) => ((b[degree] ?? from) !== from ? [{ degree, from, to: b[degree] ?? from }] : []))
        : [],
  };
}
