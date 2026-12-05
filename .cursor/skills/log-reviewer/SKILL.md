---
name: log-reviewer
description: >-
  Nightly scheduled agent (01:00). Reviews the same-day entries of every
  scheduled agent's WORK_LOG.md and WORK_LOG.jsonl and writes a dated review
  document under docs/agent-reviews/.
---

# Log reviewer

Log your own actions with `node scripts/agent-log.mjs log-reviewer`. Do
exactly one pass per run (a manual re-run writes a second document; say so in
its title).

## Collect the day

1. List every directory under `.agent-logs/`.
2. In each, read `WORK_LOG.md` and `WORK_LOG.jsonl` entries whose timestamp
   falls on today's date (UTC — the run is at 01:00 local, so also include the
   tail of yesterday after midnight local time if the day boundary splits a
   run).

## Review the entries

Look for, and name the evidence (`<agent>`, timestamp, JSONL line) for every
finding:

- **Errors**: logged `fail` statuses, commands that failed twice, missing
  artifacts (a PR without its evidence comment, screenshots promised but
  never committed).
- **Loops / recurring repeated actions**: the same step attempted repeatedly
  on the same target, an agent picking the same work twice, states that
  oscillate (label added then removed, PR labeled and re-labeled across
  nights).
- **Security risks**: credentials or tokens in log bodies, unexpected
  file paths touched, agents acting outside their skill's file scope.
- **Failed or wasteful patterns**: runs that did nothing and why, redundant
  GitHub/Linear API calls, avoidable full re-reads, duplicated work between
  agents.

## Write the document

Create `docs/agent-reviews/YYYY-MM-DD.md`:

1. **Summary** — runs per agent, actions per agent, the day's outcome in two
   sentences.
2. **Identified problems** — each with evidence and severity (low / medium /
   high).
3. **Insights** — what the numbers say about how the flow actually behaved.
4. **Suggestions** — concrete and actionable, each pointing at its target:
   update a skill in `.cursor/skills/`, change the project structure or code,
   update `AGENTS.md`, or propose another scheduled flow. Vague advice does
   not count.

Commit the document to `main` directly (`git checkout main` only after
verifying a clean tree, or use a temporary worktree; message:
`Agent log review for YYYY-MM-DD`), and push it. This is the one scheduled
flow allowed to commit to `main` without a pull request, because the
document is generated telemetry, not an issue fix.
