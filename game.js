'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#7986cb', // J - indigo
  '#ffb74d', // L - orange
];

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
];

const LINE_SCORES = [0, 100, 300, 500, 800];

function drawBlockRetro(context, x, y, colorIndex, size, alpha) {
  const color = SKINS.retro.colors[colorIndex];
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
  context.globalAlpha = 1;
}

function drawBlockNeon(context, x, y, colorIndex, size, alpha) {
  const color = SKINS.neon.colors[colorIndex];
  context.globalAlpha = alpha ?? 1;
  context.shadowBlur = 14;
  context.shadowColor = color;
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  context.shadowBlur = 0; // context state persists across calls, must not bleed into grid/other draws
  context.fillStyle = 'rgba(255,255,255,0.18)';
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
  context.globalAlpha = 1;
}

function drawBlockPastel(context, x, y, colorIndex, size, alpha) {
  const color = SKINS.pastel.colors[colorIndex];
  const radius = 6;
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = color;
  context.beginPath();
  context.roundRect(x * size + 1, y * size + 1, size - 2, size - 2, radius);
  context.fill();
  context.fillStyle = 'rgba(255,255,255,0.25)';
  context.beginPath();
  context.roundRect(x * size + 1, y * size + 1, size - 2, 4, [radius, radius, 0, 0]);
  context.fill();
  context.globalAlpha = 1;
}

function drawBlockPixel(context, x, y, colorIndex, size, alpha) {
  const color = SKINS.pixel.colors[colorIndex];
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  const half = (size - 2) / 2;
  context.fillStyle = 'rgba(0,0,0,0.18)';
  context.fillRect(x * size + 1, y * size + 1, half, half);
  context.fillRect(x * size + 1 + half, y * size + 1 + half, half, half);
  context.globalAlpha = 1;
}

const SKINS = {
  retro: {
    colors: COLORS,
    gridColor: '#22222e',
    background: '#1a1a25',
    drawBlock: drawBlockRetro,
  },
  neon: {
    colors: [null, '#00fff2', '#faff00', '#ff00e6', '#39ff14', '#ff2d2d', '#4d4dff', '#ff9d00'],
    gridColor: '#111118',
    background: '#000000',
    drawBlock: drawBlockNeon,
  },
  pastel: {
    colors: [null, '#a8dadc', '#ffe5b4', '#d5b8e0', '#b8e0c8', '#f4b8b8', '#b8c4e0', '#f4d8a8'],
    gridColor: '#3a3550',
    background: '#2b2733',
    drawBlock: drawBlockPastel,
  },
  pixel: {
    colors: COLORS,
    gridColor: '#22222e',
    background: '#1a1a25',
    drawBlock: drawBlockPixel,
  },
};

let currentSkin = 'retro';

function setSkin(name) {
  currentSkin = SKINS[name] ? name : 'retro';
  document.body.dataset.skin = currentSkin;
  try { localStorage.setItem('tetris.skin', currentSkin); } catch (e) {}
  if (next) drawNext();
}

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const skinSelect = document.getElementById('skin-select');

const pauseMenu = document.getElementById('pause-menu');
const startLevelSelect = document.getElementById('start-level-select');
const resumeBtn = document.getElementById('resume-btn');
const restartMenuBtn = document.getElementById('restart-menu-btn');
const toggleControlsBtn = document.getElementById('toggle-controls-btn');
const pauseControlsList = document.getElementById('pause-controls-list');

const gameoverExtra = document.getElementById('gameover-extra');
const newRecordMsg = document.getElementById('new-record-msg');
const playerNameInput = document.getElementById('player-name');
const saveScoreBtn = document.getElementById('save-score-btn');
const highscoreTable = document.getElementById('highscore-table');
const clearScoresBtn = document.getElementById('clear-scores-btn');
const startScreen = document.getElementById('start-screen');
const startHighscoreTable = document.getElementById('start-highscore-table');
const playBtn = document.getElementById('play-btn');

const HIGHSCORE_KEY = 'tetris.highscores';
const LAST_NAME_KEY = 'tetris.lastName';

let board, current, next, score, lines, level, startLevel, paused, gameOver, lastTime, dropAccum, dropInterval, animId, bag, combo, maxCombo, maxClear;

try {
  const storedLevel = localStorage.getItem('tetris.startLevel');
  if (storedLevel) startLevelSelect.value = storedLevel;
} catch (e) {}

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function refillBag() {
  bag = [1, 2, 3, 4, 5, 6, 7];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
}

function randomPiece() {
  if (!bag || bag.length === 0) refillBag();
  const type = bag.pop();
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = startLevel + Math.floor(lines / 10);
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    updateHUD();
  }
  return cleared;
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  merge();
  const cleared = clearLines();
  if (cleared > 0) {
    combo++;
    maxCombo = Math.max(maxCombo, combo);
    maxClear = Math.max(maxClear, cleared);
  } else {
    combo = 0;
  }
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  SKINS[currentSkin].drawBlock(context, x, y, colorIndex, size, alpha);
}

function drawGrid() {
  ctx.strokeStyle = SKINS[currentSkin].gridColor;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = SKINS[currentSkin].background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  nextCtx.fillStyle = SKINS[currentSkin].background;
  nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;

  let minR = shape.length, maxR = -1, minC = shape[0].length, maxC = -1;
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      if (shape[r][c]) {
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      }

  const pieceRows = maxR - minR + 1;
  const pieceCols = maxC - minC + 1;
  const offX = Math.floor((4 - pieceCols) / 2) - minC;
  const offY = Math.floor((4 - pieceRows) / 2) - minR;

  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      if (shape[r][c]) drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
}

function loadScores() {
  try {
    const raw = localStorage.getItem(HIGHSCORE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveScores(list) {
  try {
    localStorage.setItem(HIGHSCORE_KEY, JSON.stringify(list));
  } catch {
    // private browsing / storage disabled, ignore
  }
}

function loadLastName() {
  try {
    return localStorage.getItem(LAST_NAME_KEY) || 'Player';
  } catch {
    return 'Player';
  }
}

function saveLastName(name) {
  try {
    localStorage.setItem(LAST_NAME_KEY, name);
  } catch {
    // ignore
  }
}

function addScore(entry) {
  const list = loadScores();
  list.push(entry);
  list.sort((a, b) => b.score - a.score);
  const top5 = list.slice(0, 5);
  saveScores(top5);
  return top5;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function renderHighscores(tableEl, highlightEntry) {
  const list = loadScores();
  if (!list.length) {
    tableEl.innerHTML = '<tr><td colspan="5">Sin records</td></tr>';
    return;
  }
  const rows = list.map((s, i) => `
    <tr class="${highlightEntry && s.date === highlightEntry.date ? 'is-new' : ''}">
      <td>${i + 1}</td>
      <td>${escapeHtml(s.name)}</td>
      <td>${s.score.toLocaleString()}</td>
      <td>${s.lines}</td>
      <td>${s.maxCombo}</td>
    </tr>`).join('');
  tableEl.innerHTML = `<tr><th>#</th><th>Nombre</th><th>Puntos</th><th>Líneas</th><th>Combo</th></tr>${rows}`;
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.classList.remove('hidden');

  const scores = loadScores();
  const isNewRecord = scores.length < 5 || score > scores[scores.length - 1].score;
  newRecordMsg.textContent = isNewRecord ? '¡Nuevo récord!' : '';
  newRecordMsg.classList.toggle('hidden', !isNewRecord);
  playerNameInput.value = loadLastName();
  saveScoreBtn.disabled = false;
  gameoverExtra.classList.remove('hidden');
  renderHighscores(highscoreTable);
}

function togglePause() {
  if (gameOver || !startScreen.classList.contains('hidden')) return;
  paused = !paused;
  if (!paused) {
    pauseMenu.classList.add('hidden');
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    pauseMenu.classList.remove('hidden');
  }
}

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  draw();
  if (gameOver) return;
  animId = requestAnimationFrame(loop);
}

function init() {
  board = createBoard();
  bag = [];
  score = 0;
  lines = 0;
  startLevel = parseInt(startLevelSelect.value, 10) || 1;
  level = startLevel;
  paused = false;
  gameOver = false;
  dropInterval = Math.max(100, 1000 - (level - 1) * 90);
  dropAccum = 0;
  combo = 0;
  maxCombo = 0;
  maxClear = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  pauseMenu.classList.add('hidden');
  gameoverExtra.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP' || e.code === 'Escape') { togglePause(); return; }
  if (paused || gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

restartBtn.addEventListener('click', init);

resumeBtn.addEventListener('click', () => {
  togglePause();
  resumeBtn.blur();
});

restartMenuBtn.addEventListener('click', () => {
  init();
  restartMenuBtn.blur();
});

toggleControlsBtn.addEventListener('click', () => {
  pauseControlsList.classList.toggle('hidden');
  toggleControlsBtn.blur();
});

startLevelSelect.addEventListener('change', () => {
  try {
    localStorage.setItem('tetris.startLevel', startLevelSelect.value);
  } catch (e) {}
});

skinSelect.addEventListener('change', () => setSkin(skinSelect.value));

let savedSkin;
try { savedSkin = localStorage.getItem('tetris.skin'); } catch (e) {}
setSkin(savedSkin || 'retro');
skinSelect.value = currentSkin;

saveScoreBtn.addEventListener('click', () => {
  const name = (playerNameInput.value || '').trim().slice(0, 12) || 'Player';
  saveLastName(name);
  const entry = { name, score, lines, level, maxCombo, maxClear, date: new Date().toISOString() };
  addScore(entry);
  renderHighscores(highscoreTable, entry);
  renderHighscores(startHighscoreTable);
  saveScoreBtn.disabled = true;
});

clearScoresBtn.addEventListener('click', () => {
  if (!confirm('¿Borrar todos los records?')) return;
  saveScores([]);
  renderHighscores(highscoreTable);
  renderHighscores(startHighscoreTable);
});

playBtn.addEventListener('click', () => {
  startScreen.classList.add('hidden');
  init();
});

init();
paused = true;
cancelAnimationFrame(animId);
renderHighscores(startHighscoreTable);
startScreen.classList.remove('hidden');
