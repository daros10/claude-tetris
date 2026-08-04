# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

Classic Tetris implemented in vanilla JavaScript with HTML5 Canvas and CSS. No dependencies, no build process, no package manager — just three files (`index.html`, `style.css`, `game.js`).

## Running the game

Open `index.html` directly in a browser, or serve it locally:

```bash
python3 -m http.server 8000
# or
npx serve .
```

There is no build, lint, or test tooling in this repo — changes to `game.js`/`style.css`/`index.html` take effect on browser refresh.

## Architecture

All game logic lives in `game.js` (~300 lines, single file, no modules). Key pieces:

- **Board model**: `board` is a `ROWS × COLS` matrix (20×10). Each cell is `0` (empty) or an integer 1–7 identifying the piece color (indexes into `COLORS`).
- **Pieces**: `PIECES` defines the 7 tetrominoes as square matrices. `current` and `next` are piece instances (`{ type, shape, x, y }`) produced by `randomPiece()`. Rotation is done by `rotateCW()` (transpose + reverse rows), applied via `tryRotate()`, which attempts wall kicks at offsets `[0, -1, 1, -2, 2]` before giving up on a rotation.
- **Collision**: `collide(shape, ox, oy)` is the single source of truth for whether a shape at a given offset overlaps the board edges or locked cells. Movement, rotation, spawning, and ghost-piece projection all route through it.
- **Game loop**: `loop(ts)` runs via `requestAnimationFrame`, accumulating elapsed time in `dropAccum` and advancing the piece down one row once `dropAccum >= dropInterval`. `draw()` is called every frame (grid → locked board → ghost piece → current piece, in that order).
- **Locking/scoring flow**: `lockPiece()` → `merge()` (writes the current piece into `board`) → `clearLines()` (scans bottom-up, splices full rows, unshifts empty ones, updates score/level/dropInterval) → `spawn()` (promotes `next` to `current`, generates a new `next`, and calls `endGame()` if the new piece immediately collides).
- **Scoring**: `LINE_SCORES = [0, 100, 300, 500, 800]` multiplied by `level`; hard drop adds 2 points per cell dropped, soft drop adds 1 point per row. Level increases every 10 cleared lines; `dropInterval = max(100, 1000 - (level-1)*90)` ms.
- **Ghost piece**: `ghostY()` projects `current` straight down until it would collide, and `draw()` renders that projection at `globalAlpha = 0.2`.
- **Rendering**: `ctx`/`canvas` (id `board`, 300×600, `BLOCK = 30`) render the main board; `nextCtx`/`nextCanvas` (id `next-canvas`) render the next-piece preview via `drawNext()`.
- **Input**: a single `keydown` listener dispatches on `e.code` (arrows for move/soft-drop, `ArrowUp`/`KeyX` for rotate, `Space` for hard drop, `KeyP` for pause). Input is ignored while `paused` or `gameOver`.
- **Overlay**: one `#overlay` DOM element is reused for both PAUSA and GAME OVER states (toggled via `togglePause()` / `endGame()`); the restart button calls `init()` to fully reset all game state.

### Tunable constants (top of `game.js`)

`COLS`, `ROWS`, `BLOCK`, `COLORS`, `LINE_SCORES`, `dropInterval`. If `COLS`, `ROWS`, or `BLOCK` change, update the `width`/`height` attributes of `<canvas id="board">` in `index.html` to match (`COLS × BLOCK` and `ROWS × BLOCK`).
