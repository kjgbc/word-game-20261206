// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the falling pattern. ?shot=start|play|mid|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BANK, EVENT_HINT, EVENT_INVALID, EVENT_LEVEL, EVENT_OVER } from './world.js';
import {
  ACTION_BACKSPACE, ACTION_CLEAR, ACTION_CONFIRM, ACTION_HINT, ACTION_PAUSE,
  ACTION_RESTART, ACTION_SOUND, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import {
  createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
  tileAt, trayTileRects,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, false, performance.now());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let rects = {};

  // Exposed for the drive test: the live state, the screen, and a way to read it.
  window.__wordfall = {
    state: world.state,
    screen: () => screen,
    best: () => best,
  };

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Type letters to spell words from the falling tiles.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function bankWord() {
    const events = world.submitWord();
    if (events & EVENT_BANK) audio.bank();
    if (events & EVENT_LEVEL) audio.level();
    if (events & EVENT_INVALID) audio.invalid();
    return events;
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      if (screen === SCREEN_TITLE) {
        if (rects.startRect && inside(click, rects.startRect)) startGame();
        continue;
      }
      if (screen === SCREEN_OVER) {
        if (rects.againRect && inside(click, rects.againRect)) startGame();
        continue;
      }
      if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
        continue;
      }
      if (screen !== SCREEN_PLAY) continue;
      if (rects.hintRect && inside(click, rects.hintRect)) {
        if (world.useHint() !== 0) audio.type();
        continue;
      }
      if (rects.soundRect && inside(click, rects.soundRect)) {
        audio.toggle();
        continue;
      }
      if (rects.pauseRect && inside(click, rects.pauseRect)) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
        continue;
      }
      if (rects.submitRect && inside(click, rects.submitRect)) {
        bankWord();
        continue;
      }
      if (rects.clearRect && inside(click, rects.clearRect)) {
        world.clearTray();
        continue;
      }
      // Clicking a letter in the tray takes it back off.
      const trayRects = trayTileRects(world.state.tray.length);
      let hitTray = false;
      for (let i = trayRects.length - 1; i >= 0; i -= 1) {
        if (inside(click, trayRects[i])) {
          const entry = world.state.tray[i];
          world.state.tray.splice(i, 1);
          for (let c = 0; c < world.state.columns.length; c += 1) {
            for (const tile of world.state.columns[c]) {
              if (tile.id === entry.tileId) tile.claimed = false;
            }
          }
          hitTray = true;
          break;
        }
      }
      if (hitTray) continue;
      // Otherwise a click on a board tile adds it to the tray.
      const pos = tileAt(click.x, click.y);
      if (pos && world.clickTile(pos.col, pos.row)) audio.type();
    }
  }

  function inside(point, rect) {
    return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
  }

  function handleActions() {
    const actions = input.takeActions();
    const typed = input.takeTyped();
    if (typed && screen === SCREEN_PLAY) {
      for (const ch of typed) if (world.typeLetter(ch)) audio.type();
    }
    if (actions & ACTION_SOUND) audio.toggle();
    if (actions & ACTION_HINT && screen === SCREEN_PLAY) {
      if (world.useHint() !== 0) audio.type();
    }
    if (actions & ACTION_BACKSPACE && screen === SCREEN_PLAY) world.removeLastTray();
    if (actions & ACTION_CLEAR && screen === SCREEN_PLAY) world.clearTray();
    if (actions & ACTION_RESTART && screen === SCREEN_OVER) startGame();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PLAY) bankWord();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP);
    if (events & EVENT_OVER) {
      audio.over();
      endGame();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleClicks();
    handleActions();
    while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
      step();
      accumulator -= STEP;
      if (screen !== SCREEN_TITLE && screen !== SCREEN_PLAY) break;
    }
    if (screen !== SCREEN_TITLE && screen !== SCREEN_PLAY) accumulator = 0;
    rects = renderer.draw(world.state, screen, best, audio.enabled, now);
  }

  // Leaving the tab pauses a running game rather than letting tiles fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Wordfall. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
