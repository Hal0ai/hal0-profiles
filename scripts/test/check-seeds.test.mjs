import test from 'node:test';
import assert from 'node:assert/strict';
import { compareSeeds } from '../check-seeds.mjs';

const upstream = {
  chat: { flags: '-fa auto', ctx_size: 32768, vision: 'auto', intent: 'Chat' },
  kokoro: { intent: 'Kokoro TTS' },
};
const good = {
  chat: { seed: true, tune: { flags: '-fa auto', ctx_size: 32768, vision: 'auto', intent: 'Chat' } },
  kokoro: { seed: true, tune: { intent: 'Kokoro TTS' } },
  thinking: { seed: false, tune: { flags: '--reasoning on' } },
};

test('compareSeeds: matching seeds, extra non-seed file: no differences', () => {
  assert.deepEqual(compareSeeds(upstream, good), []);
});

test('compareSeeds: upstream seed with no registry file', () => {
  const { kokoro, ...rest } = good;
  const diffs = compareSeeds(upstream, rest);
  assert.equal(diffs.length, 1);
  assert.match(diffs[0], /kokoro.*no profiles\/kokoro\.toml/);
});

test('compareSeeds: registry file not marked seed', () => {
  const diffs = compareSeeds(upstream, { ...good, chat: { ...good.chat, seed: false } });
  assert.equal(diffs.length, 1);
  assert.match(diffs[0], /profile\.seed.*expected true/);
});

test('compareSeeds: changed value, missing key and extra key are each reported', () => {
  const registry = {
    ...good,
    chat: { seed: true, tune: { flags: '-fa on', vision: 'auto', intent: 'Chat', speculation: 'off' } },
  };
  const diffs = compareSeeds(upstream, registry);
  assert.equal(diffs.length, 3);
  assert.ok(diffs.some((d) => d.includes('tune.flags') && d.includes('"-fa auto"') && d.includes('"-fa on"')));
  assert.ok(diffs.some((d) => d.includes('tune.ctx_size') && d.includes('missing')));
  assert.ok(diffs.some((d) => d.includes('tune.speculation') && d.includes('not in upstream')));
});

test('compareSeeds: value types matter (number vs string)', () => {
  const registry = { ...good, chat: { seed: true, tune: { ...good.chat.tune, ctx_size: '32768' } } };
  assert.equal(compareSeeds(upstream, registry).length, 1);
});

test('compareSeeds: registry seed that does not exist upstream', () => {
  const diffs = compareSeeds(upstream, { ...good, extra: { seed: true, tune: { flags: '-fa auto' } } });
  assert.equal(diffs.length, 1);
  assert.match(diffs[0], /extra\.toml.*no seed named "extra"/);
});
