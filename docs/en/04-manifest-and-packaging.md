# 04 · Manifest & packaging

The `manifest.yaml` is your plugin's contract with the host. This page is the
field reference plus how the ZIP is built and uploaded.

## Manifest reference

```yaml
schema_version: "1"            # required

identity:
  id: "@you/your-plugin"       # required; reverse-DNS, == package.json "name"
  kind: "tool"                 # integration | tool | skill | channel | model |
                               # archetype | system-module | agent-template
                               # ("agent" and "extension" are retired)
  domain: "your-domain"        # short routing/grouping key
  name: "Your Plugin"          # display name
  version: "0.1.0"             # required; semver, == package.json "version"
  description:                 # locale map; a bare string is read as ENGLISH
    en: "≤140 chars."
    de: "≤140 Zeichen."
  authors:
    - { name: "Your Name", email: "you@example.com", url: "https://example.com" }
  license: "MIT"               # SPDX id
  homepage: "https://…"        # optional
  icon: "./assets/icon.svg"    # relative path, bundled
  categories: ["examples"]     # optional store facets

compat:
  core: ">=1.120.0 <2.0"       # range of the HOST's @idaria/plugin-api version;
                               # checked at upload and install (default ">=1.0 <2.0").
                               # Lower bound = exact @idaria/plugin-api devDependency
                               # (npm run build checks it); npm starts at 1.120.0
  node: ">=20"                 # optional

depends_on: []                 # plugin ids that must be installed first; their
                               # secrets/config are readable through yours
                               # (e.g. "@idaria/memory" if you use ctx.memory)

provides: []                   # capabilities you offer: "name@<major>"
requires: []                   # capabilities that MUST be provided ("name@^<major>");
                               # install is refused without a provider
optional_requires: []          # capabilities you use when present (getOptional)

multi_instance: true           # false → only one install allowed; when false…
multi_instance_justification: "" #   …a non-empty reason is REQUIRED here
privacy_class: "default"       # "default" | "strict" (stricter PII handling)
is_reference_only: true        # OB-29-0: hide from the store; Builder pattern
                               # source only. Omit/false for real plugins.

lifecycle:
  entry: "dist/plugin.js"      # required; the module exporting activate(...)

setup:
  guide:                       # optional localized install guide (markdown)
    en: |                      # how to set up the third-party system
      ## Create the bot / get the API key, step by step …
    de: |                      # ship at least `en`; add `de` and others if you can
      ## Bot anlegen / API-Key besorgen, Schritt für Schritt …
  fields:                      # operator-filled install form
    - key: "api_key"
      type: "secret"           # string | url | secret | oauth | enum | boolean | integer | host_list
      label: { en: "API key", de: "API-Key" }      # locale maps, like description
      help:  { en: "Where to find it.", de: "Wo du ihn findest." }
      required: true
      # type-specific extras: default, placeholder, pattern + pattern_hint,
      # enum: [{ value, label }], provider/scopes (oauth),
      # multiline: true (string/secret → textarea, e.g. a PEM key)
      # options_provider: "list_things"  # capability id supplying dynamic enum
      # multi: true                       # allow multiple selected values

permissions:                   # least-privilege; omitted = denied
  memory:
    reads: []                            # namespace globs; technical state only, a plugin
    writes: []                           # has no conversation memory
    trees: []                            # own top-level /memories trees for memoryStore@1,
                                         # e.g. ["pairings"]; the first plugin to use a
                                         # tree owns it. core and _* are read-only, private
                                         # trees unreachable (idaria ADR-0256)
  graph:
    reads:  []                           # node labels, e.g. "Turn", "Person"
    writes: []
    entity_systems: []                   # plugin-owned KG namespaces accepted by
                                         # ctx.knowledgeGraph.ingestEntities; kernel
                                         # namespaces ("turn", ...) are dropped
  network:
    outbound: []                         # hosts, "*.x.com" = one subdomain level;
                                         # non-empty → ctx.http exists. Network ONLY
                                         # via ctx.http (global fetch is sandboxed)
    outbound_tcp: []                     # [{ host, port }], literal or "$config.<field>"
                                         # → ctx.net (SMTP, IMAP, …)
    web_scanner: false                   # true → ctx web-scanner surface
    audit_mode: "single-host"            # single-host | allowlist | public-web
  public_paths: []                       # prefixes served WITHOUT an idaria session
                                         # (auth 'public' | 'custom' | 'teams-sso');
                                         # operator must grant each one
  access_scopes: []                      # { id, label, reason }: what needs protecting;
                                         # the operator binds each to people and groups
  sql:                                   # plugin-owned Postgres tables → ctx.sql,
    ledger: "plg_you_your_plugin_migrations" # after an operator grant
    migrations: "migrations"
  filesystem: { scratch: false }         # true → ctx.scratch dir
  secrets: { runtime_write: false }      # true → ctx.secrets may write at runtime
  llm:                                   # non-empty models_allowed → ctx.llm (the ONLY
                                         # model access; runs in the calling agent's turn)
    models_allowed: []                   # model globs, e.g. "claude-haiku-4-5*"
    calls_per_invocation: 2              # default 5
    max_tokens_per_call: 1024            # default 4096
  flows: false                           # true → Conductor flow toolkit
  events: { emit: false }                # true → ctx.events.emit declared events
  mcp: false                             # true, or { servers_hint: [...] } → ctx.mcp

# ── capability plugins (kinds tool / integration) ──────────────────────────
capabilities:                  # one entry per registered tool
  - id: "do_thing"             # == the ctx.tools.register name, unique per instance
    description: "…"
    input_schema:  { type: "object", required: ["x"], properties: { x: { type: "string" } } }
    output_schema: { type: "object", properties: { y: { type: "string" } } }
    side_effects: "read"       # "read" | "write" | "none"; without it: unknown
    idempotent: true
    timeout_ms: 5000
    rate_limit: { per_minute: 30 }

playbook:                      # natural-language guidance: when to use the tools
  when_to_use: "…"
  example_prompts: ["…"]
  not_for: ["…"]

agent_templates:               # inactive presets for the Agent Builder (the role
  - id: "greeter"              #   a plugin must not carry itself); one per language
    name: "Greeter"
    short_description: "…"     # <= 80
    long_description: "…"      # <= 4000
    instructions: "…"          # <= 20000
    language: "en"             # BCP 47
    capabilities: ["@you/your-plugin"]   # suggestions only
    # optional: archetype, verbosity (tldr|brief|standard|detailed|max),
    #           persona: { axes: { warmth: 60 } }  — strict: unknown fields reject

jobs:                          # scheduled background jobs; needs the host
  - name: "weekly-digest"      #   scheduler. Also guards ctx.jobs.register.
    schedule: { cron: "0 8 * * MON" }   # or "0 8 * * MON", or { interval_ms: 60000 }
    timeout_ms: 30000          # default 30000
    overlap: skip              # skip (default) | queue

# ── integrations only ──────────────────────────────────────────────────────
oauth_providers:               # kernel-brokered OAuth descriptors (inert data;
  - id: "acme"                 #   the host engine runs the flow, not your code)
    authorize_url: "https://acme.example/oauth/authorize"
    token_url: "https://acme.example/oauth/token"
    client_id_field: "acme_client_id"       # setup.fields key holding the id
    client_secret_field: "acme_client_secret"
    token_auth_style: "body_form"           # body_form | body_json | basic
    pkce: true                              # default true
service_types:                 # map a ctx.services.provide surface to a TS type
  - service: "acme.client"
    type: { from: "@acme/integration-acme", name: "AcmeClient" }

# ── channels only (schema section 14) ──────────────────────────────────────
admin_ui_path: "/api/your-channel/admin/index.html"   # optional iframe surface
channel:
  transport:
    kind: "webhook"            # webhook | websocket | long-poll
    routes:                    # required for kind: webhook
      - { path: "/api/your-channel/webhook", method: "POST" }
    verify_signature: true     # you verify inbound requests in code
  capabilities: ["text", "typing_indicator"]   # feature flags
  adapters: ["text", "markdown"]               # outbound render shapes
```

> Capability plugins declare `capabilities` + `playbook` (+ `agent_templates`);
> channels declare the `channel` block instead. Don't mix them.

### Kinds

| Kind | One sentence |
| --- | --- |
| `integration` | Access to a system with its own credentials, offered as tools and services. |
| `tool` | Tools with local logic and no credentials of their own. |
| `skill` | A reusable procedure an agent can follow. |
| `channel` | A surface that routes user messages in and replies out. |
| `model` | A model, embeddings or transcription provider; only the kernel's model gateway calls it. |
| `archetype` | A kind of agent, selectable in the Agent Builder. |
| `system-module` | Infrastructure of idaria itself. |
| `agent-template` | Only agent templates, no tools. |

`agent` and `extension` are retired. A former `extension` is a `system-module`
(or a `model` plugin when it is an LLM provider); a former `agent` plugin is a
`tool` or `integration` plugin plus an agent template.

### The boundary (the kernel rejects it at upload)

- No `persona`, `speaker`, `personality` or `system_prompt` in the manifest.
- No `skills` entry of `kind: prompt_partial`.
- No `AGENT.md` (except for kind `agent-template`).
- No own model loop and no persona: a plugin delivers tools, the agent speaks.
- Models only through `ctx.llm`. No `anthropicClient@1`, `llm@1` or
  `llmProviderPool` in `requires`, no own Anthropic/OpenAI client, no direct
  `fetch` to a model provider host. `embeddingClient@1` and `transcription@1`
  stay allowed.
- Network only through `ctx.http` (allow-list `permissions.network.outbound`).
  The kernel sandboxes global `fetch` (`PLUGIN_EGRESS_MODE`).

### Advanced fields

Everything below is **optional** and defaults to the safe/off value — declare a
field only when you use the capability it gates.

- **`compat.core`** — a semver range over the **host's** `@idaria/plugin-api`
  version, because that is what your plugin links against at runtime. The host
  refuses a ZIP whose range excludes it at upload (`package.incompatible_core`)
  and at install (`install.incompatible_core`); an invalid range is refused
  too. The lower bound must equal the exact `@idaria/plugin-api` version in
  `package.json` `devDependencies`, the SDK you compile against; `npm run
  build` fails otherwise (ADR 0405). To use an API added later (each addition
  is listed in the package's `CHANGELOG.md`), raise both together, see
  [01](./01-getting-started.md#which-idaria-version-you-build-against). Keep
  `<2.0`. Without `compat` the host assumes `">=1.0 <2.0"`, but the build
  check needs the lower bound spelled out.
- **`depends_on`** — concrete plugin ids. Installing is refused until they are
  installed, and your `ctx.secrets` / `ctx.config` resolve through their
  values (your own first), so declare a setup field only when no parent has
  it.
- **`provides` / `requires` / `optional_requires`** — capabilities in the form
  `name@<major>` (`name@^<major>` is accepted on the consuming side). The name
  is also the `ctx.services` key. A `requires` without a provider stops the
  install (`install.missing_capability`); `optional_requires` does not and adds
  no activation order, so resolve those lazily with
  `ctx.services.getOptional(name)`. `ctx.services.get`/`getOptional` throw
  `ServiceNotDeclaredError` for a name declared nowhere.
- **`permissions.public_paths`** — URL prefixes the plugin asks to serve
  without an idaria session, for `ctx.routes.register(prefix, router, { auth:
  'public' | 'custom' | 'teams-sso' })` and for `body: 'raw'`. The registered
  prefix must lie **beneath** an entry, or `register()` throws. Each entry is
  a plain path of at least two segments (no wildcards, no percent-encoding, at
  most 16 entries), under `/api/plugins/` or under a prefix the plugin
  registers a router at, never under a core route. The operator grants each
  entry in the install dialog or on the store page; ungranted, it is not
  served. See [Pages and Teams tabs](./02-build-a-capability-plugin.md#pages-and-teams-tabs).
- **`permissions.access_scopes`** — data only some people may see (ADR 0424,
  plugin-api 1.135.0): a list of `{ id, label, reason }`, at most 16. The
  plugin registers routes with `{ scope }` and tools with `{ accessScope }`;
  the operator binds each scope to people and groups on the plugin page;
  administrators hold every scope. See
  [Access scopes](./02-build-a-capability-plugin.md#access-scopes-who-may-see-a-page-or-a-tools-data).
- **`permissions.sql`** — `{ ledger, migrations?, handoff? }`: plugin-owned
  tables. The ledger name must start with `plg_` plus your sanitized plugin
  id. After the
  operator grants it, the host runs the migrations directory before
  `activate()` and provides `ctx.sql`.
  If the plugin also resolves the shared `graphPool`, each statement may
  name only its own tables: a statement naming a kernel table, a `$$` body,
  `DO`, `CREATE FUNCTION` or a SQL-text function is refused with
  `SqlTableRefusedError` (idaria ADR-0255).
- **`permissions.memory.trees`** — top-level `/memories` trees the plugin's
  `memoryStore@1` may read and change. The first plugin to use a tree owns
  it; another plugin gets `MemoryPathError`. Every plugin reads `core` and
  the `_*` trees and changes neither (idaria ADR-0256).
- **`permissions.sql.tables`** — the tables you own and what a user purge does
  with a person's rows in them (idaria ADR-0426, `@idaria/plugin-api` >= 1.137.0;
  an older host ignores the key). List **every** table, also those without
  person data (`person: none`); a table with data and no entry is reported
  to the operator as "holds data this purge cannot reach". Per table:
  `person.keys` (`column`, optional `json_path` for a value inside jsonb, and a
  `form`: `idaria_user_id`, `account_id`, `channel_identity`, `channel_user_id`,
  `aad_object_id`, `principal`, `routing_principal`, `email`) and an `action`:
  `delete` removes the row; `anonymize` keeps it and applies `set` per column
  (`null`, `{ value: "text" }` or `pseudonym`; every key column needs a `set`
  entry). Group data (a vote, a closing) should be `anonymize`, personal
  records `delete`. `free_text` names prose columns; the purge does not search
  them. Names match `^[a-z_][a-z0-9_]{0,62}$`. List child tables before parents:
  the kernel runs the list in order. A name must be under your `plg_` prefix,
  one your migrations create, or outside every `plg_` prefix; never a kernel
  table or another plugin's. A malformed declaration fails the activation with
  `plugin.person_data_invalid`. The kernel stores the declaration, so the
  purge still reaches your data after the plugin is uninstalled.

  ```yaml
  permissions:
    sql:
      ledger: plg_acme_notes_migrations
      tables:
        - name: plg_acme_notes_comments       # deleted with the person
          person:
            keys: [{ column: author_principal, form: principal }]
            action: delete
        - name: plg_acme_notes_participants   # the row stays, the person goes
          person:
            keys:
              - { column: principal_id, form: principal }
              - { column: email, form: email }
            action: anonymize
            set: { principal_id: pseudonym, display_name: { value: "removed" }, email: null }
            free_text: [note]
        - name: plg_acme_notes_settings       # no person data
          person: none
  ```

  Contract test (`node --test`), so a typo fails in your CI and not in a
  purge:

  ```ts
  import { parseSqlTablesDeclaration } from '@idaria/plugin-api';
  import { parse } from 'yaml';
  import { readFileSync } from 'node:fs';
  import { test } from 'node:test';
  import assert from 'node:assert/strict';

  test('person data declaration is valid and complete', () => {
    const manifest = parse(readFileSync('manifest.yaml', 'utf8'));
    const { tables, issues } = parseSqlTablesDeclaration(manifest.permissions.sql.tables);
    assert.deepEqual(issues, []);
    // every table your migrations create appears in the declaration
    assert.deepEqual(tables.map((t) => t.name).sort(), [
      'plg_acme_notes_comments',
      'plg_acme_notes_participants',
      'plg_acme_notes_settings',
    ]);
  });
  ```

  `parseSqlTablesDeclaration` ships with `@idaria/plugin-api` 1.137.0, which is
  not on npm until the idaria core release that contains ADR-0426 is
  published; raise the devDependency (and `compat.core`) then.
- **`permissions.memory.person_paths`** — per-person files or folders in your
  own memory trees that a user purge deletes, e.g.
  `["pairings/{channel_user_id}.json"]`. A template starts with one of your
  `permissions.memory.trees`, has exactly one `{form}` placeholder (a form
  from the list above, not in the first segment) and no `..`. Delete only. A
  file that holds several people (`members.json`) is not reachable: store one
  file per person or use a table. `parsePersonPathsDeclaration` reads it.
- **`jobs`** — scheduled background work (`{ name, schedule, timeout_ms,
  overlap }`; `schedule` is a cron string, `{ cron }` or `{ interval_ms }`;
  `overlap: skip | queue`). Needs the host scheduler; the same check guards
  programmatic `ctx.jobs.register`.
- **`side_effects`** (per `capabilities` entry) — `read`, `write` or `none`:
  `write` changes a system, `none` touches no system. A tool without an entry
  counts as `unknown`, so declare every registered tool.
- **`agent_templates`** — inactive agent presets, read strictly (an unknown
  field rejects the manifest). Persona axes: `formality`, `directness`,
  `warmth`, `humor`, `sarcasm`, `conciseness`, `proactivity`, `autonomy`,
  `risk_tolerance`, `creativity`, `drama`, `philosophy` (0-100), plus optional
  `template` and `custom_notes` (<= 2000). See
  [02](./02-build-a-capability-plugin.md#agent-templates).
- **`permissions.llm`** — `{ models_allowed: [globs], calls_per_invocation (def
  5), max_tokens_per_call (def 4096) }`. Provides `ctx.llm`, the only way a
  plugin reaches a model (the host pays, no API key in the plugin); a model outside the list throws
  `LlmModelNotAllowedError`. `complete()` also takes `outputFormat` (JSON
  schema, 1.22.0+) and a forced tool call (`tools` + `toolChoice`, 1.44.0+).
- **`permissions.graph.entity_systems`** — the KG namespaces the plugin
  writes entities and facts into, through `ctx.knowledgeGraph` or the
  `knowledgeGraph@1` service; a write into another system throws
  `KgEntityNamespaceError`. `odoo` and `confluence` are declared like any
  other system by the plugin that writes them. The kernel's own namespaces
  (`turn`, `session`, `fact`, every channel kind, …) and values with a colon
  are dropped (idaria ADR-0167). See
  [Using the knowledge graph](./02-build-a-capability-plugin.md#using-the-knowledge-graph).
- **`permissions.secrets.runtime_write: true`** — lets the plugin write vault
  secrets at runtime (`ctx.secrets.set`), not just read install-time fields.
- **`permissions.flows: true`** — unlocks the Conductor flow toolkit.
- **`permissions.events.emit: true`** — lets the plugin emit declared domain
  events via `ctx.events.emit`.
- **`permissions.mcp: true`** (or `{ servers_hint: [...] }`) — unlocks
  `ctx.mcp`, host-pooled access to MCP tool servers. Only servers the operator
  has *explicitly granted to this plugin* in the Control Center resolve —
  there is no ambient access to every registered server. Calls route through
  the host's shared connection pool, the scan-verdict dispatch guard, and a
  per-plugin call audit log. `servers_hint` is an optional list of server ids
  the plugin expects, purely informational for the operator's grant UI — it
  does not itself grant access. Guard with `if (ctx.mcp)`: a Hub plugin may
  land on an older core that lacks this accessor entirely.
- **`permissions.network.web_scanner` / `audit_mode`** — opt into the web-scanner
  surface; `audit_mode` is `single-host | allowlist | public-web`.
- **`oauth_providers`** *(integrations)* — inert OAuth descriptors the host's
  broker executes. Each needs `id`, `authorize_url`, `token_url`,
  `client_id_field`, `client_secret_field`, and a `token_auth_style` of
  `body_form | body_json | basic`; malformed entries are dropped.
- **`service_types`** *(integrations)* — map a `ctx.services.provide(...)` surface
  to the TypeScript type a consumer imports: `{ service, type: { from, name } }`.
- **`multi_instance`** — defaults `true`; set `false` for singletons and then a
  non-empty `multi_instance_justification` is **required**.
- **Visible text is a locale map** — `identity.description`, `setup.guide`,
  `setup.fields[].label` / `help` / `pattern_hint` and enum option labels are
  written as `{ en: "…", de: "…" }`. A bare string still loads, but it is read
  as English and shown unchanged in every UI language. `identity.name` stays a
  plain string.
- **Fields the current core does not act on** — `lifecycle.hooks`,
  `setup.self_test` and `skills[].shareable` are accepted but nothing reads
  them today. To check credentials after install, export `verifyConnection`
  (see [02](./02-build-a-capability-plugin.md#checking-the-connection-verifyconnection)),
  the replacement for `setup.self_test`.
- **`lifecycle.uninstall_policy` is deprecated** (idaria ADR 0425). The host
  still accepts it and logs a notice, but never evaluates it; leave it out.
  What happens to your plugin's data: an uninstall deletes its secrets and
  grants and keeps its data (the `permissions.sql` tables with their ledger,
  an archetype schema, its memory trees). The operator deletes that data in a
  separate, previewed step for an uninstalled plugin. Create tables through
  migrations or declare them in `permissions.sql.tables`, otherwise the
  delete step does not find them. What the user purge does with a person's
  rows is described under `permissions.sql.tables` above (ADR 0426).
  A reinstall under the same ID first asks the operator whether to adopt the
  kept memory trees, rows and files or to delete them first (ADR 0441, core
  0.313.0 and later); over existing tables the SQL grant asks (ADR 0425).
  For authors: be able to read memory content written by an older version.
  Also write migrations that work on tables an earlier version left behind.
- **`privacy_class`** — `default` or `strict` (stricter PII handling); anything
  else falls back to `default`.
- **`is_reference_only: true`** — hides the plugin from the operator store and
  marks it a Builder pattern source. Omit (or `false`) for real plugins.
- **Setup-field extras** — `options_provider: "<capability_id>"` supplies a
  field's enum dynamically post-install; `multi: true` allows multiple selected
  values.

### `setup.guide` — third-party setup instructions

`setup.guide` is an **optional** localized markdown guide that renders
automatically on your plugin's Hub page and in the idaria store, next to the
install form. Use it to explain what the operator must do **outside** idaria —
create a Discord bot, register an Azure AD app, get an API key. It is keyed by
locale (`en`, `de`, …); ship at least `en`. Markdown supports headings, ordered
lists, links and code. It is display-only (never executed) and is copied
verbatim into the ZIP, so it ships with your plugin. Omit it when your plugin
needs no external setup.

## What goes in the ZIP

`scripts/build-zip.mjs` stages and zips exactly these (when present):

```
manifest.yaml   package.json   dist/   assets/   skills/   README.md   LICENSE   NOTICE
```

Rules:

- **`dist/plugin.js` and `manifest.yaml` are mandatory**, and
  `lifecycle.entry` must point at the former.
- **No `node_modules/`** — esbuild bundles your non-host deps into
  `dist/plugin.js`; the idaria SDK packages stay external, the host supplies them.
- **`package.json` goes in without `devDependencies` and `scripts`.** The host
  never installs or runs them. The exact SDK pins are build inputs, while
  `compat.core` states which hosts you support (idaria ADR 0405 §7).
- **Every build starts clean.** The script deletes `dist/` before it bundles, so
  the ZIP's `dist/` holds only what this run produced. Anything a step puts into
  `dist/` before the script runs is lost; ship static files from `assets/` or
  copy them in after the bundle step. If you compile with plain `tsc`
  instead, keep the rule: delete `dist/` and every `*.tsbuildinfo` before `tsc`,
  and leave `composite` and `incremental` out of `tsconfig.json`. With a stale
  build-info file `tsc` skips files it believes are already emitted, and the
  ZIP then misses a module (the plugin fails to load) or carries files of
  deleted sources.

- `skills/` is only for kind `skill` data; a capability plugin has no prompt-partials.

Before it bundles, the build checks the SDK floor: the exact
`@idaria/plugin-api` devDependency must equal the lower bound of
`compat.core`. A version range (`^1.120.0`) as devDependency, a `compat.core`
without a leading `>=x.y.z`, or two different versions stop the build with an
error that names both.

## Uploading

In the idaria admin UI, go to *Store*, open the local tab and drop the ZIP
into the upload area. The host validates the manifest, checks `compat.core`
against its plugin-api version, checks for missing host peers, and registers
the plugin; *Install* then renders the setup form and asks for the grants your
manifest requests (public paths, SQL, …).

This upload into your own idaria instance is the way to try a plugin while you
develop it.

## Publishing on the Hub

**The idaria Hub** at [hub.idaria.ai](https://hub.idaria.ai) is the public
registry. Every idaria host lists it under *Store → Hub* and installs from it
after checking the ZIP's `sha256`. You publish with a version tag: connect
your repository once at the Hub, then run

```bash
npm version minor && git push --follow-tags
```

The workflow `.github/workflows/publish.yml` builds the ZIP, attaches it to the
GitHub release of the tag and reports the release to the Hub. It needs no
token. The one-time setup and every step are described in the
[README](../../README.md#release).

## Versioning

Published versions are **immutable**. To ship a change, release a new version.
`npm version <patch|minor|major>` writes the new version into `package.json`
and into `identity.version` of `manifest.yaml`, so the two stay equal. The
build stops when they differ, and the ZIP name (`out/<id>-<version>.zip`)
changes with the version.

## Pre-flight checklist

- [ ] `identity.id` == `package.json` `name`; `version`s match (the build checks both).
- [ ] `compat.core` lower bound = the exact `@idaria/plugin-api` devDependency (the build checks it); raise both to use a newer API.
- [ ] `identity.kind` is not `agent` or `extension`; no persona, `prompt_partial` skill or `AGENT.md`.
- [ ] `lifecycle.entry: "dist/plugin.js"`.
- [ ] Every registered tool has a matching `capabilities` entry with `side_effects`.
- [ ] Models only via `ctx.llm`, network only via `ctx.http`.
- [ ] Every `ctx.secrets`/`ctx.config` key has a `setup.fields` entry.
- [ ] Third-party setup (if any) documented in a localized `setup.guide`.
- [ ] `permissions` list exactly the hosts/namespaces you use — no more.
- [ ] Every table you own is in `permissions.sql.tables` (`person: none` if it holds no person data); the contract test passes.
- [ ] Every route has the right `auth`; pages with data are `'session'` or
      `'teams-sso'`, never `'public'`; every non-session prefix lies beneath a
      `public_paths` entry.
- [ ] Data only some people may see has an access scope in
      `permissions.access_scopes`, is registered with `scope`/`accessScope`
      only when `ctx.accessScopes` exists, and `compat.core` is `>=1.135.0`.
- [ ] Every name you pass to `ctx.services.get`/`getOptional` is under
      `requires`/`optional_requires`.
- [ ] `npm run typecheck` clean, `npm run build` produces the ZIP.
- [ ] Placeholders (`@acme/*`, `Your Name`) replaced.
