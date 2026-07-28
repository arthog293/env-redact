export type RedactOptions = {
  keys?: string[];
  mask?: string;
};

const SECRET_KEY = /(?:TOKEN|SECRET|PASSWORD|PASSWD|API[_-]?KEY|PRIVATE[_-]?KEY|AUTH|CREDENTIAL)/i;
const DEFAULT_MASK = '[REDACTED]';
const LF = String.fromCharCode(10);
const DOUBLE = String.fromCharCode(34);
const SINGLE = String.fromCharCode(39);

export function parseKeyList(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => part.toLowerCase());
}

function shouldRedact(key: string, extra: string[]): boolean {
  const lower = key.toLowerCase();
  return SECRET_KEY.test(key) || extra.includes(lower);
}

function maskValue(value: string, mask: string): string {
  const trimmed = value.trim();
  if (trimmed.length >= 2) {
    const first = trimmed[0];
    const last = trimmed[trimmed.length - 1];
    if ((first === DOUBLE && last === DOUBLE) || (first === SINGLE && last === SINGLE)) {
      return `${first}${mask}${last}`;
    }
  }
  return mask;
}

type EnvLine = {
  prefix: string;
  key: string;
  sep: string;
  value: string;
};

function splitEnvLine(line: string): EnvLine | null {
  const eq = line.indexOf('=');
  if (eq < 0) return null;
  let left = line.slice(0, eq);
  let prefix = '';
  if (left.startsWith('export ')) {
    prefix = 'export ';
    left = left.slice(7);
  }
  const key = left.trim();
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) return null;
  return { prefix, key, sep: '=', value: line.slice(eq + 1) };
}

export function redactEnv(text: string, options: RedactOptions = {}): string {
  const extra = (options.keys ?? []).map((key) => key.toLowerCase());
  const mask = options.mask ?? DEFAULT_MASK;
  return text
    .split(LF)
    .map((line) => {
      if (!line || line.trim().startsWith('#')) return line;
      const parsed = splitEnvLine(line);
      if (!parsed) return line;
      if (!shouldRedact(parsed.key, extra)) return line;
      return `${parsed.prefix}${parsed.key}${parsed.sep}${maskValue(parsed.value, mask)}`;
    })
    .join(LF);
}

export function redactJsonValue(value: unknown, options: RedactOptions = {}): unknown {
  const extra = (options.keys ?? []).map((key) => key.toLowerCase());
  const mask = options.mask ?? DEFAULT_MASK;
  if (Array.isArray(value)) {
    return value.map((item) => redactJsonValue(item, options));
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      out[key] = shouldRedact(key, extra) ? mask : redactJsonValue(item, options);
    }
    return out;
  }
  return value;
}

export function redactJson(text: string, options: RedactOptions = {}): string {
  return JSON.stringify(redactJsonValue(JSON.parse(text), options));
}

export function redactJsonLine(line: string, options: RedactOptions = {}): string {
  if (!line.trim()) return line;
  return redactJson(line, options);
}

export async function* redactJsonl(
  lines: AsyncIterable<string>,
  options: RedactOptions = {},
): AsyncIterable<string> {
  for await (const line of lines) {
    yield redactJsonLine(line, options);
  }
}
