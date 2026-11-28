## What is this tune for, and what does it trade?

<!-- e.g. "Longer context for slower prefill", "Deterministic sampling for agent loops" -->

## Where did it come from?

<!-- Exported from a box with POST /api/profiles/{name}/export or the dashboard? Which hal0 version? Which model and hardware did you use it with? -->

## Checklist

- [ ] I ran `npm run validate` and it reported `✓ N profiles valid`
- [ ] `[tune]` is the exported `profile` object's keys, unchanged
- [ ] `tune.flags` has no placement, hal0-managed or model-fact flags (see the README table)
- [ ] The file has no throughput, latency or memory numbers
- [ ] `history` is newest-first and `history[0].v` matches the version I'm introducing
- [ ] `profile.slug` matches the filename (`profiles/<slug>.toml`)
