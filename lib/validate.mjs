import fs from 'node:fs';
import path from 'node:path';
import { parse as parseToml } from 'smol-toml';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const schemaPath = new URL('../schema/profile.schema.json', import.meta.url);
const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));

const ajv = new Ajv2020({ allErrors: true, strict: true, verbose: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{2,63}$/;

/**
 * Recursively converts any TomlDate/Date instances found in a parsed TOML
 * value into plain `YYYY-MM-DD` strings so ajv's `format: date` can check
 * them. smol-toml parses TOML local dates as Date subclasses, not strings.
 */
function stringifyDates(value) {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  if (Array.isArray(value)) {
    return value.map(stringifyDates);
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      out[key] = stringifyDates(val);
    }
    return out;
  }
  return value;
}

function ajvErrorToMessage(file, err) {
  const base = err.instancePath ? err.instancePath.slice(1).replace(/\//g, '.') : '';
  let field = base || '(root)';
  let message = err.message;

  if (err.keyword === 'required') {
    field = base ? `${base}.${err.params.missingProperty}` : err.params.missingProperty;
  } else if (err.keyword === 'additionalProperties') {
    field = base ? `${base}.${err.params.additionalProperty}` : err.params.additionalProperty;
  } else if (err.keyword === 'enum') {
    const allowed = err.params.allowedValues.join('|');
    message = `must be one of ${allowed} (got ${JSON.stringify(err.data)})`;
  } else if (err.keyword === 'type') {
    message = `must be ${err.params.type} (got ${JSON.stringify(err.data)})`;
  }

  return `${file}: ${field}: ${message}`;
}

/**
 * Validates a single profile TOML file: parses it, checks it against the
 * JSON Schema, and applies the cross-checks that a schema alone can't
 * express (filename/slug match, schema version, history ordering).
 *
 * @param {string} filePath
 * @returns {{ ok: true, profile: object } | { ok: false, errors: string[] }}
 */
export function validateFile(filePath) {
  const file = path.basename(filePath);
  const errors = [];
  let raw;

  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch (err) {
    return { ok: false, errors: [`${file}: (file): could not read file: ${err.message}`] };
  }

  let parsed;
  try {
    parsed = parseToml(raw);
  } catch (err) {
    return { ok: false, errors: [`${file}: (toml): failed to parse TOML: ${err.message}`] };
  }

  const forSchema = stringifyDates(parsed);
  const valid = validateSchema(forSchema);
  if (!valid) {
    for (const err of validateSchema.errors) {
      errors.push(ajvErrorToMessage(file, err));
    }
  }

  // Cross-checks that need the parsed object, not just the schema.
  if (parsed.schema !== 1) {
    errors.push(`${file}: schema: expected 1, got ${JSON.stringify(parsed.schema)}`);
  }

  const slug = parsed.profile?.slug;
  if (typeof slug === 'string') {
    const stem = file.replace(/\.toml$/, '');
    if (slug !== stem) {
      errors.push(
        `${file}: profile.slug: must equal filename stem "${stem}", got "${slug}"`
      );
    }
    if (!SLUG_PATTERN.test(slug)) {
      errors.push(
        `${file}: profile.slug: must match ${SLUG_PATTERN}, got "${slug}"`
      );
    }
  }

  const history = parsed.history;
  if (Array.isArray(history) && history.length > 0) {
    for (let i = 1; i < history.length; i++) {
      const prev = history[i - 1]?.v;
      const cur = history[i]?.v;
      if (typeof prev === 'number' && typeof cur === 'number' && !(prev > cur)) {
        errors.push(
          `${file}: history[${i}].v: must be strictly descending (newest first); ` +
            `history[${i - 1}].v=${prev} is not greater than history[${i}].v=${cur}`
        );
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, profile: parsed };
}

/**
 * Validates every `*.toml` file directly inside `dir`, plus a cross-file
 * check that no two profiles declare the same slug.
 *
 * @param {string} dir
 * @returns {{ ok: boolean, errors: string[], count: number }}
 */
export function validateAll(dir) {
  const entries = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.toml'))
    .map((e) => e.name)
    .sort();

  const errors = [];
  const slugToFiles = new Map();

  for (const name of entries) {
    const filePath = path.join(dir, name);
    const result = validateFile(filePath);
    if (!result.ok) {
      errors.push(...result.errors);
    }

    // Track slugs from every parseable file (even ones with other errors)
    // so a duplicate slug is reported even when one of the offending files
    // also fails an unrelated check (e.g. filename mismatch).
    let slug;
    try {
      const parsed = parseToml(fs.readFileSync(filePath, 'utf8'));
      slug = parsed?.profile?.slug;
    } catch {
      // unparseable files already produced a "(toml)" error above.
    }
    if (typeof slug === 'string') {
      if (!slugToFiles.has(slug)) {
        slugToFiles.set(slug, []);
      }
      slugToFiles.get(slug).push(name);
    }
  }

  for (const [slug, files] of slugToFiles.entries()) {
    if (files.length > 1) {
      errors.push(
        `${files.join(', ')}: profile.slug: duplicate slug "${slug}" used by multiple files (${files.join(', ')})`
      );
    }
  }

  return { ok: errors.length === 0, errors, count: entries.length };
}
