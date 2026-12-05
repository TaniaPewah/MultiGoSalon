#!/usr/bin/env node
// Shared log helper for the scheduled agents ("Scheduled Agents" in AGENTS.md).
// Appends one entry to .agent-logs/<agent>/WORK_LOG.md (readable) and
// WORK_LOG.jsonl (one JSON object per action).

import { appendFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const args = process.argv.slice(2);
const [agent, summary, ...rest] = args;

function option(flag, fallback) {
  const i = rest.indexOf(flag);
  if (i === -1 || rest[i + 1] === undefined || rest[i + 1].startsWith("--")) {
    return fallback;
  }
  return rest[i + 1];
}

if (!agent || !summary || agent.startsWith("--")) {
  console.error(
    'usage: node scripts/agent-log.mjs <agent> "<one-line summary>" [--task <task>] [--status ok|fail] [--refs "#12,PR#34"]'
  );
  process.exit(2);
}

const entry = {
  ts: new Date().toISOString(),
  agent,
  summary,
  task: option("--task", "-"),
  status: option("--status", "ok"),
  refs: option("--refs", "-"),
};

const dir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  ".agent-logs",
  agent
);
mkdirSync(dir, { recursive: true });

appendFileSync(path.join(dir, "WORK_LOG.jsonl"), JSON.stringify(entry) + "\n");
appendFileSync(
  path.join(dir, "WORK_LOG.md"),
  `- ${entry.ts} — ${agent}: ${entry.summary} (task: ${entry.task}; status: ${entry.status}; refs: ${entry.refs})\n`
);
