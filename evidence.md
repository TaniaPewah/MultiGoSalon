<!-- implementation-evidence:bf3cda159f23f3904e2d72a566a6819a24d1ee52 -->
Scheduled builder pass for plan #87 — implementation evidence.

## Steps and decisions
1. Pick
   Change: no `changes requested` PRs; #77/#84 human required, #78/#79 blocked on unmerged #77, #80–#83/#85/#86 have open PRs — picked #87, the last buildable plan.
   Decision: as planned; labeled #87 `building` first.
   Validation: label + log applied before any code.
2. Bot module, TDD
   Change: failing tests first — capture priority (including the bigger-pot tie-break), atari escape, 20-seed legality sweep (never occupied, never ko, never suicide), pass on a full board; then the pure `chooseMove` with named sub-heuristics and an injected random.
   Decision: purity + injected rng so both heuristic intent and legality are deterministic assertions; two of my own fixtures were corrected against the board data rather than the code being bent to them.
   Validation: 6 Vitest cases green; full server suite green.
3. Manager and rating gate
   Change: `createAgainstBot` (human Black first move), a same-tick reply hook (move \" pass \" scoring-yield) re-entering afterChange, unrated gate on `applyRatings`.
   Decision: bot games write nothing anywhere in v1 - neither Elo nor the finished-games record - per the plan's deferred-rating note tied to decision issue #71.
   Validation: socket integration - instant replies (stones 2+ then 4+), zero recorded games, rating still 1500 after a resignation, free-table binding marked live.
4. Protocol and UI
   Change: one new event `bot:start` (\"shared\"), the Play the bot button beside Find game; README line.
   Decision: bot moves ride existing `game:state\" pushes, per the plan; the human's initial state is a full snapshot emitted after the room join so a handicap-style pre-game reply is never missed.
   Validation: Playwright \" bot-game.spec.ts\" - instant start from the salon, the bot's reply stone visible on the board (\"docs/screenshots/bot-game.png\" committed); `npm test\" green; typechecks clean; evidence at HEAD bf3cda159f23f3904e2d72a566a6819a24d1ee52.
