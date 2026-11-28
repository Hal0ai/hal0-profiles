# hal0-profiles

A registry of [hal0](https://hal0.dev) profiles: one TOML file per profile, checked by a schema and by CI, reviewed through pull requests. The gallery at [hal0.dev/profiles](https://hal0.dev/profiles) is built from this repo.

## What is a registry profile?

A hal0 profile is a tune: the settings a slot launches a model with. It carries free llama-server flags, a context size, reasoning defaults, vision and speculation switches, and optionally a runner. A registry profile is that tune, unchanged, plus the metadata the gallery needs: a title, a summary, an author, the runtime family it is for, and a version history.

Registry files describe the tune only. Which model runs, and on which device, is decided by the slot that uses the profile.

## Profile format

One TOML file per profile at `profiles/<slug>.toml`. Schema version 2, which needs hal0 1.5.0 or later. The file `schema/profile.schema.json` is the machine-readable contract.

```toml
schema = 2

[profile]
slug = "thinking"                 # ^[a-z0-9][a-z0-9-]{2,63}$ ; must equal the filename stem
title = "Reasoning on, 32K"
summary = "One or two plain sentences on what the tune does."
intent = "chat"                   # chat | coding | agent | utility | memory | vision | embedding | reranking | tts | stt | image
author = "hal0"                   # GitHub handle, no leading @
first_party = true                # optional, default false; maintainers only
seed = true                       # optional, default false; true only for a built-in hal0 profile (needs first_party = true)

[runtime]
family = "llama-server"           # llama-server | flm | kokoro | moonshine | qwen3tts | comfyui | halogen
min_hal0 = "1.5.0"                # optional, MAJOR.MINOR.PATCH

[tune]                            # the hal0 profile body, key for key; every key is optional
flags = "-fa auto -b 2048 -ub 512 --temp 1.0"   # free llama-server flags only, see below
ctx_size = 32768                  # context window, 128 to 16777216
enable_thinking = true            # request-time reasoning default
reasoning_effort = "medium"       # default | minimal | low | medium | high | xhigh | max
reasoning_budget = -1             # -1 for unlimited, or a token count
vision = "off"                    # auto | off
speculation = "auto"              # auto | off | ngram
runner = "xdna"                   # optional; a runner registry key, never an image ("halogen" needs family = "halogen")
cloned_from = "utility"           # the profile this one was cloned from
intent = "Reasoning-ON workload"  # the free-text intent hal0 stores with the profile

[model]                           # optional
id = "lfm2.5-2.6b"                # the model this tune was made for
compatible = ["other-model-id"]   # optional

[[history]]                       # required, newest first; history[0].v is the current version
v = 1
date = 2026-11-28
note = "what changed"
```

Rules the validator enforces on top of the schema:

- `profile.slug` equals the filename stem, and no two files share a slug.
- `history[].v` is strictly descending.
- A profile that is not a seed sets at least one `[tune]` key other than `intent` and `cloned_from`. A profile without a tune is only a name.
- `profile.seed = true` requires `profile.first_party = true`.
- `tune.runner = "halogen"` requires `runtime.family = "halogen"`, and the other way round.
- For `runtime.family = "llama-server"`, `tune.flags` must not contain the flags listed next.

## What `flags` may not carry

`flags` holds free llama-server flags such as KV cache types, batch sizes, sampling, `--parallel` and reasoning options. hal0 refuses a profile whose flags contain any of these:

| Flags | Why | Use instead |
| --- | --- | --- |
| `-ngl`, `--gpu-layers`, `--n-gpu-layers`, `-dev`, `--device`, `-t`, `--threads` | Placement belongs to the slot. | Set it on the slot. |
| `-m`, `--model`, `--host`, `--port`, `-a`, `--alias` | hal0 sets these itself. | Nothing. |
| `-c`, `--ctx-size` | hal0 sets the context size from the profile. | `tune.ctx_size` |
| `--jinja`, `--no-jinja`, `--chat-template`, `--chat-template-file` | Model facts that hal0 resolves. | Nothing. |
| `--mmproj`, `--mmproj-url`, `--mmproj-auto`, `--no-mmproj`, `--no-mmproj-auto` | Model facts. | `tune.vision` |
| `--spec-type` | Model fact. | `tune.speculation` |

The check is a first screen. It splits `flags` on whitespace, takes the part of each flag before any `=`, treats `_` as `-`, and matches exactly, so `--chat-template-kwargs`, `--threads-batch` and `-ctk` are allowed and a value such as the `-1` in `--reasoning-budget -1` is not taken for a flag. hal0's own import is the authority and may refuse more than this repo does. The list is exported as `FLAG_DENYLIST` from `lib/validate.mjs`.

## The three groups in `profiles/`

- **Built-ins reproduced for reference** (`seed = true`): `chat`, `agent`, `utility`, `memory`, `coding`, `embedding`, `reranking`, `cpu-chat`, `flm`, `kokoro`, `moonshine`, `qwen3-tts`, `comfyui`, `brain`, `halogen`, `xdna`. These are already on every hal0 box and cannot be edited there. To customise one, clone it with `hal0 profile create <new-name> --from <seed>`. `npm run check:seeds` keeps these files equal to hal0's own.
- **hal0's published addons**: `chat-long-context`, `dense`, `moe`, `thinking`. They reproduce the addon profiles hal0 publishes in its own repo under `community/addons/`.
- **Contributed tunes**: everything else, for example `utility-capped`, a tune from hal0's reference box.

## Using a profile

Either way works:

- Open the profile on [hal0.dev/profiles](https://hal0.dev/profiles). The gallery builds a `.hal0profile.json` envelope from `[tune]`. Import it in the dashboard under Profiles, then Import.
- Copy the `[tune]` keys into a `[profile.<name>]` table in `/etc/hal0/profiles.toml`.

## Bench numbers are a join, not a field

Profile files never carry throughput, latency or memory numbers. Those live in separate bench data and are joined to a profile by `slug` when the site is built. A profile says how to run something; bench data says how well it ran. This keeps a profile's history to configuration changes and lets many bench runs accumulate against one profile.

## Repo layout

```
hal0-profiles/
  README.md                      # this file
  CONTRIBUTING.md                # submission guide
  LICENSE                        # Apache-2.0
  package.json                   # smol-toml, ajv, ajv-formats; test, validate, check:seeds
  schema/profile.schema.json     # JSON Schema (draft 2020-12) for the parsed TOML
  lib/validate.mjs               # parse, schema, cross-checks, flag screen
  scripts/validate.mjs           # CLI: validate file args, or all profiles with none
  scripts/check-seeds.mjs        # compares the seed files with hal0's seed profiles
  scripts/test/                  # tests and fixtures
  profiles/<slug>.toml           # one file per profile
  .github/workflows/validate.yml # CI: validates changed profiles on PRs, all on push to main
  .github/pull_request_template.md
```

## Validating

```
npm ci
npm test                                          # the validator's own test suite
npm run validate                                  # validates every profile in profiles/
npm run validate -- profiles/thinking.toml        # validate specific files
npm run check:seeds                               # compare the seed files with hal0
npm run check:seeds -- path/or/url.toml           # compare against another copy
```

`npm run check:seeds` downloads `src/hal0/config/data/seed_profiles.toml` from the hal0 repository on GitHub (15 second timeout). It exits 1 and prints one line per difference when a seed is missing, extra, not marked `seed = true`, or has a `[tune]` that differs key for key. It is not part of CI or `npm test`, which do not use the network.

## License

Apache-2.0.
