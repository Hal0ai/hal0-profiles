import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateFile, validateAll, deniedFlags, FLAG_DENYLIST } from '../../lib/validate.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtures = path.join(__dirname, 'fixtures');
const profilesDir = path.join(__dirname, '..', '..', 'profiles');

function run(name) {
  return validateFile(path.join(fixtures, name));
}

function assertFails(name, ...needles) {
  const result = run(name);
  assert.equal(result.ok, false, `${name} should fail`);
  for (const needle of needles) {
    assert.ok(
      result.errors.some((e) => e.includes(needle)),
      `expected an error containing ${JSON.stringify(needle)}, got: ${JSON.stringify(result.errors)}`
    );
  }
  assert.ok(
    result.errors.every((e) => e.startsWith(`${name}: `)),
    `every error should start with the file name, got: ${JSON.stringify(result.errors)}`
  );
  return result;
}

function tmpDir(prefix) {
  const base = process.env.TMPDIR || os.tmpdir();
  return fs.mkdtempSync(path.join(base, prefix));
}

test('valid profile fixture validates successfully', () => {
  const result = run('thinking.toml');
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.equal(result.profile.profile.slug, 'thinking');
});

test('good-allowed-flags.toml: near-miss flags and negative values are accepted', () => {
  const result = run('good-allowed-flags.toml');
  assert.equal(result.ok, true, JSON.stringify(result.errors));
});

test('bad-schema-1.toml: schema 1 is rejected with a pointer to the README', () => {
  assertFails('bad-schema-1.toml', 'schema:', 'schema 1', 'pre-1.0', 'README.md');
});

test('bad-slug-mismatch.toml: slug must equal filename stem', () => {
  assertFails('bad-slug-mismatch.toml', 'profile.slug');
});

test('bad-intent.toml: intent must be one of the enum values', () => {
  assertFails('bad-intent.toml', 'profile.intent', '"gaming"');
});

test('bad-history-order.toml: history must be strictly descending by v', () => {
  assertFails('bad-history-order.toml', 'history[1].v');
});

test('bad-extra-field.toml: unknown fields are rejected', () => {
  assertFails('bad-extra-field.toml', 'downloads');
});

test('bad-no-tune.toml: a non-seed profile needs a tune key', () => {
  assertFails('bad-no-tune.toml', 'tune:', 'at least one tune key');
});

test('bad-hardware-flag.toml: -ngl is rejected as placement', () => {
  assertFails('bad-hardware-flag.toml', 'tune.flags', '-ngl', 'slot', '"-ngl"');
});

test('bad-managed-flag.toml: --ctx-size=8192 is rejected, pointing at tune.ctx_size', () => {
  assertFails('bad-managed-flag.toml', 'tune.flags', '--ctx-size', 'tune.ctx_size', '"--ctx-size=8192"');
});

test('bad-model-fact-flag.toml: underscore spelling of a model-fact flag is rejected', () => {
  assertFails(
    'bad-model-fact-flag.toml',
    'tune.flags',
    '--chat-template-file',
    'model fact',
    '"--chat_template_file=x.jinja"'
  );
});

test('bad-seed-not-first-party.toml: seed requires first_party', () => {
  assertFails('bad-seed-not-first-party.toml', 'profile.first_party', 'profile.seed');
});

test('bad-halogen-runner-mismatch.toml: tune.runner halogen requires family halogen', () => {
  assertFails('bad-halogen-runner-mismatch.toml', 'runtime.family', 'halogen');
});

test('bad-halogen-family-no-runner.toml: family halogen requires tune.runner halogen', () => {
  assertFails('bad-halogen-family-no-runner.toml', 'tune.runner', 'halogen');
});

test('deniedFlags: every denylist entry is caught, in plain and = form', () => {
  for (const flag of FLAG_DENYLIST.keys()) {
    assert.equal(deniedFlags(`${flag} x`).length, 1, flag);
    assert.equal(deniedFlags(`${flag}=x`).length, 1, flag);
  }
});

test('deniedFlags: exact match only, and negative numbers are values', () => {
  const ok = [
    '--chat-template-kwargs {}',
    '--threads-batch 4',
    '-ctk q8_0',
    '--cache-type-k q8_0',
    '--reasoning-budget -1',
    '-fa auto',
    '--ctx-checkpoints 4',
  ];
  for (const flags of ok) {
    assert.deepEqual(deniedFlags(flags), [], flags);
  }
  assert.equal(deniedFlags('--reasoning-budget -1 -ngl 99').length, 1);
});

test('flags are only screened for the llama-server family', () => {
  const dir = tmpDir('hal0-profiles-family-');
  try {
    const src = fs
      .readFileSync(path.join(fixtures, 'bad-hardware-flag.toml'), 'utf8')
      .replace('family = "llama-server"', 'family = "flm"')
      .replace('slug = "bad-hardware-flag"', 'slug = "flm-flags"');
    const file = path.join(dir, 'flm-flags.toml');
    fs.writeFileSync(file, src);
    const result = validateFile(file);
    assert.equal(result.ok, true, JSON.stringify(result.errors));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('validateAll: rejects duplicate slugs across files in a directory', () => {
  const merged = tmpDir('hal0-profiles-dup-');
  try {
    fs.copyFileSync(
      path.join(fixtures, 'duplicates', 'dir-a', 'dup-slug.toml'),
      path.join(merged, 'dup-slug.toml')
    );
    fs.copyFileSync(
      path.join(fixtures, 'duplicates', 'dir-b', 'dup-slug-clone.toml'),
      path.join(merged, 'dup-slug-clone.toml')
    );

    const result = validateAll(merged);
    assert.equal(result.ok, false);
    assert.ok(
      result.errors.some((e) => e.toLowerCase().includes('duplicate') && e.includes('dup-slug')),
      `expected a duplicate slug error, got: ${JSON.stringify(result.errors)}`
    );
  } finally {
    fs.rmSync(merged, { recursive: true, force: true });
  }
});

test('validateAll: valid directory reports count and ok:true', () => {
  const dir = tmpDir('hal0-profiles-valid-');
  try {
    fs.copyFileSync(path.join(fixtures, 'thinking.toml'), path.join(dir, 'thinking.toml'));
    const result = validateAll(dir);
    assert.equal(result.ok, true, JSON.stringify(result.errors));
    assert.equal(result.count, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('profiles/: every file validates', () => {
  const result = validateAll(profilesDir);
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  const files = fs.readdirSync(profilesDir).filter((f) => f.endsWith('.toml'));
  assert.equal(result.count, files.length);
  assert.ok(result.count > 0);
});

test('a flag name inside a quoted value is a value, not a flag', async () => {
  const { deniedFlags, flagTokens } = await import('../../lib/validate.mjs');
  const flags = `-fa auto --chat-template-kwargs '{"note": "use -ngl 99"}' --grammar "root ::= -t"`;
  assert.deepEqual(deniedFlags(flags), []);
  assert.equal(flagTokens(flags).length, 6);
  assert.equal(deniedFlags(`${flags} -ngl 99`).length, 1);
});
