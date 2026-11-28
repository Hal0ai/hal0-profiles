# Contributing to hal0-profiles

## Submitting a profile

A registry profile is a hal0 tune. Export it from a box where it works, then add it here.

1. Export the profile from your hal0 box with `POST /api/profiles/{name}/export`. `hal0 profile show <name>` prints the same settings.
2. Fork this repo and add `profiles/<your-slug>.toml`, following the format in [README.md](README.md). Copy the keys of the exported `profile` object into `[tune]` unchanged. Fill in `[profile]`, `[runtime]` and `[[history]]` yourself. `slug` must match the filename stem and `^[a-z0-9][a-z0-9-]{2,63}$`.
3. Run `npm ci && npm run validate` and fix everything it reports. The validator prints the file, the field path, and what it expected against what it got.
4. Open a PR against `main` using the PR template. Say what the tune is for, what it trades away, and what hardware and model you used it on.

You can also use the web door at [hal0.dev/profiles/submit](https://hal0.dev/profiles/submit). It validates your profile in the browser and then continues on GitHub.

Do not put flags in `[tune].flags` that the README lists as refused (placement, hal0-managed flags, model facts). Do not put throughput, latency or memory numbers in the profile file. Those belong in bench data and are joined to the profile by `slug`. See "Bench numbers are a join, not a field" in the README.

Only maintainers set `first_party` and `seed`. `seed = true` is for files that reproduce a profile built into hal0, and `npm run check:seeds` compares them with hal0.

## Review policy

CI (`.github/workflows/validate.yml`) runs the validator's test suite and validates the changed profile files on every PR.

- **Green CI + returning submitter** (you've had a profile merged before): auto-mergeable.
- **First-time submitter**, or anything CI flags as anomalous: held for a maintainer to review by hand.

This mirrors the review policy used for the benchmark data repo. The queue is the PR list. The bar stays low for repeat contributors, and a human looks at first submissions.
