# hal0-profiles

Community model/runner profiles for [hal0](https://hal0.dev) — one TOML file per profile, schema-validated, PR-reviewed.

Full documentation (profile format, contribution flow) lands in a follow-up task. For now:

- Profiles live at `profiles/<slug>.toml`.
- `npm test` runs the validator's test suite.
- `npm run validate` validates all profiles in `profiles/` (or the given file paths).

Licensed under Apache-2.0.
