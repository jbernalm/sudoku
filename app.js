// Lógica de la interfaz del sudoku.
(function () {
  'use strict';

  const E = window.SudokuEngine;
  const SAVE_KEY = 'sudoku.partida.v1';
  const BEST_KEY = 'sudoku.mejores.v1';
  const MAX_HISTORY = 300;

  const $ = (id) => document.getElementById(id);
  const boardEl = $('board');
  const numpadEl = $('numpad');

  let state = null;     // partida actual (se guarda en el móvil)
  let selected = -1;    // casilla seleccionada
  let notesMode = false;
  let history = [];     // instantáneas para deshacer

  // ---------- Guardado ----------
  function storageGet(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  }
  function storageSet(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* sin espacio o bloqueado */ }
  }
  function save() { if (state) storageSet(SAVE_KEY, state); }

  function isValidState(s) {
    return s && Array.isArray(s.puzzle) && s.puzzle.length === 81 &&
      Array.isArray(s.solution) && s.solution.length === 81 &&
      Array.isArray(s.values) && s.values.length === 81 &&
      Array.isArray(s.notes) && s.notes.length === 81;
  }

  // ---------- Partida ----------
  function newGame(difficulty) {
    const { puzzle, solution } = E.generate(difficulty);
    state = {
      difficulty,
      puzzle,
      solution,
      values: puzzle.slice(),
      notes: new Array(81).fill(0),
      elapsed: 0,
      mistakes: 0,
      hints: 0,
      done: false,
    };
    history = [];
    selected = -1;
    save();
    render();
  }

  function snapshot() {
    history.push({ values: state.values.slice(), notes: state.notes.slice() });
    if (history.length > MAX_HISTORY) history.shift();
  }

  function clearNoteFromPeers(i, n) {
    const bit = 1 << n;
    for (const j of E.PEERS[i]) state.notes[j] &= ~bit;
  }

  function editable(i) {
    return state && !state.done && i >= 0 && !state.puzzle[i];
  }

  function inputNumber(n) {
    const i = selected;
    if (!editable(i)) return;
    if (notesMode) {
      if (state.values[i]) return;
      snapshot();
      state.notes[i] ^= (1 << n);
    } else {
      if (state.values[i] === n) return;
      snapshot();
      state.values[i] = n;
      state.notes[i] = 0;
      if (n !== state.solution[i]) state.mistakes++;
      else clearNoteFromPeers(i, n);
    }
    afterChange();
  }

  function erase() {
    const i = selected;
    if (!editable(i) || (!state.values[i] && !state.notes[i])) return;
    snapshot();
    state.values[i] = 0;
    state.notes[i] = 0;
    afterChange();
  }

  function hint() {
    let i = selected;
    if (!state || state.done) return;
    // Si no hay casilla válida seleccionada, se elige una vacía o errónea al azar.
    if (!editable(i) || state.values[i] === state.solution[i]) {
      const options = [];
      for (let k = 0; k < 81; k++) if (!state.puzzle[k] && state.values[k] !== state.solution[k]) options.push(k);
      if (!options.length) return;
      i = options[Math.floor(Math.random() * options.length)];
      selected = i;
    }
    snapshot();
    state.values[i] = state.solution[i];
    state.notes[i] = 0;
    clearNoteFromPeers(i, state.values[i]);
    state.hints++;
    afterChange();
  }

  function undo() {
    if (!state || state.done || !history.length) return;
    const h = history.pop();
    state.values = h.values;
    state.notes = h.notes;
    afterChange();
  }

  function afterChange() {
    if (state.values.every((v, i) => v === state.solution[i])) finish();
    save();
    render();
  }

  function finish() {
    state.done = true;
    history = [];
    const best = storageGet(BEST_KEY) || {};
    const prev = best[state.difficulty];
    const isRecord = !state.hints && (prev == null || state.elapsed < prev);
    if (isRecord) { best[state.difficulty] = state.elapsed; storageSet(BEST_KEY, best); }

    const label = E.DIFFICULTIES[state.difficulty].label;
    let text = `${label} · ${formatTime(state.elapsed)} · ${state.mistakes} ${state.mistakes === 1 ? 'error' : 'errores'}`;
    if (state.hints) text += ` · ${state.hints} ${state.hints === 1 ? 'pista' : 'pistas'}`;
    if (isRecord) text += '<br><b>¡Nuevo récord!</b>';
    else if (prev != null) text += `<br>Mejor tiempo: ${formatTime(prev)}`;
    $('win-text').innerHTML = text;
    setTimeout(() => { $('overlay-win').hidden = false; }, 350);
  }

  // ---------- Dibujo ----------
  function formatTime(s) {
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    const mm = String(m).padStart(2, '0'), ss = String(sec).padStart(2, '0');
    return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  }

  function buildBoard() {
    for (let i = 0; i < 81; i++) {
      const c = document.createElement('div');
      c.className = 'cell';
      const r = E.ROW[i], col = E.COL[i];
      if (col === 2 || col === 5) c.classList.add('bR');
      if (r === 2 || r === 5) c.classList.add('bB');
      if (col === 8) c.classList.add('lastC');
      if (r === 8) c.classList.add('lastR');
      c.dataset.i = i;
      c.setAttribute('role', 'gridcell');
      boardEl.appendChild(c);
    }
    for (let n = 1; n <= 9; n++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.n = n;
      b.innerHTML = `${n}<small></small>`;
      numpadEl.appendChild(b);
    }
  }

  function render() {
    if (!state) return;
    const selVal = selected >= 0 ? state.values[selected] : 0;
    const cells = boardEl.children;

    for (let i = 0; i < 81; i++) {
      const c = cells[i];
      const v = state.values[i];
      const given = !!state.puzzle[i];
      c.classList.toggle('given', given);
      c.classList.toggle('selected', i === selected);
      c.classList.toggle('related', selected >= 0 && i !== selected &&
        (E.ROW[i] === E.ROW[selected] || E.COL[i] === E.COL[selected] || E.BOX[i] === E.BOX[selected]));
      c.classList.toggle('same', !!selVal && v === selVal && i !== selected);
      c.classList.toggle('error', !!v && !given && v !== state.solution[i]);

      if (v) {
        c.textContent = v;
      } else if (state.notes[i]) {
        let html = '<div class="notes">';
        for (let n = 1; n <= 9; n++) {
          const on = state.notes[i] & (1 << n);
          html += `<span${on && n === selVal ? ' class="hl"' : ''}>${on ? n : ''}</span>`;
        }
        c.innerHTML = html + '</div>';
      } else {
        c.textContent = '';
      }
    }

    // Cuántas quedan de cada número (solo cuentan las correctas)
    const counts = new Array(10).fill(0);
    for (let i = 0; i < 81; i++) if (state.values[i] && state.values[i] === state.solution[i]) counts[state.values[i]]++;
    for (const b of numpadEl.children) {
      const n = +b.dataset.n;
      const left = 9 - counts[n];
      b.querySelector('small').textContent = left;
      b.classList.toggle('complete', left <= 0);
    }

    $('difficulty').textContent = E.DIFFICULTIES[state.difficulty].label;
    $('timer').textContent = formatTime(state.elapsed);
    $('mistakes').textContent = `Errores: ${state.mistakes}`;
    $('btn-notes').setAttribute('aria-pressed', notesMode);
    $('notes-state').textContent = notesMode ? 'Sí' : 'No';
  }

  // ---------- Cronómetro ----------
  function dialogOpen() {
    return !$('overlay-new').hidden || !$('overlay-win').hidden;
  }
  setInterval(() => {
    if (!state || state.done || document.hidden || dialogOpen()) return;
    state.elapsed++;
    $('timer').textContent = formatTime(state.elapsed);
    if (state.elapsed % 5 === 0) save();
  }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  window.addEventListener('pagehide', save);

  // ---------- Eventos ----------
  function openNewDialog(canCancel) {
    $('new-warning').hidden = !(state && !state.done);
    $('btn-cancel-new').hidden = !canCancel;
    $('overlay-new').hidden = false;
  }

  boardEl.addEventListener('click', (e) => {
    const c = e.target.closest('.cell');
    if (!c) return;
    selected = +c.dataset.i;
    render();
  });

  numpadEl.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) inputNumber(+b.dataset.n);
  });

  $('btn-undo').addEventListener('click', undo);
  $('btn-erase').addEventListener('click', erase);
  $('btn-hint').addEventListener('click', hint);
  $('btn-notes').addEventListener('click', () => { notesMode = !notesMode; render(); });
  $('btn-new').addEventListener('click', () => openNewDialog(true));
  $('btn-cancel-new').addEventListener('click', () => { $('overlay-new').hidden = true; });
  $('btn-win-new').addEventListener('click', () => { $('overlay-win').hidden = true; openNewDialog(true); });

  document.querySelectorAll('[data-diff]').forEach((b) => {
    b.addEventListener('click', () => {
      $('overlay-new').hidden = true;
      newGame(b.dataset.diff);
    });
  });

  // Teclado físico (útil al probar en el ordenador)
  document.addEventListener('keydown', (e) => {
    if (dialogOpen()) return;
    if (e.key >= '1' && e.key <= '9') { inputNumber(+e.key); return; }
    if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { erase(); return; }
    if (e.key === 'n' || e.key === 'N') { notesMode = !notesMode; render(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') { undo(); return; }
    const moves = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 };
    if (e.key in moves) {
      e.preventDefault();
      if (selected < 0) selected = 0;
      else {
        const next = selected + moves[e.key];
        const sameRow = Math.floor(next / 9) === Math.floor(selected / 9);
        if (next >= 0 && next < 81 && (Math.abs(moves[e.key]) === 9 || sameRow)) selected = next;
      }
      render();
    }
  });

  // ---------- Arranque ----------
  buildBoard();
  const saved = storageGet(SAVE_KEY);
  if (isValidState(saved) && E.DIFFICULTIES[saved.difficulty]) {
    state = saved;
    render();
    if (state.done) openNewDialog(false);
  } else {
    openNewDialog(false);
  }

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
})();
