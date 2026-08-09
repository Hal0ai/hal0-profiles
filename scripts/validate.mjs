#!/usr/bin/env node
import { validateFile, validateAll } from '../lib/validate.mjs';

const args = process.argv.slice(2);

function main() {
  if (args.length === 0) {
    const result = validateAll('profiles');
    if (!result.ok) {
      for (const err of result.errors) {
        console.error(err);
      }
      process.exit(1);
    }
    console.log(`✓ ${result.count} profiles valid`);
    return;
  }

  const allErrors = [];
  let count = 0;
  for (const file of args) {
    const result = validateFile(file);
    count++;
    if (!result.ok) {
      allErrors.push(...result.errors);
    }
  }

  if (allErrors.length > 0) {
    for (const err of allErrors) {
      console.error(err);
    }
    process.exit(1);
  }

  console.log(`✓ ${count} profiles valid`);
}

main();
