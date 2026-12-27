# EMS Quiz

Local-first quiz system for the Prof. Bartholomeusz Memorial Trophy Mathematics Quiz Competition.

## Run it

Needs [Node.js](https://nodejs.org) 22.12 or newer. Only `npm install` uses the internet, once.

```
npm install
npm run event
```

1. Open <http://localhost:5173/control> on the laptop screen.
2. Press **Open stage window**, drag that window to the projector, and press F11.
3. Set the displays to **Extend**, not Duplicate.

Use the same browser profile for both windows, and always `localhost` rather than `127.0.0.1`:
saved scores belong to that exact address. Don't use a private window, which forgets them when closed.

| Command | Use |
| --- | --- |
| `npm run event` | Build and serve the finished app. Use this on the day. |
| `npm run dev` | Development, with live reload |
| `npm test` | Engine tests |
| `npm run placeholders` | Create stand-ins for images that don't exist yet. Never overwrites a file. |

## Add real questions

Copy the images over the placeholders in `public/questions/r1/`, keeping the names. For new questions,
also add an entry to `src/data/manifest.json`. Then restart `npm run event`, because images are copied
at build time, and check that the console's image check lists nothing as missing or placeholder.

## Structure

```
public/questions/r1|r2|r3/   Question images, named by id
scripts/make-placeholders.mjs
src/
  data/manifest.json         Question id -> round, image, optional answer image and meta
  engine/                    Pure game logic. No React, no browser storage.
    types.ts                 State, actions, log
    reducer.ts               Every state transition
    session.ts               Append-only log, undo, replay
    timer.ts                 Countdown maths, derived from timerEndsAt
    sync.ts                  SyncAdapter: BroadcastChannel, or storage events as fallback
  store/                     Connects the engine to the browser
    controlStore.ts          Owns the game: dispatch, undo, save, broadcast
    stageStore.ts            Read-only mirror
    persistence.ts, export.ts, describe.ts
  questions/                 Manifest validation, preloading, image check
  components/                Shared by both views
  views/control/, views/stage/
tests/engine.test.ts
```

## How it behaves

- `/control` is the only writer. It sends the whole state on every change; `/stage` only displays it.
- Only one console can be live. A second one offers to take over.
- State is a replay of the log. Undo appends an `UNDO` entry and replays without the undone one.
- Undo covers scoring only. Timer and show/hide have their own buttons, so fixing a score never
  moves the clock or changes the projector.

## Adding a round

Round rules go in `src/engine/` as pure functions: add the round's actions to `GameAction`, handle them
in `reduce`, and list the scoring ones in `UNDOABLE` in `session.ts`. For Round 4, add `4` to `ROUND_IDS`.
