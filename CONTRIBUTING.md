# Contributing to hal0-profiles

## Submitting a profile

Right now the submission path is manual, plain git:

1. Fork this repo.
2. Add `profiles/<your-slug>.toml`, following the format documented in [README.md](README.md). `slug` must match the filename stem and match `^[a-z0-9][a-z0-9-]{2,63}$`.
3. Run `npm install && npm run validate` locally and fix everything it reports before opening a PR — the validator prints file, field path, and expected-vs-got for every error.
4. Open a PR against `main` using the PR template. Fill in what the profile trades, the hardware you tested on, and (if the profile's history note references a measurement) the exact `hal0 bench` invocation used to produce it.

Do not include bench numbers (tps, TTFT, memory) in the profile file itself — those belong in bench data and join to the profile by `slug` at build time. See the "Bench numbers are a join, not a field" section in the README.

## Review policy

CI (`.github/workflows/validate.yml`) runs the validator's test suite and validates the changed profile files on every PR.

- **Green CI + returning submitter** (you've had a profile merged before): auto-mergeable.
- **First-time submitter**, or anything CI flags as anomalous: held for a maintainer to review by hand.

This mirrors the review policy used for the benchmark data repo — the queue is just the PR list, and the goal is to keep the bar low for repeat contributors while a human looks at first submissions.

## Submission doors are coming

The manual fork-and-PR flow above is not meant to be permanent — don't build tooling that assumes it's the only way in. Two more doors are planned:

- **CLI:** `hal0 profile share` — device-flow GitHub auth, then the CLI forks, branches, and opens the PR for you.
- **Web upload:** a page on hal0.dev — sign in with GitHub, submit the profile through a form, and a GitHub App opens the PR on your behalf (you're credited as author).

Both will land as thin wrappers around the same validation and review flow described above; the manual path will keep working after they ship.
