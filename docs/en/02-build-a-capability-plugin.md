# 02 · Build a capability plugin

A **capability plugin** delivers **tools** (manifest `kind: tool`, or
`integration` when it connects to a system that needs secrets). It
declares them (`capabilities`) and implements them in code. The administrator
grants the plugin to an agent in the Agent Builder, and that agent decides
when to call the tools. The worked example is
[`examples/tool-plugin`](../../examples/tool-plugin) — `@acme/tool-hello`. It
also serves a page that works in the browser and as a Microsoft Teams tab
([Pages and Teams tabs](#pages-and-teams-tabs)).

## What a plugin is, and what it is not

A plugin is only the delivery form. Its manifest `identity.kind` is one of:

| Kind | One sentence |
| --- | --- |
| `integration` | Access to a system (own secrets or own system), offered as tools and services. |
| `tool` | A tool or a set of tools with local logic and no secrets of its own. |
| `skill` | A reusable procedure an agent can follow. |
| `channel` | A surface that routes user messages in and replies out ([03](./03-build-a-channel.md)). |
| `model` | A model, embeddings or transcription provider; only the kernel's model gateway calls it. |
| `archetype` | A blueprint: a kind of agent (how an agent behaves), selectable in the Agent Builder. |
| `system-module` | A system function: infrastructure of idaria itself. |
| `agent-template` | Only templates (see below), no tools. |

`agent` and `extension` are **gone** (`provider` and `ui` are retired names, too). What used to be an `extension` declares `system-module`, or `model`
when it is a model provider. A former `agent` plugin becomes a `tool` or
`integration` plugin plus an agent template. The kernel refuses a package that
still declares a removed kind, on upload and on install, and does not run one
that is already installed.

**The boundary.** A plugin has no personality and no model loop of its own. The
kernel refuses a manifest with `persona`, `speaker`, `personality` or
`system_prompt`, a `skills` entry of `kind: prompt_partial`, or an `AGENT.md`
(`AGENT.md` is allowed only for kind `agent-template`). There is no
`ctx.subAgent` and no toolkit object returned from `activate`. A plugin has no
chat memory either; technical state of its own is fine.

What used to be personality text goes to two places:

- **Tool knowledge** (what a tool does, when to use it, what it cannot do)
  goes into the tool `description` and `playbook.when_to_use`.
- **The job** (who the agent is, how it works) goes into an **agent template**.

## Agent templates

`agent_templates` is a flat block of inactive presets in `manifest.yaml`. An
administrator turns one into an agent in the Agent Builder and grants the plugin
there. Installing the plugin creates no agent and grants nothing. Ship one
template per language:

```yaml
agent_templates:
  - id: "greeter"                 # ^[a-z][a-z0-9-]{0,62}$, unique in the package
    archetype: "standard"         # optional
    name: "Greeter"               # <= 120
    short_description: "…"        # <= 80
    long_description: "…"         # <= 4000
    instructions: |               # <= 20000: job and way of working
      You are a warm, concise greeter. …
    language: "en"                # BCP 47
    verbosity: "brief"            # tldr | brief | standard | detailed | max (optional)
    persona:                      # optional: Agent Builder axes, 0-100
      axes: { warmth: 70, conciseness: 80 }
    capabilities: ["@acme/tool-hello"]   # suggestions only
```

The block is read **strictly**: an unknown field gets the whole manifest
rejected. Allowed personality axes: `formality`, `directness`, `warmth`, `humor`,
`sarcasm`, `conciseness`, `proactivity`, `autonomy`, `risk_tolerance`,
`creativity`, `drama`, `philosophy`; plus optional `template` and
`custom_notes` (<= 2000).

## The contract

```ts
import type { PluginContext } from '@idaria/plugin-api';

export const PLUGIN_ID = '@acme/tool-hello' as const;

export interface PluginHandle {
  close(): Promise<void>;
}

export async function activate(ctx: PluginContext): Promise<PluginHandle> {
  // …register tools, open resources…
  return {
    async close() {
      // …release resources…
    },
  };
}

export default { PLUGIN_ID, activate };
```

- `activate` is called **once** when the plugin is enabled. Keep it under
  10 s: no full sync, no bulk crawl.
- It returns `{ close }`, nothing else (no toolkit); the host calls `close()` on disable/uninstall/shutdown.
  Keep it under 5 s and really release timers, sockets and intervals.
- `PLUGIN_ID` must equal `identity.id` in `manifest.yaml` **and** the package
  `name`.
- Every `register(...)` on `ctx` returns a dispose function. Call them all from
  `close()`.

## Registering a tool

A tool is a JSON-schema input plus a handler that returns a **string** (usually
JSON the model then reads). Tool names are unique across the whole instance,
so keep a plugin prefix (`hello_say`, not `say`):

```ts
const dispose = ctx.tools.register(
  {
    name: 'hello_say',
    description: 'Returns a friendly greeting for the given name.',
    input_schema: {
      type: 'object',
      properties: { name: { type: 'string', description: 'Who to greet.' } },
      required: ['name'],
    },
  },
  async (input) => {
    const { name } = (input ?? {}) as { name?: string };
    return JSON.stringify({ message: `Hello, ${name ?? 'world'}!` });
  },
);
```

**Keep code and manifest in sync.** Every registered tool needs a matching
entry under `capabilities` in `manifest.yaml` (same `id`/`name` and
`input_schema`) — that declarative copy is what the kernel shows the model and
uses to route calls.

### Side effects

Every capability states what the tool does to a system, in `side_effects`:

```yaml
capabilities:
  - id: "hello_say"
    side_effects: "none"      # read | write | none
```

| Value | Meaning |
| --- | --- |
| `read` | Reads a system, changes nothing. |
| `write` | Changes a system. The kernel treats the call as one that needs care (confirmation, duplicate-write protection). |
| `none` | Touches no system (pure computation, the plugin's own counter). |

A registered tool without a `capabilities` entry counts as `unknown`, so
declare every tool.

The optional third argument (`ToolRegistrationOptions`):

| Option | Use |
| --- | --- |
| `promptDoc` | One paragraph spliced into the system prompt's tool list. |
| `isAvailable: () => boolean` | Hide the tool (spec and `promptDoc`) on turns where it can only fail, e.g. a tool only some channels can serve. Evaluated per turn; must give the same answer for the whole turn. It only hides the tool: the handler must still answer a call truthfully. Since plugin-api 1.31.0; older hosts ignore it. |
| `writeCapabilities` | Declare that the tool may mutate data, which opts it into duplicate-write protection. Pair it with `side_effects: "write"`. |
| `attachmentSink` | Per-turn collector for media the tool produced. |

### Errors the model can read

A thrown error reaches the model only as a withheld notice ("the outcome is
unknown"). When the tool did **not** carry the call out and you can say why
in a message that is safe to show (no records, no upstream error text), throw
a `ToolRefusalError` instead:

```ts
throw Object.assign(new Error('Ticket ids are numeric, e.g. 4711.'), {
  name: 'ToolRefusalError',
});
```

Hosts recognise it by `name` (plugin-api 1.28.0+), so this form also loads on
an older host, which withholds it like any other error. On a host you require
anyway you can `import { ToolRefusalError } from '@idaria/plugin-api'`.

## Reading configuration & secrets

Manifest `setup.fields` become administrator-filled inputs at install time:

```ts
const greeting = ctx.config.get<string>('greeting') ?? 'Hello';   // plain field
const apiKey   = await ctx.secrets.require('api_key');            // type: secret
```

`ctx.secrets.require` throws if the secret is missing; `ctx.secrets.get`
returns `undefined`. Declare each field under `setup.fields` or the host won't
collect it. Both accessors also resolve along the `depends_on` chain: a plugin
that depends on an integration reads that integration's secrets by key,
without naming it. So declare a field yourself only when no parent has it.

> **Tell the administrator how to obtain those values.** For anything they must set
> up *outside* idaria (create an API key, register an app), add a localized
> `setup.guide` to the manifest — it renders next to these fields on the idaria Hub
> page and in the store. See [Manifest & packaging](./04-manifest-and-packaging.md).

## Checking the connection: `verifyConnection`

Do **not** check secrets inside `activate`: an activation must not fail
because the target system is down. Export an optional `verifyConnection`
next to `activate` instead (plugin-api 1.35.0+). The host calls it after every
successful activation and when the administrator clicks *re-check*, with a 5 s
budget, and it can never fail the activation:

```ts
import {
  classifyHttpAuthFailure,
  type PluginConnectionVerdict,
  type PluginContext,
} from '@idaria/plugin-api';

export async function verifyConnection(ctx: PluginContext): Promise<PluginConnectionVerdict> {
  try {
    if (!ctx.http) return { status: 'inconclusive' };
    const res = await ctx.http.fetch('https://api.example.com/v1/me', {
      headers: { authorization: `Bearer ${await ctx.secrets.require('api_key')}` },
    });
    const cause = classifyHttpAuthFailure(res.status, await res.text());
    if (cause) return { status: 'rejected', cause, title: 'Not connected', detail: 'The API key was refused.' };
    return res.ok ? { status: 'connected', title: 'Connected' } : { status: 'inconclusive' };
  } catch {
    return { status: 'inconclusive' };   // timeout, DNS, outage: keep the administrator's status
  }
}
```

`rejected` turns the plugin red **and** withholds its tools, so the host only
accepts it with a `cause` (`http_401`, `http_403_auth`,
`protocol_auth_failure`); without one it is demoted to `inconclusive`.
`classifyHttpAuthFailure` and `PluginConnectionVerdict` are runtime/type
exports since plugin-api 1.35.0, so every version on npm (from 1.120.0) has
them; the `@idaria/plugin-api` devDependency and the `compat.core` floor stay
equal as always (see
[01](./01-getting-started.md#which-idaria-version-you-build-against)).

For problems you notice later (a key revoked while running), report them
yourself: `ctx.status.report({ state: 'error', title, detail })`, and
`ctx.status.clear()` once they are gone. `state: 'ok'` with a `title` renders a
positive badge with a host-stamped time.

`ctx.smokeMode` is `true` when the Agent Builder activates the plugin only to
probe its admin routes; branch on it to return mock data instead of calling a
non-idempotent API.

## Calling out to the network

Outbound HTTP is gated. Declare the hosts:

```yaml
permissions:
  network:
    outbound:
      - "api.example.com"
      - "*.example.com"     # one subdomain level, not example.com itself
```

…and only then is `ctx.http` provisioned. Route **all** traffic through it so
the allow-list, the SSRF guard and the rate limit (60 requests per rolling
minute) apply. This is not just advice: the kernel sandboxes the global
`fetch` (`PLUGIN_EGRESS_MODE`), so a plugin that reaches the network around
`ctx.http` is blocked or logged. Do not use `node:http(s)` or an SDK with its
own networking either; point an SDK at `ctx.http.fetch` when it lets you pass a
`fetch` implementation.

```ts
if (!ctx.http) throw new Error('manifest must declare permissions.network.outbound');
const res = await ctx.http.fetch('https://api.example.com/v1/ping');
```

A host outside the list throws `HttpForbiddenError`, an exceeded budget
`HttpRateLimitError`. Line protocols (SMTP, IMAP) go through `ctx.net.connect`,
gated by `permissions.network.outbound_tcp`.

## Using a model: `ctx.llm` only

A plugin never talks to a model provider itself. When a tool needs a language
model (extraction, summarising), declare `permissions.llm` and call
`ctx.llm`: it runs inside the calling agent's turn, with the model allow-list,
call budget and token cap of your manifest (see
[04](./04-manifest-and-packaging.md)).

Do **not**:

- list `anthropicClient@1`, `llm@1` or `llmProviderPool` under `requires`,
- create your own Anthropic or OpenAI client,
- `fetch` a model provider host.

Only `kind: model` plugins call model APIs, and only the kernel's model
gateway calls them. `embeddingClient@1` and `transcription@1` stay allowed;
the kernel binds them to the gateway.

## Using other plugins: `requires`, `optional_requires`, `depends_on`

Plugins share capabilities through `ctx.services`. The service name **is** the
capability name, and you may only resolve names your manifest declares:

```yaml
requires: ["embeddingClient@^1"]         # must be provided, or install fails
optional_requires: ["transcription@^1"]  # may be absent
```

```ts
const embed = ctx.services.get<MyEmbedder>('embeddingClient');        // requires
const stt = ctx.services.getOptional<MyStt>('transcription');          // optional_requires
```

An undeclared name throws `ServiceNotDeclaredError` (a manifest bug), which is
different from `undefined` (no provider installed). An optional provider may
activate after you, so resolve optional services lazily, at first use.

`depends_on` names concrete plugin ids instead of capabilities. The host only
installs your plugin once those parents are installed, and your
`ctx.secrets`/`ctx.config` read through to theirs (see above).

## Using the knowledge graph

A plugin reaches the graph in two ways. `ctx.knowledgeGraph` is the normal
one: it writes the plugin's own entities and searches turns. The
`knowledgeGraph@1` service from `ctx.services` is only needed to read master
data with `findEntities`. Both are bounded by the kernel (idaria ADR-0044,
plugin-api 1.96.0+; the entity-system checks of ADR-0167, 1.98.0+).

### `ctx.knowledgeGraph`: write entities, search turns

`ctx.knowledgeGraph` exists when the manifest declares at least one entity
system:

```yaml
permissions:
  graph:
    entity_systems: ["acme"]
```

| Method | What it does |
| --- | --- |
| `ingestEntities(entities)` | Writes entities. Each `system` must be one of your `entity_systems`, otherwise `KgEntityNamespaceError` and nothing is written. |
| `ingestFacts(facts)` | Writes facts. `factId` must be a fact id (`fact:…`) and every id in `mentionedEntityIds` must carry one of your systems (`<system>:<model>:<id>`), otherwise `KgEntityNamespaceError`. |
| `searchTurns(opts)`, `findEntityCapturedTurns(opts)`, `getNeighbors(nodeId)` | Read turns and neighbours, **only inside a turn** and only what the turn's graph read boundary admits. The result may be empty. Outside a turn they throw `GraphServiceRefusedError` (`no-boundary`). |
| `stats()` | Coarse counts, inside and outside a turn. |
| `entitySystems` | The systems the accessor was created with. |

The kernel's own namespaces (`turn`, `session`, `user`, `fact`, `process`,
`dataset`, every channel kind, …) and any value with a colon are never an
entity system: the manifest loader drops them from `entity_systems`. The
graph provider is resolved on each call; with no `knowledgeGraph` provider
installed, a call throws `KgServiceUnavailableError`.

"Inside a turn" means while the kernel runs a chat turn, for example
your tool handler called by the agent. `activate()`, jobs, routes,
webhooks and a tool called through the public MCP endpoint run outside a
turn, so a turn read there throws:

```ts
import { GraphServiceRefusedError, type PluginContext } from '@idaria/plugin-api';

async function syncCustomer(ctx: PluginContext, id: string, name: string) {
  const kg = ctx.knowledgeGraph;
  if (!kg) return; // no entity_systems declared
  await kg.ingestEntities([{ system: 'acme', model: 'customer', id, displayName: name }]);
}

async function earlierMentions(ctx: PluginContext, query: string) {
  try {
    return await ctx.knowledgeGraph?.searchTurns({ query, limit: 5 });
  } catch (err) {
    if (err instanceof GraphServiceRefusedError && err.reason === 'no-boundary') return [];
    throw err;
  }
}
```

### `knowledgeGraph@1` through `ctx.services`: master data only

`ctx.knowledgeGraph` has no `findEntities`. To look up master data (an Odoo
partner, a Confluence page), declare the service and type the one method you
call:

```yaml
requires: ["knowledgeGraph@^1"]
```

```ts
import type { FindEntitiesOptions, GraphNode } from '@idaria/plugin-api';

interface MasterData {
  findEntities(opts: FindEntitiesOptions): Promise<GraphNode[]>;
}

const graph = ctx.services.get<MasterData>('knowledgeGraph');
const [partner] = (await graph?.findEntities({ model: 'res.partner', id: 42 })) ?? [];
```

`ctx.services.get('knowledgeGraph')` does not return the raw service. Only
the graph providers and the kernel modules that implement the read boundary
get that. Every other plugin gets a bounded form:

| Methods | Behaviour |
| --- | --- |
| `findEntities` | Works inside and outside a turn. In a turn bound to a chat it keeps master data no turn captured, plus entities captured by a turn the boundary admits. |
| `ingestEntities`, `ingestFacts`, `stats` | As on `ctx.knowledgeGraph`, with the same `entity_systems` check. |
| `searchTurns`, `findEntityCapturedTurns`, `searchTurnsByEmbedding`, `getNeighbors`, `getSession` | Only inside a turn, within its boundary; outside a turn `no-boundary`. |
| Plan methods (`getPlan`, `ingestPlan`, …) | Only inside a turn and only for the turn's own chat. A plan elsewhere reads as missing; a write there throws `out-of-scope`. |
| Everything that reads or changes data across users or agents (turn ingest, session listing, curated memory, purges, topics, review queues, datasets) | Throws `kernel-only`. |

Methods a provider has beyond the contract are not on the bounded object.

### `GraphServiceRefusedError`

The bounded services and the `ctx.knowledgeGraph` turn reads throw
`GraphServiceRefusedError` from `@idaria/plugin-api`. It carries `pluginId`,
`capability` (for example `knowledgeGraph` or `ctx.knowledgeGraph`), `method`
and `reason`:

| `reason` | Meaning | What to do |
| --- | --- | --- |
| `no-boundary` | A turn, session, neighbour, plan or process read, or a plan or process write, outside a turn (or before the turn's boundary is set). | Make the read from a tool handler during a turn; do not read turns in `activate()`, jobs, routes or webhooks. |
| `kernel-only` | The method works across users or agents. Only kernel modules call it. | Do not call it from a plugin. |
| `out-of-scope` | A plan write outside the turn's own chat, or a process written into another agent's scope. (A plan read there returns nothing instead.) | Stay in the current chat. |

### `memoryStore@1` does not reach private memory

The bounded `memoryStore@1` never reaches the private `/memories` trees
(`orchestrators`, `agents`, `contexts`, `sessions`, `chat-sessions`,
`ui-prefs`, `_plugin-trees`) or loose files at the root, inside or outside
a turn. A refused path throws `MemoryPathError`, not
`GraphServiceRefusedError`. A plugin reads `core` and the other `_*` trees and
changes only the top-level trees it declares under `permissions.memory.trees`
and owns ([04](./04-manifest-and-packaging.md)). Its own notes go through
`ctx.memory`.

## Pages and Teams tabs

A plugin can serve its own HTTP routes with
`ctx.routes.register(prefix, router, options)`. The host wraps your Express
router in a fixed chain: deactivation guard → auth check, and from inside that
check the body parser and your router.

**`auth`** (default `'session'`):

| Mode | Who gets in |
| --- | --- |
| `'session'` | Requests with a valid idaria administrator session. On **every** prefix, `/p/…` included: no prefix is exempt. |
| `'public'` | Everyone. Only for content that is safe to show to anyone, such as a data-free page shell. |
| `'custom'` | Everyone, and your router promises to authenticate each request itself (webhook HMAC, OAuth `state`, signed links). |
| `'teams-sso'` | Requests with a valid Microsoft Teams SSO token, verified by the host (plugin-api 1.51.0+). See below. |

`'public'`, `'custom'` and `'teams-sso'` need **two** things:

1. The prefix lies beneath an entry of `permissions.public_paths` in your
   manifest; otherwise `register()` throws. Each entry is a plain path of at
   least two segments (no wildcards, no percent-encoding), under
   `/api/plugins/` or under a prefix your plugin registers a router at. The
   check runs in one direction: a declaration of `/api/plugins/acme/hooks`
   allows `register('/api/plugins/acme/hooks', …)` but not
   `register('/api/plugins/acme', …)`.
2. The administrator grants that path, in the install dialog or later on the
   plugin's store page. Until then the host does not serve it at all, and the
   grant ends when the plugin is deactivated.

There is no "no auth" mode you can pick on your own: you ask for a prefix, the
administrator consents.

**`body`** (default `'json'`): `'json'` is parsed JSON (10 MB); `'raw'` hands
the untouched bytes as a `Buffer` on `req.body` and `req.rawBody` (512 KB
default, `bodyLimit` to change), which is what an HMAC check needs; `'none'`
mounts no parser. `'raw'` is buffered before authentication, so it needs the
same `public_paths` declaration as `'public'`.

### A page in the browser

```ts
ctx.routes.register('/p/tool-hello', pageRouter, { auth: 'session' });
ctx.uiRoutes.register({ routeId: 'greetings', path: '/greetings', title: 'Greetings' });
```

Mount pages under `/p/<your id without the @scope/>`. `ctx.uiRoutes.register`
publishes the page to the catalogue that channel-teams' Hub cards and tab
configuration read; `path` is relative to that `/p/<slug>` mount. For an entry
in the navigation of idaria Admin, use `ctx.uiRoutes.registerNav({ navId,
label: { en, de }, href })` (or `pluginUi: true` for a bundled UI).

### The same page as a Teams tab

A Teams tab opens its URL as a plain GET: no idaria session cookie, no token.
A `'session'` page therefore answers 401 inside Teams. Do **not** fix that by
switching a page that shows data to `'public'` or `'custom'`. Use the pattern
the example implements ([`src/teamsTab.ts`](../../examples/tool-plugin/src/teamsTab.ts)):

| Prefix | `auth` | Serves |
| --- | --- | --- |
| `/p/<slug><path>` | `'session'` | the page, for administrators in a browser |
| `/p/<slug>/teams<path>` | `'public'` | a **data-free** shell: title and a status line |
| `/p/<slug>/teams/_data<path>` | `'teams-sso'` | the page, only with a valid Teams token |

```ts
const MOUNT = '/p/tool-hello/teams';
ctx.routes.register('/p/tool-hello', pageRouter, { auth: 'session' });
ctx.routes.register(MOUNT, teamsTab.shell, { auth: 'public' });
ctx.routes.register(`${MOUNT}/_data`, teamsTab.data, { auth: 'teams-sso' });
ctx.uiRoutes.register({ routeId: 'greetings', path: '/teams/greetings', title: 'Greetings' });
```

```yaml
compat:
  core: ">=1.135.0 <2.0"     # = the @idaria/plugin-api devDependency; Teams SSO alone needs 1.51.0,
                             #   access scopes (below) 1.135.0
permissions:
  public_paths:
    - "/p/tool-hello/teams"
```

- **The shell** loads the Teams JS SDK 2.34.0 from
  `res.cdn.office.net` with its subresource-integrity hash, runs
  `app.initialize()` (an 8 s timeout shows "Open this page inside Microsoft
  Teams."), gets a token with `authentication.getAuthToken()`, fetches
  `<MOUNT>/_data<path>` plus `location.search` with
  `Authorization: Bearer <token>`, `credentials: 'omit'` and
  `cache: 'no-store'`, and replaces itself with the answer
  (`document.open(); document.write(html); document.close()`), or shows an
  error line.
- **The data router** is **one** router for all pages: the host dispatches a
  granted path to a single route entry, so several routers on the same prefix
  would serve only the first. It holds one fail-closed check for older hosts
  that do not know `'teams-sso'`, and the pages run **from inside** that
  check:

  ```ts
  const pagesRouter = express.Router();
  pagesRouter.use(pageRouter);  // reuse the session page's renderers

  data.use((req, res, next) => {
    if (!(req as { teamsSsoUser?: unknown }).teamsSsoUser) {
      res.status(401).json({ code: 'auth.teams_sso_required' });
      return;
    }
    pagesRouter(req, res, next);
  });
  ```

  Do not write the check as a layer that calls `next()` and mount the pages
  as a later layer (`data.use(check); data.use(pageRouter)`). Then every way
  the check hands the request on leads to the pages, not only the branch that
  saw a user. Called from inside the check, the pages have one way in. Newer
  hosts (core 0.315.5 and later, ADR 0449 in the idaria repo) run a plugin's
  `'session'` and `'teams-sso'` routers the same way; the check in your
  router keeps the pattern on every host. Build any authentication check of
  your own in front of a router like this.

- **The `uiRoutes` descriptor** points at the shell (`/teams<path>`), because
  channel-teams pins that path as the tab URL.
- **Who gets in.** The host checks the token's signature against Entra, that
  it was issued for a bot of the installed, active `@idaria/channel-teams` to
  a Teams or Microsoft 365 client, that it is a delegated token of a tenant
  **member** (guest accounts, personal Microsoft accounts and app-only tokens
  are refused), and its lifetime. Every failure is the same
  `401 {"code":"auth.teams_sso_required"}`. An idaria session cookie does
  **not** open a `'teams-sso'` route. Without an access scope every member of
  the bot's tenant can open the tab; granting the path is the administrator's
  consent to that reach. To narrow it, give the data route an access scope
  (see [Access scopes](#access-scopes-who-may-see-a-page-or-a-tools-data)),
  never a list of `oid`s in your handler.
- **The user** is on `req.teamsSsoUser`, typed `TeamsSsoUser`
  (`{ oid, tenantId, appId, upn? }`). `upn` is for display and logs;
  authorise on `oid`.

A real Teams tab login also needs the Entra "Expose an API" setup
(`access_as_user` scope, Teams clients pre-authorized) on the bot's app
registration; that is channel-teams setup, not plugin code.

### A webhook

A route an external system calls without any idaria credential uses
`auth: 'custom'` and checks every request itself. For an HMAC signature, take
`body: 'raw'` and sign the bytes as they arrived. The channel example does
exactly that; see [03 · Build a channel](./03-build-a-channel.md#inbound-the-webhook-route).

## Access scopes: who may see a page or a tool's data

Some data is for part of the organisation only: personnel data, contents of
a discussion, figures of one department. A plugin does not keep lists of
people for that. It **names what needs protecting**, the administrator **binds
it to people and groups**, and the kernel **checks it** (ADR 0424, plugin-api
1.135.0, idaria core v0.302.0 or newer).

**1. Declare the scope** in `permissions.access_scopes`: an `id` (lower-case
dotted segments, at most 64 characters), a `label` and a `reason`, each a
locale map or a bare string read as English; at most 16 entries. The
administrator decides on the `reason`, so say what a holder gets to see.

```yaml
permissions:
  access_scopes:
    - id: "hello.stats"
      label: { en: "Greeting statistics", de: "Begrüßungsstatistik" }
      reason:
        en: "Shows how many greetings were served and who was greeted last."
        de: "Zeigt, wie viele Begrüßungen es gab und wer zuletzt begrüßt wurde."
```

**2. Name it where the data leaves**, and only when the host enforces scopes:

```ts
if (ctx.accessScopes) {
  ctx.routes.register('/p/tool-hello', pageRouter, { auth: 'session', scope: 'hello.stats' });
  ctx.routes.register(`${MOUNT}/_data`, teamsTab.data, { auth: 'teams-sso', scope: 'hello.stats' });
  ctx.tools.register(statsSpec, statsHandler, { accessScope: 'hello.stats' });
}
```

- **One feature test:** `ctx.accessScopes` exists only on a host that checks
  scopes at routes **and** tools. Without it, register nothing for that data
  (the example keeps `hello_say` and drops `hello_stats` and the page): a host
  before plugin-api 1.126.0 ignores `scope` and `accessScope` and would serve
  the data to everyone; a host from 1.126.0 to 1.134.x refuses the
  registration, so the activation fails. Raise `compat.core` (and the
  plugin-api devDependency) to `>=1.135.0`.
- **Routes:** `scope` only with `auth: 'session'` or `'teams-sso'`, never with
  `'public'`, `'custom'` or `body: 'raw'`; the registration throws for a scope
  the manifest does not declare. The kernel checks after authentication and
  answers `403 access.scope_required` with a body that names no scope. Every
  signed-in account is an administrator today, so on a `'session'` route the
  scope narrows nothing yet; on a Teams tab it does: administrators and the
  people and groups the scope is bound to get in, every other tenant member
  is refused. An administrator counts as one in a Teams tab only with an Entra
  account of the same tenant (an account with a local password is an
  administrator in the browser alone). Show a sentence like "No access. Ask your administrator for
  access." for a 403 in the tab shell.
- **Finer checks in a handler:** the kernel states the caller on
  `req.idariaCaller` (`readRouteCaller(req)`) on every `'session'` and
  `'teams-sso'` route; `requireRouteScope(req, id)` and `routeScopeGuard(id)`
  from `@idaria/plugin-api` refuse when the caller does not hold the scope or
  no caller was stated. Prefer `requireRouteScope(req, id)` at the top of the
  handler, so the handler's work runs only after it; `routeScopeGuard(id)`
  is the same check as a layer and relies on the host's check in front of
  your router. `ctx.accessScopes.routeCallerHolds(req, id)` asks the
  kernel again, for a response that stays open.
- **Tools:** the kernel runs a tool registered with `accessScope` only when
  everyone its answer reaches holds the scope. In a run no person's message
  started, the run's originator must hold it: the creator of a routine or
  trigger, whoever published the workflow version that runs, the owner of an
  API key. A run that a person's channel message set off is checked against
  the readers of that chat instead. The result keeps the scope as a
  label: later answers built on it are checked against their own readers, and
  in the same turn a call out of the kernel passes only into a tool registered
  with the same scope or into a system whose readership the administrator declared
  and which holds the scope (fetch other data first). A tool that serves several scopes asks
  `ctx.accessScopes.turnAudienceHolds(id)` per call. A scoped tool sends
  nothing to people by its own means; sending goes through the kernel's send
  services.
- **Who holds a scope** is the administrator's choice on the plugin page
  (**Access**): people by e-mail address or directory entry, and **groups**
  (the Conductor groups, managed under Workflows › Groups; "group" is the
  product term, the code says `role:<key>`). Administrators hold every scope.
  A scope nobody is bound to admits administrators only, so after an update
  that adds a scope, bind it right away.
- A scope protects against callers, not against plugin code: never name people
  in the plugin, and never hand the data out on a path without the scope.

## Scheduled jobs

Declare jobs in the manifest (pre-registered by the host) or register them in
code:

```ts
const dispose = ctx.jobs.register(
  { name: 'refresh-cache', schedule: { cron: '*/15 * * * *' }, overlap: 'skip' },
  async (signal) => { /* pass `signal` to fetch; it aborts on deactivate/timeout */ },
);
```

`schedule` is `{ cron }` or `{ intervalMs }`; `timeoutMs` defaults to 30 s;
`overlap` is `'skip'` (default) or `'queue'`. A throw is logged and does not
cancel future ticks.

## No prompt-partials

A capability plugin ships no `skills` of `kind: prompt_partial` and no
`AGENT.md`; the kernel rejects both. Put tool knowledge into the tool
descriptions and `playbook.when_to_use`, and the job into
[`agent_templates`](#agent-templates).

## Build & install

```bash
npm run build -w examples/tool-plugin
# → examples/tool-plugin/out/acme-tool-hello-0.1.0.zip
```

Upload via **idaria Admin → Store → Upload**, fill the setup form, create an agent
from the `greeter` template in the Agent Builder (or grant the plugin to an
existing agent) and prompt it (e.g. *"Say hello to Ada."*). The browser page is at
`/p/tool-hello/greetings`; the Teams tab needs the
`/p/tool-hello/teams` grant and an active `@idaria/channel-teams`.

## Many tools

For a plugin with many tools and shared state, keep the handlers in a separate
module (a toolkit of `{ name, description, input, run }`) and register them in
one loop from `activate`, as the Plugin Builder's `tool` and `integration`
boilerplates do (`registerTools.ts`). `activate` still returns only
`{ close }`: the toolkit object is never returned to the kernel.

→ Next: [03 · Build a channel](./03-build-a-channel.md) ·
[04 · Manifest & packaging](./04-manifest-and-packaging.md)
