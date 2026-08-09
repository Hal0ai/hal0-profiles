import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateFile, validateAll } from '../../lib/validate.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtures = path.join(__dirname, 'fixtures');
const profilesDir = path.join(__dirname, '..', '..', 'profiles');

test('valid profile fixture validates successfully', () => {
  const result = validateFile(path.join(fixtures, 'strix-mtp-max.toml'));
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.equal(result.profile.profile.slug, 'strix-mtp-max');
});

test('bad-slug-mismatch.toml: slug must equal filename stem', () => {
  const result = validateFile(path.join(fixtures, 'bad-slug-mismatch.toml'));
  assert.equal(result.ok, false);
  assert.ok(
    result.errors.some((e) => e.includes('profile.slug')),
    `expected an error naming profile.slug, got: ${JSON.stringify(result.errors)}`
  );
});

test('bad-intent.toml: intent must be one of the enum values', () => {
  const result = validateFile(path.join(fixtures, 'bad-intent.toml'));
  assert.equal(result.ok, false);
  assert.ok(
    result.errors.some((e) => e.includes('profile.intent')),
    `expected an error naming profile.intent, got: ${JSON.stringify(result.errors)}`
  );
  assert.ok(
    result.errors.some((e) => e.includes('profile.intent') && e.includes('"gaming"')),
    `expected the error to include the got-value "gaming", got: ${JSON.stringify(result.errors)}`
  );
});

test('bad-missing-args.toml: [args] table is required', () => {
  const result = validateFile(path.join(fixtures, 'bad-missing-args.toml'));
  assert.equal(result.ok, false);
  assert.ok(
    result.errors.some((e) => e.includes('args')),
    `expected an error naming args, got: ${JSON.stringify(result.errors)}`
  );
});

test('bad-history-order.toml: history must be strictly descending by v', () => {
  const result = validateFile(path.join(fixtures, 'bad-history-order.toml'));
  assert.equal(result.ok, false);
  assert.ok(
    result.errors.some((e) => e.includes('history')),
    `expected an error naming history, got: ${JSON.stringify(result.errors)}`
  );
});

test('bad-extra-field.toml: unknown fields are rejected', () => {
  const result = validateFile(path.join(fixtures, 'bad-extra-field.toml'));
  assert.equal(result.ok, false);
  assert.ok(
    result.errors.some((e) => e.includes('downloads')),
    `expected an error naming downloads, got: ${JSON.stringify(result.errors)}`
  );
});

test('validateAll: rejects duplicate slugs across files in a directory', () => {
  const merged = fs.mkdtempSync(path.join(os.tmpdir(), 'hal0-profiles-dup-'));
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

  fs.rmSync(merged, { recursive: true, force: true });
});

test('validateAll: valid directory reports count and ok:true', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hal0-profiles-valid-'));
  fs.copyFileSync(
    path.join(fixtures, 'strix-mtp-max.toml'),
    path.join(dir, 'strix-mtp-max.toml')
  );

  const result = validateAll(dir);
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.equal(result.count, 1);

  fs.rmSync(dir, { recursive: true, force: true });
});

test('seed profiles directory: all 8 profiles validate', () => {
  const result = validateAll(profilesDir);
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.equal(result.count, 8);
});
