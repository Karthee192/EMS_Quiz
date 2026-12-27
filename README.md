# EMS Quiz

Local-first quiz system for the Prof. Bartholomeusz Memorial Trophy Mathematics Quiz Competition.

## Run it

Needs [Node.js](https://nodejs.org) 22.12 or newer. Only `npm install` uses the internet, once.

```
git clone <repository address>
cd ems-quiz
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
| `npm run placeholders` | Create stand-ins for question images that don't exist yet. Runs by itself before `dev` and `event`, and never overwrites a file. |

## Reference image

Save it as `public/questions/REF.png`, ideally 1920 x 1080. To use another name or format, change
`referenceImagePath` in `src/data/manifest.json`. Until the file exists, the stage shows a title card.

## Add real questions

**Question and answer images are never committed.** Git ignores everything in `public/questions/r1`,
`r2` and `r3`, so the questions can't leak through the repository. Copy them to the event laptop by hand.

Copy the images over the placeholders in `public/questions/r1/`, keeping the names. For new questions,
also add an entry to `src/data/manifest.json`. Then restart `npm run event`, because images are copied
at build time, and check that the console's image check lists nothing as missing or placeholder.

## Structure

```
public/questions/r1|r2|r3/   Question images, named by id
scripts/make-placeholders.mjs
src/
  data/manifest.json         Reference image, and question id -> round, image, optional answer image and meta
  engine/                    Pure game logic. No React, no browser storage.
    types.ts                 State, actions, log
    reducer.ts               Every state transition, score and clock change
    round1.ts                Round 1 turn order, times, points and lookups
    stage.ts                 What the projector shows
    session.ts               Append-only log, undo, replay
    describe.ts              Wording for log entries
    timer.ts                 Countdown maths, derived from timerEndsAt
    sync.ts                  SyncAdapter: BroadcastChannel, or storage events as fallback
  store/                     Connects the engine to the browser
    controlStore.ts          Owns the game: dispatch, undo, save, broadcast
    stageStore.ts            Read-only mirror
    persistence.ts, export.ts
  questions/                 Manifest validation, preloading, image check
  components/                Shared by both views
  views/control/, views/stage/
tests/
```

## How it behaves

- `/control` is the only writer. It sends the whole state on every change; `/stage` only displays it.
- Only one console can be live. A second one offers to take over.
- State is a replay of the log. Undo appends an `UNDO` entry; nothing is ever deleted.
- Undoing a score override changes only the score. Undoing a Round 1 step restores the phase, points
  and stage together. A clock that was running comes back paused, with the time it had at that step.
- Undoing after a timeout takes back the opening, so the question can be opened again with full time.

## What the stage shows

One of three things, decided in `src/engine/stage.ts`:

1. **The question**, while its clock runs.
2. **The scores**, when the operator presses **Show scores** (S). During a question they appear as a
   strip underneath it. They turn off again whenever a question opens or closes.
3. **The reference image** at all other times: before and between questions, after a timeout, during a
   pause, and when a round ends.

## Round 1

| Key | Step | Allowed when |
| --- | --- | --- |
| O | Open Question: shows it and starts 30 s | Ready |
| 1 | Attempt 1: hides it and stops the clock | Solo clock running |
| C / X | Correct (+10) / Incorrect (0) | After Attempt 1 or a timeout |
| R | Open Attempt 2: shows it and starts 10 s | After Incorrect or a solo timeout |
| 2 | Attempt 2: hides it and stops the clock | Rescue clock running |
| C / X | Correct (+5) / Incorrect (0) | After Attempt 2 or a timeout |
| N | Start Next Question | Resolved |
| P | Pause (hides the question) / resume (shows it) | Clock running or paused |
| U or Ctrl+Z | Undo | Any time there is a step to undo |

The question is on stage exactly while the clock runs. There is nothing to show, hide, set or reset.

Keys are ignored while typing in a box. Answers can be previewed on the console only.

## Adding a round

Follow Round 1: add the round's actions to `GameAction`, handle them in `reducer.ts`, list the ones Undo
should take back in `UNDOABLE` in `session.ts`, and give it a panel in `views/control/`. Raise `VERSION`
in `persistence.ts` whenever the saved state changes shape. For Round 4, add `4` to `ROUND_IDS`.
