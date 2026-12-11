# 01 · Getting started

This page gets you from a fresh clone to an uploadable ZIP.

## Prerequisites

- **Node ≥ 20** (the repo pins **22** via `.nvmrc`; run `nvm use`).
- The **`zip`** CLI (preinstalled on macOS/Linux; on Windows use `7z` or
  PowerShell `Compress-Archive` and adjust `scripts/build-zip.mjs`).
- Access to an **idaria host** with the admin UI, to install what you build.

## Install

```bash
git clone https://github.com/byte5ai/idaria-plugin-starter.git
cd idaria-plugin-starter
nvm use
npm ci
```

`npm ci` is the whole setup. It installs an npm **workspace**: the shared
toolchain (`typescript`, `esbuild`, `@types/node`) lives at the root, and
every example under `examples/*` gets the idaria SDK packages it compiles
against (`@idaria/plugin-api`, and `@idaria/channel-sdk` for a channel) from
the public npm registry. No idaria checkout, no token.

## The mental model

A plugin is a folder that builds into a ZIP containing:

- `dist/plugin.js` — your bundled code, exporting `activate(...)`.
- `manifest.yaml` — who you are, what you need, what you expose.
- optional `assets/` (and `skills/` for kind `skill`).

When you upload and install the ZIP, the idaria host:

1. reads `manifest.yaml` and validates it,
2. checks `compat.core` against its own `@idaria/plugin-api` version and
   refuses the package if the range excludes it (see below),
3. records the permissions you declared and asks the administrator to grant the
   ones that need consent (public paths, SQL, …),
4. dynamically imports `dist/plugin.js`,
5. calls `activate(ctx)` (or `activate(ctx, core)` for a channel), then your
   optional `verifyConnection(ctx)` export,
6. keeps the returned handle and calls `close()` on deactivate, uninstall or
   shutdown.

You never reach for globals like `process.env` or raw `fetch` (the kernel sandboxes it; network goes through `ctx.http`, models through `ctx.llm`). Everything is on
`ctx`, scoped to your plugin:

| You need… | Use… | Provisioned when… |
| --- | --- | --- |
| A secret (token, key) | `await ctx.secrets.require('x')` | declared as a `type: secret` setup field |
| A config value | `ctx.config.get<T>('x')` | declared as a setup field |
| To register a tool | `ctx.tools.register(spec, handler, options?)` | always (capability plugins) |
| To mount HTTP routes | `ctx.routes.register(prefix, router, { auth, body })` | always; `auth` other than `'session'` needs a granted `permissions.public_paths` entry |
| To list a page (Teams tab, Hub card) | `ctx.uiRoutes.register({ routeId, path, title })` | always |
| To show a status badge | `ctx.status.report({ state, title })` | always |
| Outbound HTTP | `ctx.http.fetch(url)` | `permissions.network.outbound` is non-empty |
| A capability of another plugin | `ctx.services.get(name)` / `getOptional(name)` | `name` declared under `requires` / `optional_requires` |
| To offer a capability | `ctx.services.provide(name, impl)` | always; list it under `provides` so consumers can `requires` it |

Optional accessors (`ctx.http`, `ctx.llm`, …) are `undefined`
unless the manifest declares the permission that gates them. Guard with
`if (ctx.http)`. The full surface is in the declarations of
[`@idaria/plugin-api`](https://www.npmjs.com/package/@idaria/plugin-api)
(`node_modules/@idaria/plugin-api/dist/index.d.ts` after `npm ci`).

## What kind of plugin you build

A plugin is only the delivery form; `identity.kind` says what it delivers:
`integration`, `tool`, `skill`, `channel`, `model`, `archetype`,
`system-module` or `agent-template`. The kinds `agent` and `extension` are
gone, and the kernel refuses a package that declares one: a plugin has no personality and no model loop of its own, it delivers
tools and the agent speaks. See [02](./02-build-a-capability-plugin.md#what-a-plugin-is-and-what-it-is-not).

## Which idaria version you build against

`@idaria/plugin-api` is the contract between your plugin and the host. It
is versioned with SemVer and only grows within 1.x. It is published on npm,
and each example pins it as an **exact** `devDependency` (this repo:
**`@idaria/plugin-api` 1.135.0** in the tool example, which uses access
scopes, and **1.120.0** plus **`@idaria/channel-sdk` 0.3.28** in the channel). The package ships its `CHANGELOG.md`; the source is
[`middleware/packages/plugin-api/CHANGELOG.md`](https://github.com/byte5ai/idaria/blob/main/middleware/packages/plugin-api/CHANGELOG.md)
in the idaria repo.

The SDK packages are only for compiling and testing. The build keeps them
`external`, the ZIP carries no `node_modules`, and at runtime your plugin links
against the **host's** plugin-api, which may be older than the one you compiled
against. Say which versions you support in `compat.core`: the host checks the
range against its own plugin-api version when the ZIP is uploaded and again at
install, and refuses the package outside it (`package.incompatible_core` /
`install.incompatible_core`).

**The lower bound of `compat.core` equals the exact `@idaria/plugin-api`
devDependency** (ADR 0405 in the idaria repo). Your plugin then compiles
against the oldest host it claims to support and cannot use an export that host
lacks. `npm run build` checks it and fails on a mismatch, a version range
(`^1.120.0`) as devDependency, or a `compat.core` that does not start with
`>=x.y.z`. The channel example uses `"1.120.0"` and `">=1.120.0 <2.0"`
(1.120.0 is the first plugin-api version on npm), the tool example `"1.135.0"`
and `">=1.135.0 <2.0"` (the first host that enforces access scopes).

To use a newer API, raise both in one change, for example to 1.125.0:

```bash
npm install -D -E -w examples/tool-plugin @idaria/plugin-api@1.125.0
# then in examples/tool-plugin/manifest.yaml:  core: ">=1.125.0 <2.0"
npm run typecheck && npm run build
```

A channel raises `@idaria/channel-sdk` the same way when it needs a newer
channel API; it has no floor check of its own. Hosts older than the new floor
then refuse the plugin, so raise it only when you use what the new version
adds. A new version is on npm once the idaria release that contains it is
published.

## Build a ZIP

Run from the repo root:

```bash
npm run build:tool       # one example
npm run build            # every example (workspaces)
```

Each build runs `scripts/build-zip.mjs`, which esbuild-bundles
`src/plugin.ts → dist/plugin.js` and zips the runtime artefacts into
`out/<id>-<version>.zip`. Run the type gate separately:

```bash
npm run typecheck
```

## Next

- Building tools for agents → [02 · Build a capability plugin](./02-build-a-capability-plugin.md)
- Connecting a messaging surface → [03 · Build a channel](./03-build-a-channel.md)
- Every manifest field + how upload works → [04 · Manifest & packaging](./04-manifest-and-packaging.md)
