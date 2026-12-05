<!-- implementation-evidence:bfcb2a017ccd5c350151ed9de5d16553096fdb53 -->
Scheduled builder pass for plan #82 — implementation evidence.

## Steps and decisions
1. Pick and relevance check
   Change: no `changes requested` PRs; #77/#84 human required, #78/#79 await unmerged #77, #80/#81 have open PRs — picked #82. The plan's conditional task ("confirm the payload includes difficulty") resolved to no-change: `problemSummaries()` already sends it.
   Decision: no protocol change; banners derive client-side from the existing `TsumegoSummary.difficulty`.
   Validation: labeled #82 `building`; grep confirmed `problemSummaries()` maps `difficulty`.
2. Derivation in shared, TDD
   Change: wrote the failing `tier-stops.test.ts` first (4 cases), then added `TsumegoDifficulty` + `tierStops()` to `shared/src/index.ts`.
   Decision: pure function in the shared package so the server suite tests it and the client only renders.
   Validation: red → green: 4/4 Vitest; full `npm run test -w server` green.
3. Banner rendering and fit
   Change: keyed `Fragment` emits `.path__tier` before each stretch; CSS pill truncates rather than overflows.
   Decision: copy lives in the view (presentation) with trail-voice names; derivation and copy stay separated.
   Validation: typecheck clean; `tests/practice-tiers.spec.ts` asserts ≥2 banners (first "meadow", second differs), document overflow ≤ 0 and every banner edge ≤ 391px at 390 wide; full `npm test` — 3 Playwright specs green (six-phase proof unchanged).
4. Screenshots
   Change: after shots on this branch, before shots via stash round-trip on unmodified files; all committed under `docs/screenshots/` and linked in the PR body.
   Decision: GitHub attachment upload unavailable here; the permitted `docs/screenshots/` fallback applies.
   Validation: PR #90 body links resolve at HEAD bfcb2a017ccd5c350151ed9de5d16553096fdb53.
