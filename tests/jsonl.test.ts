import test from 'node:test';
import assert from 'node:assert/strict';
import { redactJsonLine } from '../src/redact.ts';

test('keeps blank jsonl lines blank', () => {
  assert.equal(redactJsonLine(''), '');
  assert.equal(redactJsonLine('   '), '   ');
});

test('redacts nested jsonl objects', () => {
  const line = JSON.stringify({ host: 'bastion', profile: { token: 'abc123' }, port: 22 });
  const parsed = JSON.parse(redactJsonLine(line));
  assert.equal(parsed.host, 'bastion');
  assert.equal(parsed.profile.token, '[REDACTED]');
  assert.equal(parsed.port, 22);
});
