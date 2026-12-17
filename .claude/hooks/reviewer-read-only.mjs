// Claude Code PreToolUse hook for the reviewer subagent: lets its Bash run
// only commands that read, such as git diff, git log, git show and grep.
// Anything else, any redirect into a file, or any command substitution is blocked.
import { readFileSync } from 'node:fs';

const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
const command = input.tool_input?.command ?? '';

const READ_ONLY = new Set([
  'cat', 'head', 'tail', 'wc', 'ls', 'grep', 'egrep', 'fgrep', 'rg', 'find', 'tree',
  'sort', 'uniq', 'cut', 'tr', 'diff', 'file', 'stat', 'pwd', 'echo', 'cd', 'basename',
  'dirname', 'realpath', 'jq', 'true',
]);
const GIT_READ_ONLY = new Set([
  'diff', 'log', 'show', 'status', 'grep', 'blame', 'rev-parse', 'merge-base', 'ls-files',
  'ls-tree', 'cat-file', 'shortlog', 'describe', 'rev-list', 'name-rev', 'branch', 'tag',
]);
// Flags that would make an otherwise read-only command write or run something.
const WRITE_FLAGS = /^(--output|-exec|-execdir|-ok|-okdir|-delete|-fprint|-fprint0|-fprintf|-fls|--pre)\b/;
// git branch and git tag only list when every argument is one of these.
const LISTING_FLAGS = new Set([
  '-a', '-r', '-v', '-vv', '-l', '--list', '--all', '--remotes', '--show-current',
]);
const VALUE_FLAGS = new Set(['--contains', '--merged', '--no-merged', '--points-at']);

// Splits the command into segments at unquoted | ; & and newlines, and finds
// anything that could write or run code: unquoted redirects, $( ), backticks.
function parse(text) {
  const segments = [[]];
  let word = '';
  let inWord = false;
  let quote = null;
  const endWord = () => {
    if (inWord) segments.at(-1).push(word);
    word = '';
    inWord = false;
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote === "'") {
      if (c === "'") quote = null;
      else word += c;
      continue;
    }
    if (c === '`' || (c === '$' && text[i + 1] === '(')) return null;
    if (quote === '"') {
      if (c === '"') quote = null;
      else if (c === '\\' && i + 1 < text.length) word += text[++i];
      else word += c;
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      inWord = true;
    } else if (c === '\\' && i + 1 < text.length) {
      word += text[++i];
      inWord = true;
    } else if (c === '>' || c === '<') {
      // Allow only 2>/dev/null and 2>&1.
      const rest = text.slice(i);
      if (word === '2' && /^>(\/dev\/null|&1)(?=$|[\s|;&])/.test(rest)) {
        i += rest.match(/^>(\/dev\/null|&1)/)[0].length - 1;
        word = '';
        inWord = false;
      } else return null;
    } else if ('|;&\n'.includes(c)) {
      endWord();
      if (segments.at(-1).length) segments.push([]);
    } else if (/\s/.test(c)) {
      endWord();
    } else {
      word += c;
      inWord = true;
    }
  }
  if (quote) return null;
  endWord();
  return segments.filter((s) => s.length);
}

function allowed(argv) {
  const [name, ...args] = argv;
  if (args.some((a) => WRITE_FLAGS.test(a))) return false;
  if (name !== 'git') return READ_ONLY.has(name);
  const rest = args[0] === '--no-pager' ? args.slice(1) : args;
  const [sub, ...subArgs] = rest;
  if (!GIT_READ_ONLY.has(sub)) return false;
  if (sub === 'branch' || sub === 'tag') {
    return subArgs.every(
      (a, i) =>
        LISTING_FLAGS.has(a) || VALUE_FLAGS.has(a) || a.startsWith('--sort=') || VALUE_FLAGS.has(subArgs[i - 1]),
    );
  }
  return true;
}

const segments = parse(command);
if (!segments || !segments.every(allowed)) {
  process.stderr.write(
    'Blocked: the reviewer runs only read-only commands (git diff, log, show, status, grep, blame; ' +
      'grep, rg, cat, head, tail, ls, find, wc), with no redirects into files and no $( ) or backticks.\n',
  );
  process.exit(2);
}
