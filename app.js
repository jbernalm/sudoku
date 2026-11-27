// Lógica de la interfaz del sudoku.
(function () {
  'use strict';

  const E = window.SudokuEngine;
  const SAVE_KEY = 'sudoku.partida.v1';
  const STATS_KEY = 'sudoku.estadisticas.v1';
  const SETTINGS_KEY = 'sudoku.ajustes.v1';
  const OLD_BEST_KEY = 'sudoku.mejores.v1'; // versión 1 (solo récords)
  const MAX_HISTORY = 300;
  const DIFFS = Object.keys(E.DIFFICULTIES);
  const SCREENS = ['home', 'game', 'stats', 'settings', 'help'];

  const $ = (id) => document.getElementById(id);
  const boardEl = $('board');
  const numpadEl = $('numpad');

  let state = null;     // partida actual (se guarda en el móvil)
  let selected = -1;    // casilla seleccionada
  let notesMode = false;
  let undoStack = [];     // instantáneas para deshacer
  let current = 'home'; // pantalla visible

  // ---------- Almacenamiento ----------
  function storageGet(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  }
  function storageSet(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* sin espacio o bloqueado */ }
  }
  function save() { if (state) storageSet(SAVE_KEY, state); }

  function isValidState(s) {
    return s && E.DIFFICULTIES[s.difficulty] &&
      Array.isArray(s.puzzle) && s.puzzle.length === 81 &&
      Array.isArray(s.solution) && s.solution.length === 81 &&
      Array.isArray(s.values) && s.values.length === 81 &&
      Array.isArray(s.notes) && s.notes.length === 81;
  }

  // ---------- Ajustes ----------
  const DEFAULT_SETTINGS = { theme: 'auto', showErrors: true, highlight: true, showTimer: true };
  let settings = Object.assign({}, DEFAULT_SETTINGS, storageGet(SETTINGS_KEY) || {});

  function applySettings() {
    const root = document.documentElement;
    if (settings.theme === 'auto') delete root.dataset.theme;
    else root.dataset.theme = settings.theme;
    const game = $('screen-game');
    game.classList.toggle('hide-timer', !settings.showTimer);
    game.classList.toggle('hide-errors', !settings.showErrors);
    const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
    document.querySelector('meta[name="theme-color"]').setAttribute('content', bg || '#f4f6f9');
  }

  function renderSettings() {
    document.querySelectorAll('#theme-choice button').forEach((b) => {
      b.classList.toggle('on', b.dataset.theme === settings.theme);
    });
    document.querySelectorAll('[data-setting]').forEach((input) => {
      input.checked = !!settings[input.dataset.setting];
    });
  }

  function setSetting(key, value) {
    settings[key] = value;
    storageSet(SETTINGS_KEY, settings);
    applySettings();
    renderSettings();
  }

  // Si cambia el modo oscuro del móvil con el tema en automático
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    (mq.addEventListener ? mq.addEventListener.bind(mq, 'change') : mq.addListener.bind(mq))(applySettings);
  }

  // ---------- Estadísticas ----------
  function emptyStats() {
    const s = {};
    for (const d of DIFFS) s[d] = { played: 0, won: 0, perfect: 0, best: null, total: 0 };
    return s;
  }

  function loadStats() {
    const s = Object.assign(emptyStats(), storageGet(STATS_KEY) || {});
    // Recupera los récords de la primera versión de la app
    const oldBest = storageGet(OLD_BEST_KEY);
    if (oldBest) {
      for (const d of DIFFS) {
        if (oldBest[d] != null && (s[d].best == null || oldBest[d] < s[d].best)) s[d].best = oldBest[d];
      }
      storageSet(STATS_KEY, s);
      try { localStorage.removeItem(OLD_BEST_KEY); } catch (e) { /* nada */ }
    }
    return s;
  }
  let stats = loadStats();
  function saveStats() { storageSet(STATS_KEY, stats); }

  function renderStats() {
    let html = '';
    for (const d of DIFFS) {
      const s = stats[d];
      const pct = s.played ? Math.round((s.won / s.played) * 100) + ' %' : '—';
      const avg = s.won ? formatTime(Math.round(s.total / s.won)) : '—';
      const best = s.best != null ? formatTime(s.best) : '—';
      html += `<div class="card stats-card">
        <h3>${E.DIFFICULTIES[d].label}</h3>
        <div class="stats-grid">
          <div class="stat"><b>${s.played}</b><span>Jugadas</span></div>
          <div class="stat"><b>${s.won}</b><span>Ganadas</span></div>
          <div class="stat"><b>${pct}</b><span>Victorias</span></div>
          <div class="stat"><b>${best}</b><span>Mejor tiempo</span></div>
          <div class="stat"><b>${avg}</b><span>Tiempo medio</span></div>
          <div class="stat"><b>${s.perfect}</b><span>Perfectas</span></div>
        </div>
      </div>`;
    }
    html += '<p class="muted" style="margin:0;font-size:13px;line-height:1.5">El mejor tiempo solo cuenta partidas sin pistas. «Perfectas» son las ganadas sin errores ni pistas.</p>';
    $('stats-body').innerHTML = html;
  }

  let resetArmed = null;
  $('btn-reset-stats').addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (!resetArmed) {
      b.textContent = 'Pulsa otra vez para confirmar';
      resetArmed = setTimeout(() => { resetArmed = null; b.textContent = 'Borrar estadísticas'; }, 3000);
      return;
    }
    clearTimeout(resetArmed);
    resetArmed = null;
    b.textContent = 'Borrar estadísticas';
    stats = emptyStats();
    saveStats();
    renderStats();
  });

  // ---------- Navegación entre pantallas ----------
  function showScreen(name) {
    for (const s of SCREENS) $('screen-' + s).hidden = s !== name;
    current = name;
    if (name === 'home') renderHome();
    if (name === 'game') render();
    if (name === 'stats') renderStats();
    if (name === 'settings') renderSettings();
    window.scrollTo(0, 0);
  }

  // Cada pantalla se apunta en el historial para que funcione el botón «atrás» de Android
  function go(name) {
    if (name === current) return;
    window.history.pushState({ screen: name }, '');
    showScreen(name);
  }

  function goBack() {
    if (window.history.state && window.history.state.screen && window.history.state.screen !== 'home') window.history.back();
    else showScreen('home');
  }

  window.addEventListener('popstate', (e) => {
    $('overlay-new').hidden = true;
    $('overlay-win').hidden = true;
    showScreen((e.state && e.state.screen) || 'home');
  });

  function renderHome() {
    const unfinished = state && !state.done;
    $('btn-continue').hidden = !unfinished;
    if (unfinished) {
      $('continue-info').textContent = `${E.DIFFICULTIES[state.difficulty].label} · ${formatTime(state.elapsed)}`;
    }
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
    undoStack = [];
    selected = -1;
    stats[difficulty].played++;
    saveStats();
    save();
    if (current === 'game') render();
    else go('game');
  }

  function snapshot() {
    undoStack.push({ values: state.values.slice(), notes: state.notes.slice() });
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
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
    if (!state || state.done || !undoStack.length) return;
    const h = undoStack.pop();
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
    undoStack = [];
    const s = stats[state.difficulty];
    const prev = s.best;
    const isRecord = !state.hints && (prev == null || state.elapsed < prev);
    s.won++;
    s.total += state.elapsed;
    if (!state.hints && !state.mistakes) s.perfect++;
    if (isRecord) s.best = state.elapsed;
    saveStats();

    const label = E.DIFFICULTIES[state.difficulty].label;
    let text = `${label} · ${formatTime(state.elapsed)}`;
    if (settings.showErrors) text += ` · ${state.mistakes} ${state.mistakes === 1 ? 'error' : 'errores'}`;
    if (state.hints) text += ` · ${state.hints} ${state.hints === 1 ? 'pista' : 'pistas'}`;
    if (isRecord) text += '<br><b>¡Nuevo récord!</b>';
    else if (prev != null) text += `<br>Mejor tiempo: ${formatTime(prev)}`;
    $('win-text').innerHTML = text;
    setTimeout(() => { if (current === 'game') $('overlay-win').hidden = false; }, 350);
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
    const hl = settings.highlight;
    const selVal = hl && selected >= 0 ? state.values[selected] : 0;
    const cells = boardEl.children;

    for (let i = 0; i < 81; i++) {
      const c = cells[i];
      const v = state.values[i];
      const given = !!state.puzzle[i];
      c.classList.toggle('given', given);
      c.classList.toggle('selected', i === selected);
      c.classList.toggle('related', hl && selected >= 0 && i !== selected &&
        (E.ROW[i] === E.ROW[selected] || E.COL[i] === E.COL[selected] || E.BOX[i] === E.BOX[selected]));
      c.classList.toggle('same', !!selVal && v === selVal && i !== selected);
      c.classList.toggle('error', settings.showErrors && !!v && !given && v !== state.solution[i]);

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
    if (!state || state.done || current !== 'game' || document.hidden || dialogOpen()) return;
    state.elapsed++;
    $('timer').textContent = formatTime(state.elapsed);
    if (state.elapsed % 5 === 0) save();
  }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  window.addEventListener('pagehide', save);

  // ---------- Eventos ----------
  function openNewDialog() {
    $('new-warning').hidden = !(state && !state.done);
    $('overlay-new').hidden = false;
  }

  // Menú de inicio
  $('btn-continue').addEventListener('click', () => go('game'));
  $('btn-home-new').addEventListener('click', openNewDialog);
  document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
  document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', goBack));

  // Ajustes
  document.querySelectorAll('#theme-choice button').forEach((b) => {
    b.addEventListener('click', () => setSetting('theme', b.dataset.theme));
  });
  document.querySelectorAll('[data-setting]').forEach((input) => {
    input.addEventListener('change', () => setSetting(input.dataset.setting, input.checked));
  });

  // Partida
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
  $('btn-new').addEventListener('click', openNewDialog);

  // Diálogos
  $('btn-cancel-new').addEventListener('click', () => { $('overlay-new').hidden = true; });
  $('btn-win-new').addEventListener('click', () => { $('overlay-win').hidden = true; openNewDialog(); });
  $('btn-win-menu').addEventListener('click', () => { $('overlay-win').hidden = true; goBack(); });
  document.querySelectorAll('[data-diff]').forEach((b) => {
    b.addEventListener('click', () => {
      $('overlay-new').hidden = true;
      newGame(b.dataset.diff);
    });
  });

  // Teclado físico (útil al probar en el ordenador)
  document.addEventListener('keydown', (e) => {
    if (current !== 'game' || dialogOpen()) return;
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
  if (isValidState(saved)) state = saved;
  applySettings();
  window.history.replaceState({ screen: 'home' }, '');
  showScreen('home');

  // Service worker: funcionamiento sin conexión y actualizaciones automáticas
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    let hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // La primera instalación no necesita recargar
      if (!hadController) { hadController = true; return; }
      // Ha llegado una versión nueva: se recarga una vez para usarla
      if (reloading) return;
      reloading = true;
      save();
      location.reload();
    });
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
})();
