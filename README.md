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
    standings.ts             Leaderboard ranking
    round3.ts                Round 3 matches, roles, scoring matrix and lookups
    round2.ts                Round 2 tiers, tiles, limits and lookups
    timeout.ts               What a clock reaching zero means in each round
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

Decided in `src/engine/stage.ts`. While a team is on the clock:

- **The question**, the **Round 2 board** (with `p` once a team has passed), or the **Round 3 roles**.

Once the clock stops:

- **The verdict**: an animated CORRECT ANSWER or INCORRECT ANSWER as soon as a Round 1 or 2 answer is
  graded, or Round 3's result for both questions. It stays until the next step.
- **The leaderboard**, only when the operator presses **Show scores** (S). Level teams share a rank.
  While a team is on the clock, the same button shows a strip of scores along the bottom instead.
- **The reference image** at all other times: before play, while an answer is being graded, between
  questions, during a pause, and when a round ends.

If the stage laptop is set to reduce motion (in Windows, **Animation effects** off), everything appears
without animation.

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

## Round 2

| Key | Step | Allowed when |
| --- | --- | --- |
| T | Shows the board and starts the team's 10 s | At the start, and after each graded question |
| Click a tile | Shows the question and starts its clock | Choosing |
| K | Pass | Choosing |
| A | Attempt: hides the question and stops the clock | Answering |
| C / X | Correct / Incorrect | After Attempt or an answer timeout |

| Tier | Time | Correct | Incorrect |
| --- | --- | --- | --- |
| Easy | 30 s | +5 + p | −3 |
| Intermediate | 60 s | +10 + p | −5 |
| Hard | 90 s | +15 + p | −8 |

`p` counts passes in a row across all teams, and a selection timeout counts as a pass. Grading any tile
resets it to 0. The round ends at `p = 8`, when all 12 tiles are played, or when the operator ends it.

After a pass or a selection timeout, the next team's 10 s start by themselves. After a question,
grade the answer, then press T when the next team should choose.

Tiles 1 to 12 follow the order of the Round 2 entries in `manifest.json`. Each needs a `meta.tier` of
`easy`, `intermediate` or `hard`, with four of each. Don't edit the manifest during an event.
On `/stage` no tile carries a question id, answer or file name.

## Round 3

Match 1 is A vs D, match 2 is B vs C. Each has two cycles, with the roles swapped for the second.

| Key | Step | Allowed when |
| --- | --- | --- |
| T | Start Pick & Solve (2:30), questions stay hidden | Start of a cycle |
| E | End & Enter Nominations | Selector's clock running |
| 1 to 4 | Nominate a question, or take it out | Entering nominations |
| T | Start Counter-Solve (2:30), shows both questions | Entering nominations |
| E | End & Grade | Responder's clock running |
| N | Swap to Cycle 2, next match, or finish | Grades committed |

Either clock running out does the same as E. Grading is done with the mouse: mark both teams on both
questions, then **Commit Grades**. All four marks count as one step for Undo.

| Selector | Responder | Selector gets | Responder gets |
| --- | --- | --- | --- |
| Correct | Incorrect | +8 | 0 |
| Correct | Correct | +5 | +8 |
| Incorrect | Incorrect | −3 | 0 |
| Incorrect | Correct | −5 | +10 |

A blank nomination counts as incorrect for both teams, because there is nothing to hand over.

Each team has its own sheet of four. Question 2 on team A's sheet is `R3A2`, in
`public/questions/r3/R3A2.png`, with its answer in `R3A2_A.png`.

## Adding a round

Follow the existing rounds: add the round's actions to `GameAction`, handle them in `reducer.ts`, list the ones Undo
should take back in `UNDOABLE` in `session.ts`, and give it a panel in `views/control/`. Raise `VERSION`
in `persistence.ts` whenever the saved state changes shape. For Round 4, add `4` to `ROUND_IDS`.
