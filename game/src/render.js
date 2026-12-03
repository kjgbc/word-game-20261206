// Everything the player sees: the well, the falling tiles, the spell tray, the side
// panels, and the title / pause / results screens. All drawing is on one canvas,
// so the screenshots show exactly what a player sees.
import { COLS, ROWS, DANGER_HEIGHT, LETTER_POINTS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const W = 1280;
const H = 720;
const TILE = 62;
const GAP = 8;
const BOARD_X = 320;
const BOARD_Y = 76;
const BOARD_W = COLS * TILE + (COLS - 1) * GAP;
const BOARD_H = ROWS * TILE + (ROWS - 1) * GAP;
const TRAY_Y = 648;
const TRAY_TILE = 54;

const INK = '#eef1ff';
const MUTED = '#9aa5c9';
const GOLD = '#ffd23f';
const GOOD = '#4ade80';
const BAD = '#f87171';
const PANEL = '#1b2342';
const PANEL_LINE = '#2c3763';

function tileColor(points) {
  if (points >= 8) return '#c084fc';
  if (points >= 5) return '#fb923c';
  if (points >= 4) return '#facc15';
  if (points >= 3) return '#4ade80';
  if (points >= 2) return '#38bdf8';
  return '#e2e8f0';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function boardGeometry() {
  return { x: BOARD_X, y: BOARD_Y, tile: TILE, gap: GAP, cols: COLS, rows: ROWS };
}

export function tileAt(px, py) {
  const gx = px - BOARD_X;
  const gy = py - BOARD_Y;
  if (gx < 0 || gy < 0 || gx >= BOARD_W || gy >= BOARD_H) return null;
  const col = Math.floor(gx / (TILE + GAP));
  const rowFromTop = Math.floor(gy / (TILE + GAP));
  if (col >= COLS || rowFromTop >= ROWS) return null;
  const inTileX = gx - col * (TILE + GAP);
  const inTileY = gy - rowFromTop * (TILE + GAP);
  if (inTileX > TILE || inTileY > TILE) return null;
  return { col, row: ROWS - 1 - rowFromTop };
}

export function trayTileRects(count) {
  const total = count * TRAY_TILE + (count - 1) * 8;
  const startX = BOARD_X + (BOARD_W - total) / 2;
  const rects = [];
  for (let i = 0; i < count; i += 1) {
    rects.push({ x: startX + i * (TRAY_TILE + 8), y: TRAY_Y, w: TRAY_TILE, h: TRAY_TILE });
  }
  return rects;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function text(str, x, y, size, color, align = 'left', weight = 700) {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PANEL;
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = PANEL_LINE;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function button(rect, label, sub, enabled = true) {
    ctx.fillStyle = enabled ? '#2b3a6e' : '#232c4d';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fill();
    ctx.strokeStyle = enabled ? '#4a5aa0' : '#333d63';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(label, rect.x + rect.w / 2, rect.y + rect.h / 2 - (sub ? 8 : 0), 17, enabled ? INK : MUTED, 'center');
    if (sub) text(sub, rect.x + rect.w / 2, rect.y + rect.h / 2 + 14, 12, MUTED, 'center', 500);
  }

  function drawTile(x, y, size, letter, wild, claimed, falling) {
    const points = wild ? 0 : LETTER_POINTS[letter] ?? 1;
    ctx.globalAlpha = claimed ? 0.45 : 1;
    ctx.fillStyle = wild ? GOLD : '#f8fafc';
    roundRect(ctx, x, y, size, size, 9);
    ctx.fill();
    ctx.strokeStyle = claimed ? GOLD : '#94a3b8';
    ctx.lineWidth = claimed ? 3 : 1.5;
    ctx.stroke();
    ctx.fillStyle = wild ? '#7c2d12' : '#1e293b';
    ctx.font = `800 ${Math.round(size * 0.52)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, x + size / 2, y + size / 2 + 1);
    if (!wild) {
      ctx.fillStyle = '#64748b';
      ctx.font = `700 ${Math.round(size * 0.2)}px system-ui, sans-serif`;
      ctx.textAlign = 'right';
      ctx.fillText(String(points), x + size - 7, y + size - 10);
    }
    ctx.globalAlpha = 1;
    void falling;
  }

  function drawBoard(state, now) {
    // Well.
    ctx.fillStyle = '#161d38';
    roundRect(ctx, BOARD_X - 12, BOARD_Y - 12, BOARD_W + 24, BOARD_H + 24, 14);
    ctx.fill();
    ctx.strokeStyle = PANEL_LINE;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Danger glow on columns about to overflow.
    for (let c = 0; c < COLS; c += 1) {
      const height = state.columns[c].length;
      if (height >= DANGER_HEIGHT) {
        const pulse = 0.25 + 0.15 * Math.sin(now / 180);
        ctx.fillStyle = `rgba(248, 113, 113, ${pulse})`;
        const x = BOARD_X + c * (TILE + GAP);
        roundRect(ctx, x, BOARD_Y, TILE, BOARD_H, 8);
        ctx.fill();
      }
    }
    // Grid cells.
    for (let c = 0; c < COLS; c += 1) {
      for (let r = 0; r < ROWS; r += 1) {
        const x = BOARD_X + c * (TILE + GAP);
        const y = BOARD_Y + (ROWS - 1 - r) * (TILE + GAP);
        ctx.fillStyle = '#20294d';
        roundRect(ctx, x, y, TILE, TILE, 8);
        ctx.fill();
      }
    }
    // Tiles, bottom-up; y is the animated row position (0 = bottom row). Clipped to
    // the well so a tile slides in from the top edge instead of floating above it.
    ctx.save();
    ctx.beginPath();
    ctx.rect(BOARD_X - 12, BOARD_Y - 12, BOARD_W + 24, BOARD_H + 24);
    ctx.clip();
    for (let c = 0; c < COLS; c += 1) {
      for (const tile of state.columns[c]) {
        const x = BOARD_X + c * (TILE + GAP);
        const y = BOARD_Y + (ROWS - 1 - tile.y) * (TILE + GAP);
        drawTile(x, y, TILE, tile.letter, tile.wild, Boolean(tile.claimed), tile.y > tile.row);
      }
    }
    ctx.restore();
  }

  function drawTray(state, now) {
    const shake = state.shake > 0 ? Math.sin(now / 30) * 5 * state.shake : 0;
    ctx.save();
    ctx.translate(shake, 0);
    const rects = trayTileRects(Math.max(state.tray.length, 1));
    if (state.tray.length === 0) {
      ctx.fillStyle = MUTED;
      ctx.font = '500 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Type letters or click tiles to spell a word — Enter banks it', BOARD_X + BOARD_W / 2, TRAY_Y + TRAY_TILE / 2);
    } else {
      state.tray.forEach((entry, i) => {
        const rect = rects[i];
        drawTile(rect.x, rect.y, TRAY_TILE, entry.letter, entry.wild, false, false);
      });
    }
    ctx.restore();
    // Submit / clear buttons beside the tray.
    const submitRect = { x: BOARD_X + BOARD_W + 14, y: TRAY_Y, w: 96, h: TRAY_TILE };
    const clearRect = { x: BOARD_X - 110, y: TRAY_Y, w: 96, h: TRAY_TILE };
    button(submitRect, 'BANK ⏎', '', state.tray.length > 0);
    button(clearRect, 'CLEAR', 'Esc', state.tray.length > 0);
    return { submitRect, clearRect };
  }

  function drawSidePanels(state, best, soundOn) {
    // Left panel: score and status.
    text('WORDFALL', 28, 40, 30, GOLD, 'left', 900);
    text('the letter cascade', 28, 66, 14, MUTED, 'left', 500);
    text('SCORE', 28, 108, 13, MUTED);
    text(String(state.score), 28, 140, 40, INK, 'left', 900);
    text(`Best  ${Math.max(best, state.score)}`, 28, 172, 15, MUTED, 'left', 500);
    text(`LEVEL ${state.level}`, 28, 212, 20, INK);
    text(`Words banked  ${state.wordsCleared}`, 28, 242, 16, MUTED, 'left', 500);
    text(`Streak  🔥 ${state.streak}  (best ${state.bestStreak})`, 28, 268, 16, MUTED, 'left', 500);
    text('NEXT LETTERS', 28, 312, 13, MUTED);
    state.queue.forEach((item, i) => {
      drawTile(28 + i * 52, 330, 44, item.letter, item.wild, false, false);
    });
    text(`Hints left  ★ ${state.hintsLeft}`, 28, 404, 16, MUTED, 'left', 500);
    const hintRect = { x: 28, y: 428, w: 240, h: 52 };
    const soundRect = { x: 28, y: 490, w: 116, h: 44 };
    const pauseRect = { x: 152, y: 490, w: 116, h: 44 };
    button(hintRect, 'HINT  (H)', state.hintsLeft > 0 ? 'show a word on the board' : 'no hints left', state.hintsLeft > 0);
    button(soundRect, soundOn ? '🔊 SOUND' : '🔇 SOUND', 'M');
    button(pauseRect, '⏸ PAUSE', 'P');
    // Drop progress: how soon the next tile falls.
    text('NEXT TILE', 28, 566, 13, MUTED);
    ctx.fillStyle = '#20294d';
    roundRect(ctx, 28, 578, 240, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    roundRect(ctx, 28, 578, 240 * state.dropProgress, 10, 5);
    ctx.fill();

    // Right panel: how to play + recent words.
    panel(846, 76, 406, 300);
    text('HOW TO PLAY', 868, 102, 16, GOLD);
    const rules = [
      'Letters rain into the well.',
      'Type letters — or click tiles —',
      'to spell a word from the board.',
      'Enter banks it: its tiles vanish,',
      'the tiles above cascade down.',
      '',
      'Longer words and rare letters',
      'score more. Bank words in a row',
      'to grow your streak multiplier.',
      'A ★ is wild: it takes any letter.',
      '',
      'If any column fills to the top,',
      'the well overflows. Game over.',
    ];
    rules.forEach((line, i) => text(line, 868, 130 + i * 19, 14.5, INK, 'left', 500));
    panel(846, 392, 406, 236);
    text('RECENT WORDS', 868, 418, 16, GOLD);
    if (state.recentWords.length === 0) {
      text('No words banked yet.', 868, 452, 15, MUTED, 'left', 500);
    } else {
      state.recentWords.forEach((item, i) => {
        text(item.word, 868, 452 + i * 30, 18, INK);
        text(`+${item.points}`, 1224, 452 + i * 30, 18, GOLD, 'right');
      });
    }
    text('Longest word: ' + (state.longestWord ? state.longestWord.toUpperCase() : '—'), 868, 606, 15, MUTED, 'left', 500);
    return { hintRect, soundRect, pauseRect };
  }

  function drawBanner(state) {
    if (state.banner.ttl <= 0 || !state.banner.text) return;
    const alpha = Math.min(1, state.banner.ttl / 0.4);
    ctx.globalAlpha = alpha;
    ctx.font = '700 19px system-ui, sans-serif';
    const width = ctx.measureText(state.banner.text).width + 36;
    const x = BOARD_X + BOARD_W / 2 - width / 2;
    ctx.fillStyle = state.banner.kind === 'good' ? '#14532d' : state.banner.kind === 'bad' ? '#7f1d1d' : '#1e3a5f';
    roundRect(ctx, x, 14, width, 42, 21);
    ctx.fill();
    ctx.strokeStyle = state.banner.kind === 'good' ? GOOD : state.banner.kind === 'bad' ? BAD : '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(state.banner.text, BOARD_X + BOARD_W / 2, 36, 17, INK, 'center');
    ctx.globalAlpha = 1;
  }

  function drawPopups(state) {
    for (const popup of state.popups) {
      const alpha = Math.min(1, popup.ttl / 0.5);
      ctx.globalAlpha = alpha;
      text(popup.text, BOARD_X + BOARD_W / 2, BOARD_Y + BOARD_H / 2 - (1.2 - popup.ttl) * 46, 34, popup.color, 'center', 900);
    }
    ctx.globalAlpha = 1;
  }

  function overlayCard(x, y, w, h) {
    ctx.fillStyle = 'rgba(10, 13, 28, 0.82)';
    ctx.fillRect(0, 0, W, H);
    panel(x, y, w, h);
  }

  function drawTitle(state, best) {
    drawBoard(state, performance.now());
    overlayCard(290, 96, 700, 528);
    text('WORDFALL', 640, 168, 64, GOLD, 'center', 900);
    text('the letter cascade', 640, 212, 20, MUTED, 'center', 500);
    text('Letters rain into the well. Spell words from the falling tiles', 640, 268, 19, INK, 'center', 600);
    text('before any column fills to the top — and bank them for points.', 640, 294, 19, INK, 'center', 600);
    text('Type letters or click tiles  •  Enter banks a word  •  H hints  •  M sound', 640, 344, 17, MUTED, 'center', 500);
    text('Longer words, rare letters and streaks multiply your score.', 640, 372, 17, MUTED, 'center', 500);
    text('A ★ tile is wild — it takes any letter you type.', 640, 400, 17, MUTED, 'center', 500);
    const startRect = { x: 490, y: 448, w: 300, h: 64 };
    button(startRect, '▶  START PLAYING', 'or press Enter');
    if (best > 0) text(`Best score: ${best}`, 640, 548, 18, GOLD, 'center');
    text('A complete word game — no network, no setup, just letters.', 640, 588, 14, MUTED, 'center', 500);
    return { startRect };
  }

  function drawPaused() {
    overlayCard(440, 250, 400, 200);
    text('PAUSED', 640, 310, 40, INK, 'center', 900);
    text('Press P or click to keep playing.', 640, 360, 17, MUTED, 'center', 500);
    text('Your words are safe in the well.', 640, 392, 15, MUTED, 'center', 500);
    return { resumeRect: { x: 440, y: 250, w: 400, h: 200 } };
  }

  function drawOver(state, best) {
    overlayCard(340, 110, 600, 500);
    text('THE WELL OVERFLOWED!', 640, 168, 38, BAD, 'center', 900);
    text('A column filled to the top.', 640, 204, 18, MUTED, 'center', 500);
    text('SCORE', 640, 258, 14, MUTED, 'center');
    text(String(state.score), 640, 300, 56, GOLD, 'center', 900);
    if (state.score >= best && state.score > 0) text('★ New best score! ★', 640, 344, 18, GOOD, 'center');
    else text(`Best score: ${best}`, 640, 344, 17, MUTED, 'center');
    const rows = [
      ['Words banked', String(state.wordsCleared)],
      ['Longest word', state.longestWord ? state.longestWord.toUpperCase() : '—'],
      ['Best streak', `🔥 ${state.bestStreak}`],
      ['Level reached', String(state.level)],
    ];
    rows.forEach(([label, value], i) => {
      const y = 392 + i * 32;
      text(label, 480, y, 17, MUTED, 'left', 500);
      text(value, 800, y, 17, INK, 'right');
    });
    const againRect = { x: 490, y: 528, w: 300, h: 56 };
    button(againRect, '↻  PLAY AGAIN', 'or press Enter');
    return { againRect };
  }

  function draw(state, screen, best, soundOn, now) {
    ctx.fillStyle = '#12172b';
    ctx.fillRect(0, 0, W, H);
    // Faint falling-letter wallpaper behind everything.
    ctx.fillStyle = 'rgba(148, 163, 184, 0.05)';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const wallpaper = 'WORDFALLQZXJKVB';
    for (let i = 0; i < 14; i += 1) {
      const x = 30 + i * 92;
      const y = ((now / 40 + i * 97) % 760) - 20;
      ctx.fillText(wallpaper[(i * 3) % wallpaper.length], x, y);
    }
    let rects = {};
    if (screen === SCREEN_TITLE) {
      rects = drawTitle(state, best);
    } else {
      drawBoard(state, now);
      drawBanner(state);
      drawPopups(state);
      const trayRects = drawTray(state, now);
      const sideRects = drawSidePanels(state, best, soundOn);
      rects = { ...trayRects, ...sideRects };
      if (screen === SCREEN_PAUSED) rects = { ...rects, ...drawPaused() };
      if (screen === SCREEN_OVER) rects = { ...rects, ...drawOver(state, best) };
    }
    return rects;
  }

  return { draw };
}
