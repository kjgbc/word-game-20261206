// WORDFALL's rules: letter tiles rain into a 7-column well. The player types letters
// (or clicks tiles) to spell a word from the tiles on the board, then banks it with
// Enter. A banked word clears its tiles, the tiles above cascade down, and the score
// grows with letter values, word length and the streak of consecutive banked words.
// The well overflows when any column fills to the top: game over.
import {
  COLS, ROWS, FALL_SECONDS, HINTS, MIN_WORD, WILD_CHANCE, WORDS_PER_LEVEL,
  LETTER_POINTS, LETTER_WEIGHTS, dropInterval, lengthMultiplier, streakMultiplier,
} from './config.js';
import { WORD_LIST, WORD_SET } from './words.js';

const WORDS = WORD_LIST.split(' ');

export const EVENT_BANK = 1;
export const EVENT_INVALID = 2;
export const EVENT_LEVEL = 4;
export const EVENT_OVER = 8;
export const EVENT_HINT = 16;

const LETTER_ENTRIES = Object.entries(LETTER_WEIGHTS);
let nextTileId = 1;

function randomLetter(random) {
  if (random.next() < WILD_CHANCE) return { letter: '★', wild: true };
  return { letter: random.pickWeighted(LETTER_ENTRIES), wild: false };
}

export function createWorld(random) {
  const state = freshState();

  function freshState() {
    return {
      columns: Array.from({ length: COLS }, () => []),
      queue: [],
      tray: [],
      score: 0,
      level: 1,
      streak: 0,
      bestStreak: 0,
      wordsCleared: 0,
      longestWord: '',
      recentWords: [],
      hintsLeft: HINTS,
      dropTimer: dropInterval(1),
      dropProgress: 0,
      popups: [],
      banner: { text: '', kind: 'info', ttl: 0 },
      shake: 0,
      over: false,
    };
  }

  function reset() {
    const keep = state;
    Object.assign(state, freshState());
    state.queue = [randomLetter(random), randomLetter(random), randomLetter(random)];
    // Open with two tiles in every column so the first word is already there to find.
    for (let c = 0; c < COLS; c += 1) {
      for (let i = 0; i < 2; i += 1) spawnTile(c, true);
    }
    state.dropTimer = dropInterval(1);
    void keep;
  }

  function spawnTile(column, settled) {
    const stack = state.columns[column];
    if (stack.length >= ROWS) return null;
    const { letter, wild } = state.queue.shift();
    state.queue.push(randomLetter(random));
    const tile = { id: nextTileId += 1, letter, wild, row: stack.length, y: settled ? stack.length : ROWS + 0.6 };
    stack.push(tile);
    return tile;
  }

  /** The highest unclaimed tile carrying `letter`. A real tile is always preferred
   * over a wild star, so a star is never wasted on a letter the board already has. */
  function findTile(letter) {
    let best = null;
    let wild = null;
    for (let c = 0; c < COLS; c += 1) {
      for (const tile of state.columns[c]) {
        if (tile.claimed) continue;
        if (tile.wild) {
          if (wild === null || tile.row > wild.row) wild = tile;
        } else if (tile.letter === letter) {
          if (best === null || tile.row > best.row) best = tile;
        }
      }
    }
    return best ?? wild;
  }

  function typeLetter(letter) {
    if (state.over) return false;
    // A ★ clicked into the tray still needs a letter: the next typed letter fills it.
    const star = state.tray.find((entry) => entry.letter === '★');
    if (star) {
      star.letter = letter;
      return true;
    }
    const tile = findTile(letter);
    if (!tile) return false;
    tile.claimed = true;
    state.tray.push({ tileId: tile.id, letter: tile.wild ? letter : tile.letter, wild: tile.wild });
    return true;
  }

  function clickTile(column, row) {
    if (state.over) return false;
    const tile = state.columns[column]?.[row];
    if (!tile || tile.claimed) return false;
    tile.claimed = true;
    // Clicking a wild star adds it as the letter the player most needs: the first
    // letter of the longest word the board can still make is a good guess, but a
    // click with no tray yet simply banks it as a star the player replaces by typing.
    state.tray.push({ tileId: tile.id, letter: tile.wild ? '★' : tile.letter, wild: tile.wild });
    return true;
  }

  function removeLastTray() {
    const entry = state.tray.pop();
    if (!entry) return;
    unclaim(entry.tileId);
  }

  function clearTray() {
    for (const entry of state.tray) unclaim(entry.tileId);
    state.tray.length = 0;
  }

  function unclaim(tileId) {
    for (let c = 0; c < COLS; c += 1) {
      for (const tile of state.columns[c]) {
        if (tile.id === tileId) tile.claimed = false;
      }
    }
  }

  function trayWord() {
    return state.tray.map((e) => e.letter).join('');
  }

  function wordScore(word) {
    let points = 0;
    for (const ch of word) points += LETTER_POINTS[ch] ?? 1;
    return Math.round(points * lengthMultiplier(word.length) * streakMultiplier(state.streak + 1));
  }

  function submitWord() {
    const word = trayWord();
    if (state.over) return 0;
    if (word.includes('★') || word.length < MIN_WORD) {
      state.banner = { text: word.length < MIN_WORD ? 'Too short — spell at least 3 letters.' : 'A ★ still needs a letter: type one over it.', kind: 'bad', ttl: 1.6 };
      state.shake = 0.35;
      return EVENT_INVALID;
    }
    if (!WORD_SET.has(word.toLowerCase())) {
      state.banner = { text: `"${word.toUpperCase()}" is not in the word list.`, kind: 'bad', ttl: 1.6 };
      state.shake = 0.35;
      state.streak = 0;
      return EVENT_INVALID;
    }
    const points = wordScore(word);
    state.score += points;
    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    state.wordsCleared += 1;
    if (word.length > state.longestWord.length) state.longestWord = word;
    state.recentWords.unshift({ word: word.toUpperCase(), points });
    state.recentWords.length = Math.min(5, state.recentWords.length);
    const claimed = new Set(state.tray.map((e) => e.tileId));
    state.tray.length = 0;
    let cleared = 0;
    for (let c = 0; c < COLS; c += 1) {
      const stack = state.columns[c];
      const kept = stack.filter((tile) => !claimed.has(tile.id));
      cleared += stack.length - kept.length;
      state.columns[c] = kept;
      kept.forEach((tile, index) => { tile.row = index; });
    }
    state.popups.push({ text: `+${points}`, color: '#ffd23f', ttl: 1.2 });
    state.banner = { text: `"${word.toUpperCase()}" banked! +${points} points.`, kind: 'good', ttl: 1.6 };
    let events = EVENT_BANK;
    if (state.wordsCleared % WORDS_PER_LEVEL === 0) {
      state.level += 1;
      state.banner = { text: `LEVEL ${state.level} — the rain falls faster!`, kind: 'good', ttl: 2 };
      events |= EVENT_LEVEL;
    }
    void cleared;
    return events;
  }

  /** Longest word the tiles on the board can still spell (wild stars fill any letter). */
  function findHintWord() {
    const counts = {};
    let wilds = 0;
    for (let c = 0; c < COLS; c += 1) {
      for (const tile of state.columns[c]) {
        if (tile.claimed) continue;
        if (tile.wild) wilds += 1;
        else counts[tile.letter] = (counts[tile.letter] ?? 0) + 1;
      }
    }
    let best = null;
    let bestPoints = 0;
    for (const raw of WORDS) {
      const word = raw.toUpperCase();
      if (best && word.length < best.length) continue;
      const need = {};
      let missing = 0;
      for (const ch of word) {
        need[ch] = (need[ch] ?? 0) + 1;
        if (need[ch] > (counts[ch] ?? 0)) missing += 1;
      }
      if (missing > wilds) continue;
      let points = 0;
      for (const ch of word) points += LETTER_POINTS[ch] ?? 1;
      if (!best || word.length > best.length || (word.length === best.length && points > bestPoints)) {
        best = word;
        bestPoints = points;
      }
    }
    return best;
  }

  function useHint() {
    if (state.over || state.hintsLeft <= 0) return 0;
    const word = findHintWord();
    if (!word) {
      state.banner = { text: 'No word can be spelled from these tiles yet.', kind: 'info', ttl: 1.6 };
      return 0;
    }
    clearTray();
    for (const ch of word) typeLetter(ch);
    state.hintsLeft -= 1;
    state.banner = { text: `Hint: "${word}" is on the board — press Enter to bank it.`, kind: 'good', ttl: 2.2 };
    return EVENT_HINT;
  }

  function dropOneTile() {
    const open = [];
    for (let c = 0; c < COLS; c += 1) if (state.columns[c].length < ROWS) open.push(c);
    if (open.length === 0) {
      state.over = true;
      return EVENT_OVER;
    }
    spawnTile(open[random.int(open.length)], false);
    return 0;
  }

  function step(dt) {
    if (state.over) return 0;
    let events = 0;
    state.dropTimer -= dt;
    if (state.dropTimer <= 0) {
      events |= dropOneTile();
      state.dropTimer += dropInterval(state.level);
      if (state.over) return events | EVENT_OVER;
    }
    // Tiles fall toward their settled row; tiles above a cleared one cascade down.
    const fallSpeed = (ROWS + 1) / FALL_SECONDS;
    for (let c = 0; c < COLS; c += 1) {
      for (const tile of state.columns[c]) {
        if (tile.y > tile.row) {
          tile.y = Math.max(tile.row, tile.y - fallSpeed * dt);
          if (tile.y === tile.row && state.columns[c].length >= ROWS) {
            state.over = true;
            events |= EVENT_OVER;
          }
        }
      }
    }
    if (state.banner.ttl > 0) state.banner.ttl -= dt;
    if (state.shake > 0) state.shake -= dt;
    state.dropProgress = Math.min(1, Math.max(0, 1 - state.dropTimer / dropInterval(state.level)));
    for (const popup of state.popups) popup.ttl -= dt;
    state.popups = state.popups.filter((p) => p.ttl > 0);
    return events;
  }

  return {
    state,
    reset,
    step,
    typeLetter,
    clickTile,
    removeLastTray,
    clearTray,
    submitWord,
    useHint,
    findHintWord,
    trayWord,
  };
}
