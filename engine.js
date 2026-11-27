// Motor del sudoku: generación de tableros con solución única y resolución.
// Sin dependencias; funciona en el navegador y en Node (para pruebas).
(function (root) {
  'use strict';

  const ROW = [], COL = [], BOX = [], PEERS = [];
  for (let i = 0; i < 81; i++) {
    ROW[i] = Math.floor(i / 9);
    COL[i] = i % 9;
    BOX[i] = Math.floor(ROW[i] / 3) * 3 + Math.floor(COL[i] / 3);
  }
  for (let i = 0; i < 81; i++) {
    const p = [];
    for (let j = 0; j < 81; j++) {
      if (j !== i && (ROW[j] === ROW[i] || COL[j] === COL[i] || BOX[j] === BOX[i])) p.push(j);
    }
    PEERS[i] = p;
  }

  // Número de pistas (casillas dadas) objetivo por dificultad.
  const DIFFICULTIES = {
    facil:   { label: 'Fácil',   clues: 40 },
    media:   { label: 'Media',   clues: 32 },
    dificil: { label: 'Difícil', clues: 25 },
  };

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function popcount(m) {
    let c = 0;
    while (m) { m &= m - 1; c++; }
    return c;
  }

  // Búsqueda con retroceso usando máscaras de bits.
  // Devuelve { count, solution }; se detiene al llegar a `limit` soluciones.
  function search(grid, limit, randomOrder) {
    const g = grid.slice();
    const rows = new Array(9).fill(0), cols = new Array(9).fill(0), boxes = new Array(9).fill(0);
    for (let i = 0; i < 81; i++) {
      const v = g[i];
      if (!v) continue;
      const bit = 1 << v;
      if ((rows[ROW[i]] | cols[COL[i]] | boxes[BOX[i]]) & bit) return { count: 0, solution: null };
      rows[ROW[i]] |= bit; cols[COL[i]] |= bit; boxes[BOX[i]] |= bit;
    }
    let count = 0, solution = null;

    function step() {
      let best = -1, bestMask = 0, bestCount = 10;
      for (let i = 0; i < 81; i++) {
        if (g[i]) continue;
        const mask = ~(rows[ROW[i]] | cols[COL[i]] | boxes[BOX[i]]) & 0x3FE;
        const c = popcount(mask);
        if (c === 0) return; // callejón sin salida
        if (c < bestCount) { best = i; bestMask = mask; bestCount = c; if (c === 1) break; }
      }
      if (best === -1) {
        count++;
        if (!solution) solution = g.slice();
        return;
      }
      const digits = [];
      for (let d = 1; d <= 9; d++) if (bestMask & (1 << d)) digits.push(d);
      if (randomOrder) shuffle(digits);
      const r = ROW[best], c = COL[best], b = BOX[best];
      for (const d of digits) {
        const bit = 1 << d;
        g[best] = d; rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
        step();
        g[best] = 0; rows[r] &= ~bit; cols[c] &= ~bit; boxes[b] &= ~bit;
        if (count >= limit) return;
      }
    }

    step();
    return { count, solution };
  }

  function countSolutions(grid, limit = 2) {
    return search(grid, limit, false).count;
  }

  function solve(grid) {
    return search(grid, 1, false).solution;
  }

  function randomSolvedGrid() {
    return search(new Array(81).fill(0), 1, true).solution;
  }

  // Genera { puzzle, solution, difficulty }. puzzle usa 0 para casillas vacías.
  function generate(difficulty = 'media') {
    const target = (DIFFICULTIES[difficulty] || DIFFICULTIES.media).clues;
    const solution = randomSolvedGrid();
    const puzzle = solution.slice();
    let clues = 81;
    for (const i of shuffle([...Array(81).keys()])) {
      if (clues <= target) break;
      const backup = puzzle[i];
      puzzle[i] = 0;
      if (countSolutions(puzzle, 2) !== 1) puzzle[i] = backup;
      else clues--;
    }
    return { puzzle, solution, difficulty };
  }

  // Comprueba que una cuadrícula completa cumple las reglas.
  function isValidSolution(grid) {
    if (!grid || grid.length !== 81) return false;
    for (let i = 0; i < 81; i++) {
      const v = grid[i];
      if (!(v >= 1 && v <= 9)) return false;
      for (const j of PEERS[i]) if (grid[j] === v) return false;
    }
    return true;
  }

  const api = { ROW, COL, BOX, PEERS, DIFFICULTIES, generate, solve, countSolutions, isValidSolution };
  root.SudokuEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
