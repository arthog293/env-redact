import test from 'node:test';
import assert from 'node:assert/strict';
import { parseKeyList, redactEnv, redactJson, redactJsonLine } from '../src/redact.ts';
import { parseArgs, runCli } from '../src/cli.ts';

test('redacts default env keys and keeps comments', () => {
  const input = `# ssh host
HOST=bastion
TOKEN=abc123
export API_KEY='abc123'
SSH_KEY=/home/me/.ssh/id_ed25519
`;
  const out = redactEnv(input);
  assert.equal(out, `# ssh host
HOST=bastion
TOKEN=[REDACTED]
export API_KEY='[REDACTED]'
SSH_KEY=/home/me/.ssh/id_ed25519
`);
});

test('adds explicit keys', () => {
  const out = redactEnv(`HOSTKEY=abc123
HOST=bastion`, { keys: parseKeyList('HOSTKEY') });
  assert.equal(out, `HOSTKEY=[REDACTED]
HOST=bastion`);
});

test('redacts nested json', () => {
  const out = redactJson(JSON.stringify({ host: 'bastion', profile: { token: 'abc123', user: 'me' }, list: [{ password: 'abc123' }] }));
  const parsed = JSON.parse(out);
  assert.equal(parsed.host, 'bastion');
  assert.equal(parsed.profile.token, '[REDACTED]');
  assert.equal(parsed.profile.user, 'me');
  assert.equal(parsed.list[0].password, '[REDACTED]');
});

test('redacts jsonl lines', () => {
  assert.equal(
    redactJsonLine(JSON.stringify({ host: 'bastion', secret: 'abc123' })),
    JSON.stringify({ host: 'bastion', secret: '[REDACTED]' }),
  );
  assert.equal(redactJsonLine(''), '');
});

test('parses cli flags', () => {
  const options = parseArgs(['.env', '--keys', 'TOKEN,SECRET', '--jsonl']);
  assert.equal(options.file, '.env');
  assert.deepEqual(options.keys, ['token', 'secret']);
  assert.equal(options.jsonl, true);
});

test('runs cli on stdin', async () => {
  const result = await runCli(['--keys', 'HOSTKEY'], `HOST=bastion
HOSTKEY=abc123
`);
  assert.equal(result.code, 0);
  assert.equal(result.stdout, `HOST=bastion
HOSTKEY=[REDACTED]
`);
  assert.equal(result.stderr, '');
});

test('rejects unknown flags', async () => {
  const result = await runCli(['--nope']);
  assert.equal(result.code, 1);
  assert.ok(result.stderr.includes('unknown flag'));
});
