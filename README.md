<div align="center">

# idaria plugin starter

### Build your own [idaria](https://idaria.ai) plugin or channel, and package it into an uploadable ZIP with one command.

A ready-to-fork template with two working examples and a build script that turns
your code into the ZIP the idaria admin UI accepts. Clone it, fill in your logic,
ship it.

[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](./LICENSE)
[![Built for idaria](https://img.shields.io/badge/built%20for-idaria-2496ED.svg)](https://github.com/byte5ai/idaria)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

[**Main repo**](https://github.com/byte5ai/idaria) · [**Website**](https://idaria.ai) · [**Plugin hub**](https://hub.idaria.ai) · [**Quickstart**](#quickstart) · [**Docs**](#documentation)

🇩🇪 Diese Anleitung gibt es auch [auf Deutsch](./README.de.md).

</div>

---

idaria is an agentic OS: every capability, channel and model is a **plugin**
the host loads, configures and sandboxes at runtime. A plugin is only the
delivery form; agents are built in the Agent Builder and receive the tools of
the plugins an administrator grants them. This repository is a ready-to-fork
template with two working examples and a build script that turns your code into
the ZIP the idaria admin UI accepts.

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
| `archetype` | A blueprint: a kind of agent, selectable in the Agent Builder. | |
| `system-module` | A system function: infrastructure of idaria itself. | |
| `agent-template` | Only agent templates, no tools. | |

`agent` and `extension` are no kinds any more: the kernel refuses a package
that declares one (what used to be an `extension` declares `system-module`,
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
- **`compat.core`** starts at `">=1.120.0 <2.0"` for a new plugin: its lower
  bound equals the exact `@idaria/plugin-api` devDependency, the build checks
  that (see [below](#the-sdk-packages-from-npm)), and 1.120.0 is the first
  version on npm. (The new kinds and `agent_templates` need hosts from 1.78.0.)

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

Then open the idaria **admin UI → Store → Upload** and drop the ZIP in.

> ℹ️ Two ways to ship a plugin. Upload the ZIP in the admin UI, or publish it to
> the **idaria Hub** at [hub.idaria.ai](https://hub.idaria.ai) and install it
> from there on any host. The ZIP you build here is exactly what both accept.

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
├── scripts/lib/sdk-floor.mjs    ← SDK version = compat.core floor check
├── tsconfig.base.json           ← shared compiler config
└── examples/
    ├── tool-plugin/             ← @acme/tool-hello (kind tool + agent templates)
    └── channel/                 ← @acme/channel-webhook
```

### The SDK packages from npm

`@idaria/plugin-api` and `@idaria/channel-sdk` are published on the public
npm registry. Each example lists the ones it imports as **exact**
`devDependencies` (`@idaria/plugin-api` `1.135.0` in the tool example, which
uses access scopes, and `1.120.0` plus `@idaria/channel-sdk` `0.3.28` in the
channel), so `npm ci` is the whole setup: no idaria checkout,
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

## Documentation

| Guide | English | Deutsch |
| --- | --- | --- |
| Getting started | [01](./docs/en/01-getting-started.md) | [01](./docs/de/01-erste-schritte.md) |
| Build a capability plugin | [02](./docs/en/02-build-a-capability-plugin.md) | [02](./docs/de/02-capability-plugin-bauen.md) |
| Build a channel | [03](./docs/en/03-build-a-channel.md) | [03](./docs/de/03-channel-bauen.md) |
| Manifest & packaging | [04](./docs/en/04-manifest-and-packaging.md) | [04](./docs/de/04-manifest-und-packaging.md) |

---

## License

[MIT](./LICENSE). Fork it, ship it, sell it. Replace the `@acme/*`
placeholders and the `authors` block with your own before you publish.
