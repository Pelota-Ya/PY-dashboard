#!/usr/bin/env node
/**
 * PreToolUse hook (Bash): blocks `git commit` and `gh pr create|edit` when the message, title or body is in Spanish.
 * Team rule: commits and PRs in English only. Exit code 2 = block and show the reason to Claude.
 */
const fs = require('node:fs');
const path = require('node:path');

// In a code repo the checker lives in .githooks/ (versioned, shared with the git hook); in the workspace root, next to this file.
const candidates = [
  path.join(__dirname, '..', '..', '.githooks', 'lang-check.cjs'),
  path.join(__dirname, 'lang-check.cjs'),
];
const { looksSpanish, HELP } = require(candidates.find((p) => fs.existsSync(p)));

let raw = '';
process.stdin.on('data', (c) => (raw += c));
process.stdin.on('end', () => {
  let cmd = '';
  try {
    cmd = JSON.parse(raw)?.tool_input?.command ?? '';
  } catch {
    process.exit(0);
  }
  const start = cmd.search(/\bgit\b[^\n|;&]*\bcommit\b|\bgh\s+pr\s+(create|edit)\b/);
  if (start < 0) process.exit(0);

  let text = cmd.slice(start);
  // Messages passed by file: git commit -F <file>, gh pr create --body-file <file>
  for (const m of text.matchAll(/(?:-F|--file|--body-file)[\s=]+("[^"]+"|'[^']+'|\S+)/g)) {
    const file = m[1].replace(/^["']|["']$/g, '');
    try {
      text += '\n' + fs.readFileSync(path.resolve(file), 'utf8');
    } catch {
      /* unreadable file: the git commit-msg hook still checks it */
    }
  }
  // Drop flags, paths and quoting noise; keep the words.
  text = text.replace(/(^|\s)-{1,2}[\w-]+/g, ' ').replace(/\S*[\\/]\S*/g, ' ');

  const r = looksSpanish(text);
  if (r.spanish) {
    process.stderr.write(`Blocked: the commit/PR text looks Spanish (${r.hits.join(', ')}).\n${HELP}\n`);
    process.exit(2);
  }
  process.exit(0);
});
