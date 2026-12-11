const symbols = [1, 2, 3, 4];

export function challengeRules(puzzle, completed) {
  const target = [...puzzle.target];
  const base = { target, legend: [], sequence: [] };

  switch (completed) {
    case 1: {
      const offset = 1 + (puzzle.source[0] - 1) % 3;
      const shifted = (symbol) => 1 + (symbol - 1 + offset) % symbols.length;
      return {
        ...base,
        kind: 'shift',
        title: 'Señal desfasada',
        instructions: 'Usa la clave para saber qué símbolo buscar en el destino.',
        target: target.map(shifted),
        legend: symbols.map((symbol) => [symbol, shifted(symbol)]),
      };
    }
    case 2:
      return {
        ...base,
        kind: 'memory',
        title: 'Memoria de emergencia',
        instructions: 'Memoriza la columna de destino y conecta los símbolos cuando se apague.',
      };
    case 3:
      return {
        ...base,
        kind: 'sequence',
        title: 'Secuencia de arranque',
        instructions: 'Elige los orígenes en el orden numerado y conecta cada símbolo con su pareja.',
        sequence: [...target],
      };
    default:
      return {
        ...base,
        kind: 'match',
        title: 'Conexión directa',
        instructions: 'Une cada símbolo de origen con el mismo símbolo de destino.',
      };
  }
}
