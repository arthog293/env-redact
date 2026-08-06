import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { parseKeyList, redactEnv, redactJsonLine } from './redact.ts';

export type CliOptions = {
  file: string | null;
  keys: string[];
  mask: string;
  jsonl: boolean;
  help: boolean;
};

const LF = String.fromCharCode(10);

const HELP = `Usage: redact <file|-> [options]

Redact secret-looking values from env files or JSONL streams.

Options:
  --keys LIST   Comma-separated extra key names
  --mask TEXT   Replacement value (default: [REDACTED])
  --jsonl       Treat input as JSON Lines
  --help        Show this help
`;

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    file: null,
    keys: [],
    mask: '[REDACTED]',
    jsonl: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
      continue;
    }
    if (arg === '--jsonl') {
      options.jsonl = true;
      continue;
    }
    if (arg === '--keys') {
      const value = argv[i + 1];
      if (!value) throw new Error('--keys needs a value');
      options.keys = parseKeyList(value);
      i += 1;
      continue;
    }
    if (arg === '--mask') {
      const value = argv[i + 1];
      if (!value) throw new Error('--mask needs a value');
      options.mask = value;
      i += 1;
      continue;
    }
    if (arg.startsWith('-') && arg !== '-') {
      throw new Error(`unknown flag: ${arg}`);
    }
    if (options.file !== null) {
      throw new Error('only one input file is supported');
    }
    options.file = arg;
  }
  return options;
}

async function readInput(file: string | null): Promise<string> {
  if (file === null || file === '-') {
    const chunks: Buffer[] = [];
    for await (const chunk of process.stdin) {
      chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks).toString('utf8');
  }
  return readFile(file, 'utf8');
}

function formatOutput(input: string, options: CliOptions): string {
  if (options.jsonl) {
    return input
      .split(LF)
      .map((line) => redactJsonLine(line, options))
      .join(LF);
  }
  return redactEnv(input, options);
}

export async function runCli(
  argv: string[],
  stdinText?: string,
): Promise<{ code: number; stdout: string; stderr: string }> {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    return { code: 1, stdout: '', stderr: `${String(error)}${LF}` };
  }
  if (options.help) {
    return { code: 0, stdout: HELP, stderr: '' };
  }
  try {
    const input = stdinText ?? (await readInput(options.file));
    const output = formatOutput(input, options);
    return {
      code: 0,
      stdout: output.endsWith(LF) ? output : `${output}${LF}`,
      stderr: '',
    };
  } catch (error) {
    return { code: 1, stdout: '', stderr: `${String(error)}${LF}` };
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await runCli(process.argv.slice(2));
  process.stdout.write(result.stdout);
  process.stderr.write(result.stderr);
  process.exitCode = result.code;
}
