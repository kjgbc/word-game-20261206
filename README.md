# Wordfall — the letter cascade

A complete, original word game for the make.fun bounty
**“Build a Word Game People Want to Play”**
(`u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01`). It runs in a
desktop browser from static files, with no network request and no build step.

## How to play

Serve `game/` with any static server (or open `game/index.html` directly) and
play with the keyboard or the mouse:

- **Type letters** (or **click tiles**) to spell a word from the tiles on the
  board — each letter you type claims a tile carrying it
- **Enter** banks the word: its tiles vanish and the tiles above cascade down
- **Backspace** takes a letter back, **Esc** clears the word
- **H** asks for a hint (3 per game), **P** pauses, **M** toggles sound,
  **R** restarts from the results screen
- Or click the on-screen **BANK**, **CLEAR**, **HINT**, **PAUSE** and
  **SOUND** buttons

Or run the included dev server: `node serve.ts`, then open
http://localhost:8080.

## The game

- **The twist: letters rain into a well.** A new tile falls into a random
  column every second or so, and the rain falls faster as you level up. You
  are not racing a clock — you are racing the pile. Spell words from the
  falling tiles before any column fills to the top and the well overflows.
- **Banking words clears tiles**, and the tiles above cascade down, so a long
  word can rescue a column that is about to overflow.
- **Scoring with teeth**: Scrabble-style letter values, a multiplier for word
  length, and a streak multiplier that grows with every consecutive banked
  word (up to ×3). A miss breaks the streak.
- **Wild ★ tiles** rain down rarely: a star takes any letter you type, so it
  can finish a word nothing else on the board can spell.
- **Hints**: stuck? H shows the longest word the board can still spell and
  fills it into your tray — you still press Enter to bank it.
- **4,200-word dictionary** of common English words, embedded offline; a
  **next-letters preview** shows the three tiles about to fall; a danger glow
  warns when a column is one or two tiles from overflowing.
- **Levels**: every 5 banked words the rain falls faster. **Results screen**
  with score, words banked, longest word, best streak and level reached (best
  score is saved in the browser).
- **Optional sound** (off by default): typing blips, a banked-word chime and a
  level fanfare, all synthesized with WebAudio — press M or the speaker button.
- **Screenshots** in `screenshots/` are real renders of this code, taken in a
  headless desktop browser (`tools/shots.mjs`, one per `?shot=` scene).

## The wordplay at its heart

Most word games hand you a fixed rack and ask for the best word in it.
Wordfall hands you a board that will not sit still: every tile you do not use
is a tile closer to the top of the well, so the question is never just “what
is the best word here?” but “which word saves which column, right now?” A
short word that clears a tall column beats a long word that clears a safe one,
and a wild star is worth more as a rescue than as points. That tension — spell
well, or spell urgently — is the whole game.

## Layout

- `main.ts` — the entry program (Node 22): copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json` with the kit library.
- `vendor/makefun-game.ts` — the make.fun kit library, copied unchanged.
- `game/` — the playable game: `index.html` plus ES modules under `game/src/`
  (`config`, `words`, `random`, `world`, `input`, `audio`, `render`, `shots`,
  `main`).
- `screenshots/` — 4 real renders: title, early play, busy mid-game, results.
- `transcripts/` — the record of the agent session that built this entry.
- `tools/` — word-list generator, screenshot and interactive drive-test
  scripts (Playwright).

## Originality

Every name, rule, colour, sound and line of code is original, made for this
entry. The dictionary is the public google-10000-english frequency list,
filtered to common words of 3–8 letters with vulgar words removed. No assets
are copied from any commercial game.

## License

MIT — see `LICENSE`.
