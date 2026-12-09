// Claude Code PreToolUse hook: blocks any edit to a .env file, by the file
// tools or by a shell command that writes, moves or deletes it.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
const tool = input.tool_name ?? '';
const args = input.tool_input ?? {};

const isEnv = (path) => basename(path ?? '') === '.env';
// A .env path token in a shell command: not .env.example, .envrc or .venv.
const envToken = /(^|[\s'"=/])\.env(?=$|[\s'";|&>)])/;
const writes = /(>|\btee\b|\bsed\b[^|;&]*\s-i|\b(cp|mv|rm|truncate|dd|ln|chmod|touch|perl|awk)\b)/;

let blocked = false;
if (tool === 'Bash') {
  const command = args.command ?? '';
  blocked = envToken.test(command) && writes.test(command);
} else {
  blocked = isEnv(args.file_path) || isEnv(args.notebook_path);
}

if (blocked) {
  process.stderr.write('Blocked: .env holds local secrets and must not be edited by the agent. Ask the user to change it.\n');
  process.exit(2);
}
