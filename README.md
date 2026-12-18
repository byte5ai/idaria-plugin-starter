<div align="center">

# idaria plugin starter

### Build your own [idaria](https://idaria.ai) plugin or channel, and package it into an uploadable ZIP with one command.

A ready-to-fork template with two working examples and a build script that turns
your code into the ZIP idaria Admin accepts. Clone it, fill in your logic,
ship it.

[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](./LICENSE)
[![Built for idaria](https://img.shields.io/badge/built%20for-idaria-2496ED.svg)](https://github.com/byte5ai/idaria)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

[**Main repo**](https://github.com/byte5ai/idaria) · [**Website**](https://idaria.ai) · [**Plugin hub**](https://hub.idaria.ai) · [**Quickstart**](#quickstart) · [**Release**](#release) · [**Docs**](#documentation)

🇩🇪 Diese Anleitung gibt es auch [auf Deutsch](./README.de.md).

</div>

---

idaria is an agentic OS: every capability, channel and model is a **plugin**
the host loads, configures and sandboxes at runtime. A plugin is only the
delivery form; agents are built in the Agent Builder and receive the tools of
the plugins an administrator grants them. This repository is a ready-to-fork
template with two working examples and a build script that turns your code into
the ZIP idaria Admin accepts.

---

## What you can build

A plugin's manifest `identity.kind` is one of:

| Kind | What it is | Example |
| --- | --- | --- |
| `integration` | Access to a system with its own secrets, offered as tools and services. | same shape as the tool example |
| `tool` | Tools with local logic, optionally with its own pages (browser and Teams tab), plus `agent_templates`. | [`examples/tool-plugin`](./examples/tool-plugin) |
| `skill` | A reusable procedure an agent can follow. | |
| `channel` | A surface (Discord, Slack, a webhook…) that routes user messages in and replies back out. | [`examples/channel`](./examples/channel) |
| `model` | A model, embeddings or transcription provider; only the kernel's model gateway calls it. | |
| `blueprint` | A blueprint: a kind of agent, selectable in the Agent Builder. | |
| `system-function` | A system function: infrastructure of idaria itself. | |
| `agent-template` | Only agent templates, no tools. | |

`agent` and `extension` are no kinds any more: the kernel refuses a package
that declares one (what used to be an `extension` declares `system-function`,
or `model` for a model provider).

All plugins share one contract: export an `async activate(...)` that returns a
handle with `close()`. The difference is what they declare in `manifest.yaml`
and which `ctx` accessors they use.

### The rules of the plugin boundary

The kernel rejects a plugin at upload that breaks them:

- **No personality.** No `persona`/`speaker`/`personality`/`system_prompt` in the
  manifest, no `skills` of `kind: prompt_partial`, no `AGENT.md` (except for
  kind `agent-template`). A plugin has no model loop of its own. The job a
  plugin used to carry ships as **`agent_templates`** (inactive presets, one
  per language) that an administrator turns into an agent.
- **Tools declare `side_effects`.** Every tool registered with
  `ctx.tools.register` has a `capabilities` entry with `side_effects: read |
  write | none`; without one it counts as `unknown`. `activate` returns
  `{ close }`, not a toolkit.
- **Models only via `ctx.llm`.** No raw model services (`anthropicClient@1`,
  `llm@1`, `llmProviderPool`), no own Anthropic/OpenAI client, no direct call
  to a model provider host.
- **Network only via `ctx.http`.** The kernel sandboxes the global `fetch`
  (`PLUGIN_EGRESS_MODE`); allowed hosts are `permissions.network.outbound`.
- **`compat.core`** starts at `">=2.4.0 <3.0"` for a new plugin: its lower
  bound equals the exact `@idaria/plugin-api` devDependency, and the build
  checks that (see [below](#the-sdk-packages-from-npm)). A host with
  plugin-api 2.x refuses a package whose range does not admit 2.x.

---

---

## Quickstart

```bash
# Node 22 is pinned via .nvmrc
nvm use            # or: install Node >= 20

npm ci             # the whole setup: toolchain + idaria SDK packages from npm

# Pick an example, build its upload ZIP:
npm run build:tool       # → examples/tool-plugin/out/acme-tool-hello-0.1.0.zip
npm run build:channel    # → examples/channel/out/acme-channel-webhook-0.1.0.zip

# …or test / typecheck / build everything:
npm test
npm run typecheck
npm run build
```

To try the plugin while you develop, upload the ZIP into your own idaria
instance: open **idaria Admin → Plugins → Store**, switch to the local tab and drop
the ZIP into the upload area. To publish it on the
[idaria Hub](https://hub.idaria.ai) for every idaria host, see
[Release](#release).

---

## How it fits together

```
your code (src/plugin.ts)
        │   esbuild bundle  (host-provided peers stay external)
        ▼
   dist/plugin.js  +  manifest.yaml  +  assets/
        │   zip
        ▼
   out/<id>-<version>.zip  ──upload──▶  idaria host
                                          loads dist/plugin.js
                                          calls activate(ctx[, core])
```

The host validates the manifest, checks permissions, and calls your
`activate`. Every external effect (secrets, network, filesystem, memory) is
handed to you through `ctx`, scoped to what your manifest declares.

---

## Repository layout

```
idaria-plugin-starter/
├── README.md / README.de.md     ← you are here
├── docs/en/ · docs/de/          ← full guides (bilingual)
├── scripts/build-zip.mjs        ← the esbuild→zip build (shared by examples)
├── scripts/sync-manifest-version.mjs ← `npm version` writes the version into manifest.yaml
├── scripts/lib/sdk-floor.mjs    ← SDK version = compat.core floor check
├── .github/workflows/publish.yml ← runs on a version tag, calls release.yml
├── .github/workflows/release.yml ← reusable: build, GitHub release, report to the Hub
├── tsconfig.base.json           ← shared compiler config
└── examples/
    ├── tool-plugin/             ← @acme/tool-hello (kind tool + agent templates)
    └── channel/                 ← @acme/channel-webhook
```

### The SDK packages from npm

`@idaria/plugin-api` and `@idaria/channel-sdk` are published on the public
npm registry. Each example lists the ones it imports as **exact**
`devDependencies` (`@idaria/plugin-api` `2.4.0` in both examples, plus
`@idaria/channel-sdk` `0.6.2` in the channel), so `npm ci` is the whole setup: no idaria checkout,
no token. They are only for compiling and testing. The build keeps them
`external`, the ZIP carries no `node_modules`, and at runtime the host supplies
its own copy. A channel also needs `@types/express`, as the example channel
has, because `CoreApi` takes its route types from `express`.

The exact `@idaria/plugin-api` devDependency **equals the lower bound of the
manifest's `compat.core`** (ADR 0405 in the idaria repo), so a plugin compiles
against the oldest host it claims to support. `npm run build` checks it and
fails on a mismatch. To use a newer API, raise both in one change
([01 · Getting started](./docs/en/01-getting-started.md#which-idaria-version-you-build-against)).

---

## Release

A repository made from this template releases its plugin with one command:

```bash
npm version minor && git push --follow-tags
```

### One-time setup

1. Keep one plugin in the repository. Delete the example you do not build on
   (`examples/channel` or `examples/tool-plugin`) and run `npm install`, so
   the lockfile follows. A repository releases one plugin, and `npm version`
   stops when it finds more than one.
2. Sign in at the [idaria Hub](https://hub.idaria.ai) and pick your
   organization.
3. Open **Account → Plugins** and connect the GitHub repository of your plugin.
4. The Hub operator approves your organization. Until then the Hub stores
   your versions and leaves them out of the public index. After the approval
   they are listed, and you do not have to release again.

You need no token and no repository secret. `.github/workflows/publish.yml`
comes with the template and works without changes.

### What the command does

`npm version minor` raises the version in the root `package.json`.
`scripts/sync-manifest-version.mjs` then writes the same version into the
plugin's `manifest.yaml` (`identity.version`), into the plugin's
`package.json` and into the lockfile. npm commits these files and tags the
commit `v<version>`. `git push --follow-tags` pushes the commit and the tag.
Use `patch`, `minor` or `major`. The root `package.json` still carries the
version of the template, so name your first version yourself, for example
`npm version 1.0.0`.

The tag starts `.github/workflows/publish.yml`. It calls the reusable workflow
[`release.yml`](./.github/workflows/release.yml) of
`byte5ai/idaria-plugin-starter`, which does the following:

1. It installs with `npm ci` and builds the ZIP with `npm run build`.
2. It stops unless the build produced exactly one ZIP, and unless the tag
   (`v1.2.3` or `1.2.3`), `identity.version` in `manifest.yaml` and `version`
   in `package.json` are equal.
3. It creates the GitHub release for the tag with generated notes and attaches
   the ZIP. If the release already exists, it adds the ZIP only when the
   release has none. A ZIP that is already published is never replaced.
4. It requests a GitHub OIDC token for the Hub and reports the tag to
   `POST <hub-url>/api/releases`. The Hub knows the repository from the token,
   fetches the ZIP from the GitHub release, checks it and stores the version.
5. It writes the plugin id, the version, the `sha256` and the Hub URL into the
   job summary and says whether the version is listed. A version that is
   stored and waits for the approval of your organization shows up as a
   warning. The job still succeeds.

A published version is immutable. To ship a change, release a new version.

### Inputs of the reusable workflow

| Input | Default | Meaning |
| --- | --- | --- |
| `hub-url` | `https://registry.idaria.ai` | The Hub that gets the release. |
| `working-directory` | `.` | Directory to build in. The build has to produce exactly one ZIP below it. |
| `node-version` | `22` | Node.js version for the build, the same as in `.nvmrc` and CI. |

To release to your own Hub, set its URL in `.github/workflows/publish.yml`:

```yaml
jobs:
  release:
    uses: byte5ai/idaria-plugin-starter/.github/workflows/release.yml@main
    with:
      hub-url: https://hub.example.com
```

The workflow requests the OIDC token for exactly this URL, so use the URL
under which that Hub is reachable.

### Private repositories

The Hub fetches the ZIP from the GitHub release. With a private repository
that works only if the GitHub token of the Hub operator can read the
repository. Ask the operator of your Hub before you rely on it.

---

## Documentation

| Guide | English | Deutsch |
| --- | --- | --- |
| Getting started | [01](./docs/en/01-getting-started.md) | [01](./docs/de/01-erste-schritte.md) |
| Build a capability plugin | [02](./docs/en/02-build-a-capability-plugin.md) | [02](./docs/de/02-faehigkeits-plugin-bauen.md) |
| Build a channel | [03](./docs/en/03-build-a-channel.md) | [03](./docs/de/03-channel-bauen.md) |
| Manifest & packaging | [04](./docs/en/04-manifest-and-packaging.md) | [04](./docs/de/04-manifest-und-packaging.md) |

---

## License

[MIT](./LICENSE). Fork it, ship it, sell it. Replace the `@acme/*`
placeholders and the `authors` block with your own before you publish.
