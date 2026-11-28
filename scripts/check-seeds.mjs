#!/usr/bin/env node
// Compares the registry's seed profiles with the ones built into hal0.
//
//   npm run check:seeds                  # fetch hal0's seed_profiles.toml from GitHub
//   npm run check:seeds -- path-or-url   # compare against a local file or another URL
//
// Every upstream seed must have profiles/<name>.toml with seed = true and an
// identical [tune]; every registry file with seed = true must exist upstream.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { parse as parseToml } from 'smol-toml';

export const DEFAULT_SOURCE =
  'https://raw.githubusercontent.com/Hal0ai/hal0/main/src/hal0/config/data/seed_profiles.toml';
const TIMEOUT_MS = 15_000;

/**
 * Compares upstream seeds with registry profiles. Pure: no I/O.
 *
 * @param {Record<string, object>} upstream  name -> table from `[profile.<name>]`
 * @param {Record<string, { seed: boolean, tune: object }>} registry  slug -> parsed registry profile summary
 * @returns {string[]} one line per difference; empty when they agree
 */
export function compareSeeds(upstream, registry) {
  const diffs = [];
  for (const name of Object.keys(upstream).sort()) {
    const file = `profiles/${name}.toml`;
    const entry = registry[name];
    if (!entry) {
      diffs.push(`${name}: upstream seed has no ${file}`);
      continue;
    }
    if (entry.seed !== true) {
      diffs.push(`${file}: profile.seed: expected true (upstream has a seed named "${name}"), got ${JSON.stringify(entry.seed)}`);
    }
    const up = upstream[name] ?? {};
    const tune = entry.tune ?? {};
    for (const key of Object.keys(up).sort()) {
      if (!(key in tune)) {
        diffs.push(`${file}: tune.${key}: missing; upstream has ${JSON.stringify(up[key])}`);
      } else if (!isDeepStrictEqual(up[key], tune[key])) {
        diffs.push(
          `${file}: tune.${key}: expected ${JSON.stringify(up[key])} (upstream), got ${JSON.stringify(tune[key])}`
        );
      }
    }
    for (const key of Object.keys(tune).sort()) {
      if (!(key in up)) {
        diffs.push(`${file}: tune.${key}: not in upstream seed; got ${JSON.stringify(tune[key])}`);
      }
    }
  }
  for (const slug of Object.keys(registry).sort()) {
    if (registry[slug].seed === true && !Object.hasOwn(upstream, slug)) {
      diffs.push(`profiles/${slug}.toml: profile.seed: true, but hal0 has no seed named "${slug}"`);
    }
  }
  return diffs;
}

/** Reads every profiles/*.toml into slug -> { seed, tune }, keyed by filename stem. */
export function loadRegistry(dir) {
  const out = {};
  for (const name of fs.readdirSync(dir).filter((f) => f.endsWith('.toml')).sort()) {
    const parsed = parseToml(fs.readFileSync(path.join(dir, name), 'utf8'));
    out[name.replace(/\.toml$/, '')] = {
      seed: parsed.profile?.seed ?? false,
      tune: parsed.tune ?? {},
    };
  }
  return out;
}

async function readSource(source) {
  if (/^https?:\/\//.test(source)) {
    const res = await fetch(source, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`GET ${source}: HTTP ${res.status}`);
    return res.text();
  }
  return fs.readFileSync(source, 'utf8');
}

async function main() {
  const source = process.argv[2] ?? DEFAULT_SOURCE;
  let text;
  try {
    text = await readSource(source);
  } catch (err) {
    console.error(`check-seeds: could not read ${source}: ${err.message}`);
    process.exit(2);
  }
  const upstream = parseToml(text).profile ?? {};
  const registry = loadRegistry(fileURLToPath(new URL('../profiles', import.meta.url)));
  const diffs = compareSeeds(upstream, registry);
  if (diffs.length > 0) {
    for (const line of diffs) console.error(line);
    console.error(`✗ ${diffs.length} difference${diffs.length === 1 ? '' : 's'} from ${source}`);
    process.exit(1);
  }
  console.log(`✓ ${Object.keys(upstream).length} seeds match ${source}, 0 differences`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
