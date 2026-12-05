# How We Work with GitHub

- **One issue = one branch = one pull request — always.** Every issue
  fix gets its own branch and its own PR. Never bundle fixes for several
  issues into one branch or PR, and never mix unrelated changes into an
  issue's PR. When issues' work overlaps, finish, PR and merge them one
  at a time, branching each new PR on top of the merged result.
- When you fix an issue or add a feature, do it in a branch and finish
  with a pull request.
- This repository is TaniaPewah/MultiGoSalon. Open the pull request
  on this repository.
- Create a complete pull request with no user interaction. The end
  result is a pull request on GitHub.
- Reference the issue in the PR body with "Fixes #N" so it closes on
  merge.

```
set -e
export GIT_TERMINAL_PROMPT=0
export GH_PROMPT_DISABLED=1
branch=$(git symbolic-ref --short HEAD)
git push origin "HEAD:refs/heads/$branch"
gh pr create --repo TaniaPewah/MultiGoSalon --base main --head "$branch" --body-file pr-body.md
```

`.cursor/skills/pr/SKILL.md` writes `pr-body.md` before that command runs. The body contains `Fixes #N`.

# How we commit

Every commit message summarizes the steps taken to solve the issue and the technical decisions made during those steps. The subject is one sentence. The body lists the steps and, for each step, the decision that was made.

# Steps on the pull request

Every PR must explain the actual implementation steps and technical decisions in **both the PR body and a PR discussion comment**. Commit messages, agent chat, plans, and Linear comments do not replace either. This applies to all agents, including agents launched through Paseo, and to documentation/workflow PRs too.

Use this format in both places, with one numbered entry per meaningful solving step (investigation, implementation, testing, and later fixes as applicable):

```markdown
## Steps and decisions
1. <step title>
   Change: <what was done and which files/components changed>
   Decision: <technical choice, why it was chosen, and relevant alternatives/trade-offs>
   Validation: <actual command/check and result, or explicitly explain what was not run and why>
```

Publish the discussion comment with `gh pr comment <N> --body-file <file>`. Include `<!-- implementation-evidence:<full HEAD SHA> -->` in that comment. After every new commit, update the body and publish/update the discussion evidence for the new HEAD. Describe completed work, not a proposed plan; do not invent tests or decisions. An incomplete/decision-blocked PR may be opened, but must stay unmerged.

Before merging, run `node scripts/check-pr-evidence.mjs TaniaPewah/MultiGoSalon <N>`. Missing, placeholder, or stale evidence blocks completion. The reviewer must verify that the explanations are accurate, cover the actual steps, and include the rationale for each technical decision; a format check alone cannot establish this.

Paseo launches agents; it does not itself enforce repository prose. Agents must use `node scripts/merge-pr.mjs <N>` instead of calling `gh pr merge` directly. This rechecks the live body/discussion and pins the merge to the checked HEAD. The GitHub workflow publishes `PR implementation evidence` on PR changes and comment creation/edit/deletion, using trusted default-branch code only. An administrator must require this status in the main branch protection/ruleset to block merges outside the wrapper as well. Keep the existing clean-review requirement.

# How we review

When the pull request is ready for review, the code reviewing agent reviews the changed files and leaves one comment on the pull request. The comment agrees or disagrees.

- **Agree** means the changed files have no blocking issue.
- **Disagree** names each issue found in the changed files.

A pull request is not merged without that comment. A disagreement is not merged.

# Screenshots

When a change needs a before screenshot and an after screenshot, commit both images on the branch and show them in the pull request body. A Linear attachment does not replace those pull request images. A new surface needs the after image on the pull request.

# How We Test

- When writing a test, explore the actual root cause of the bug or behavior.
- Test multiple cases that check the same root cause.
- Prefer integration tests over unit tests. Add a Playwright spec in `tests/` and run it with `npm test`.

`npm test` runs the script tests under `scripts/`, the server Vitest suite, and the Playwright specs in `tests/`.

# How We Open Work

People describe the outcome. Agents open the Linear issue, then the matching GitHub issue, by following `.cursor/skills/open-linear-issue/SKILL.md`. Do not open an issue by hand, and do not invent missing fields. Ask when maturity, audience, acceptance criteria, or scope is unclear.

When the decisions are already made and the work spans several sessions, `/to-spec` records them as one parent issue, then `/to-tickets` splits that parent into vertical slices. A change that fits one session stays one implementation issue. Both skills publish through `open-linear-issue`.

The product goal is a bug-free multiplayer game plus a solo game against ai powered bot, or puzzle mode: solving puzzles earns XP, levels, and unlockable advancements; ranked matchmaking; a beginner course; timed puzzle leaderboards; daily quests; three board sizes; puzzle levels. Later: AI coaching and AI review.

Each task starts in its own worktree:

```
scripts/new-worktree.sh <github-issue-number>
```

Approved queue: `docs/issue-queue.json`. The 18:00 UTC job files up to 10 unfiled `evening` items with `scripts/open-evening-issues.mjs`.

# Scheduled Agents

Autopilot is removed. Four scheduled agents (registered as durable scheduled tasks) drive the flow. Each run does exactly one pass, reads its skill in `.cursor/skills/` first, and follows `AGENTS.md` as written here. No scheduled agent merges a pull request — a person merges.

## Agent logs

Every scheduled agent — planner, builder, pull-request reviewer, log reviewer — appends each step to its own pair of log files under `.agent-logs/` (gitignored): `<agent>/WORK_LOG.md` holds a readable line per action, `<agent>/WORK_LOG.jsonl` one JSON object per action. Use the shared helper:

```
node scripts/agent-log.mjs <agent> "<one-line summary>" [--task <task>] [--status ok|fail] [--refs "#12,PR#34"]
```

## Planner — hourly, `.cursor/skills/planner/SKILL.md`

For every open GitHub issue that has no detailed implementation plan yet, the planner opens a plan issue — `[Plan] #<N> <title>` — labeled `ready for build`, and additionally `human required` when the work needs a person's input (credentials, a service, a decision). The plan is built on Clean Code (Robert C. Martin) and the product goal above and names real files, an ordered task list, and a test plan. The source issue gets the label `planned` and is closed: the plan issue carries the work from there. The planner never writes code and never merges.

## Builder — hourly, `.cursor/skills/builder/SKILL.md`

For the lowest-numbered issue labeled `ready for build` with no open pull request, the builder labels it `building`, cuts its worktree, and implements the plan test-first. It skips an issue labeled `human required` — work that needs a person's input — and skips one whose plan depends on a plan not yet merged; review fixes ("changes requested") come first. When every acceptance criterion is met and `npm test` passes, it opens the pull request — body with `Fixes #N` and the required "Steps on the pull request" — and labels the pull request `ready for review`. The builder never merges. A `changes requested` pull request gets a new commit on the same branch and goes back to `ready for review`.

## Pull-request reviewer — hourly, `.cursor/skills/pr-reviewer/SKILL.md`

For each pull request labeled `ready for review` that has no scheduled review comment yet, the reviewer reviews the changes against the plan, the Issue Resolution Checklist, "How we review", and Clean Code, and posts one comment: agreed, or disagreed naming each issue with `file:line` and a suggested change. A disagreement removes `ready for review` and labels the pull request `changes requested`. A clean review comments agreement and labels the pull request `reviewed`; a person merges from there.

## Log reviewer — nightly at 01:00, `.cursor/skills/log-reviewer/SKILL.md`

The log reviewer reads the same-day entries of every agent's `WORK_LOG.md` and `WORK_LOG.jsonl`, reviews them for errors, loops or recurring repeated actions, security risks, and failed or wasteful patterns, and writes `docs/agent-reviews/YYYY-MM-DD.md` with identified problems, insights, and concrete suggestions — update a skill, the project structure or code, `AGENTS.md`, or add another scheduled flow. It commits the document to `main` directly.

An `examples` issue still uses `.cursor/skills/prototype/SKILL.md`.

# Issue Resolution Checklist

- Create relevant tests
- Verify new and previous tests pass
- For visible changes, include screenshots in the pull request description

## Screenshot delivery

Add a **Screenshots** section to the pull request description and embed the PNGs with descriptive alt text. Use GitHub's attachment URL when available. If an attachment cannot be published, save the PNGs under `docs/screenshots/`, commit them to the PR branch, and embed links to the images at that commit. Check the final PR description for the image links. If capture or publication is blocked, record the specific failure in the PR description.
