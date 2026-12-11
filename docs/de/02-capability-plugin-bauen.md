# 02 · Capability-Plugin bauen

Ein **Capability-Plugin** liefert **Tools** (Manifest `kind: tool`, oder
`integration`, wenn es ein System mit eigenen Secrets anbindet). Es
deklariert sie (`capabilities`) und implementiert sie im Code. Der Administrator
gewährt das Plugin im Agent Builder einem Agenten, und dieser Agent entscheidet,
wann er die Tools aufruft. Das ausgearbeitete Beispiel ist
[`examples/tool-plugin`](../../examples/tool-plugin) — `@acme/tool-hello`.
Es liefert außerdem eine Seite aus, die im Browser und als Microsoft-Teams-Tab
funktioniert ([Seiten und Teams-Tabs](#seiten-und-teams-tabs)).

## Was ein Plugin ist, und was nicht

Ein Plugin ist nur die Lieferform. Sein Manifest-`identity.kind` ist einer von:

| Kind | In einem Satz |
| --- | --- |
| `integration` | Zugang zu einem System (eigene Secrets oder eigenes System), angeboten als Tools und Services. |
| `tool` | Ein Tool oder eine Gruppe von Tools mit lokaler Logik und ohne eigene Secrets. |
| `skill` | Ein wiederverwendbares Vorgehen, dem ein Agent folgen kann. |
| `channel` | Eine Oberfläche, die Nutzer-Nachrichten rein- und Antworten rausroutet ([03](./03-channel-bauen.md)). |
| `model` | Ein Modell-, Embedding- oder Transkriptions-Provider; nur das Modell-Gateway des Kernels ruft ihn auf. |
| `archetype` | Ein Blueprint: eine Art von Agent (wie sich ein Agent verhält), im Agent Builder wählbar. |
| `system-module` | Eine Systemfunktion: Infrastruktur von idaria selbst. |
| `agent-template` | Nur Vorlagen (siehe unten), keine Tools. |

`agent` und `extension` gibt es **nicht mehr** (`provider` und `ui` sind
ebenfalls ausgemusterte Namen). Was früher eine `extension` war, deklariert
`system-module`, oder `model`, wenn es ein Modell-Provider ist. Ein
früheres `agent`-Plugin wird zu einem `tool`- oder `integration`-Plugin plus
Agent-Vorlage. Der Kernel lehnt ein Paket, das noch ein entferntes Kind
deklariert, beim Upload und bei der Installation ab und führt ein bereits
installiertes nicht aus.

**Die Grenze.** Ein Plugin hat weder eine Persönlichkeit noch eine eigene
Modell-Schleife. Der Kernel lehnt ein Manifest mit `persona`, `speaker`,
`personality` oder `system_prompt` ab, ebenso einen `skills`-Eintrag mit
`kind: prompt_partial` und eine `AGENT.md` (`AGENT.md` ist nur beim Kind
`agent-template` erlaubt). Es gibt kein `ctx.subAgent` und kein Toolkit-Objekt
als Rückgabe von `activate`. Ein Plugin hat auch keine Chat-Erinnerung;
eigener technischer Zustand ist in Ordnung.

Was früher Persönlichkeits-Text war, geht an zwei Stellen hin:

- **Tool-Wissen** (was ein Tool tut, wann man es nutzt, was es nicht kann)
  steht in der Tool-`description` und in `playbook.when_to_use`.
- **Die Aufgabe** (wer der Agent ist, wie er arbeitet) steht in einer
  **Agent-Vorlage**.

## Agent-Vorlagen

`agent_templates` ist ein flacher Block inaktiver Vorlagen in `manifest.yaml`.
Ein Administrator macht daraus im Agent Builder einen Agenten und gewährt dort das
Plugin. Das Installieren des Plugins legt keinen Agenten an und gewährt
nichts. Liefere je eine Vorlage pro Sprache:

```yaml
agent_templates:
  - id: "greeter"                 # ^[a-z][a-z0-9-]{0,62}$, eindeutig im Paket
    archetype: "standard"         # optional
    name: "Begrüßer"              # <= 120
    short_description: "…"        # <= 80
    long_description: "…"         # <= 4000
    instructions: |               # <= 20000: Aufgabe und Arbeitsweise
      Du bist ein herzlicher, knapper Begrüßer. …
    language: "de"                # BCP 47
    verbosity: "brief"            # tldr | brief | standard | detailed | max (optional)
    persona:                      # optional: Achsen des Agent Builders, 0-100
      axes: { warmth: 70, conciseness: 80 }
    capabilities: ["@acme/tool-hello"]   # nur Vorschläge
```

Der Block wird **streng** gelesen: Ein unbekanntes Feld lässt das ganze
Manifest ablehnen. Erlaubte Persönlichkeits-Achsen: `formality`, `directness`,
`warmth`, `humor`, `sarcasm`, `conciseness`, `proactivity`, `autonomy`,
`risk_tolerance`, `creativity`, `drama`, `philosophy`; dazu optional
`template` und `custom_notes` (<= 2000).

## Der Vertrag

```ts
import type { PluginContext } from '@idaria/plugin-api';

export const PLUGIN_ID = '@acme/tool-hello' as const;

export interface PluginHandle {
  close(): Promise<void>;
}

export async function activate(ctx: PluginContext): Promise<PluginHandle> {
  // …Tools registrieren, Ressourcen öffnen…
  return {
    async close() {
      // …Ressourcen freigeben…
    },
  };
}

export default { PLUGIN_ID, activate };
```

- `activate` wird **einmal** aufgerufen, wenn das Plugin aktiviert wird. Bleib
  unter 10 s: kein Vollsync, kein Massen-Crawl.
- Es gibt nur `{ close }` zurück (kein Toolkit); der Host ruft `close()` beim Deaktivieren,
  Deinstallieren oder Herunterfahren. Bleib unter 5 s und gib Timer, Sockets
  und Intervalle wirklich frei.
- `PLUGIN_ID` muss `identity.id` in `manifest.yaml` **und** dem Package-`name`
  entsprechen.
- Jedes `register(...)` auf `ctx` gibt eine Dispose-Funktion zurück. Ruf sie
  alle in `close()` auf.

## Ein Tool registrieren

Ein Tool besteht aus einem JSON-Schema-Input und einem Handler, der einen
**String** zurückgibt (meist JSON, das das Modell liest). Tool-Namen sind über
die ganze Instanz eindeutig, behalte also einen Plugin-Präfix (`hello_say`,
nicht `say`):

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

**Code und Manifest synchron halten.** Jedes registrierte Tool braucht einen
passenden Eintrag unter `capabilities` in `manifest.yaml` (gleiche `id`/`name`
und `input_schema`). Diese deklarative Kopie zeigt der Kernel dem Modell und
nutzt sie zum Routing.

### Seiteneffekte

Jede Capability gibt in `side_effects` an, was das Tool mit einem System macht:

```yaml
capabilities:
  - id: "hello_say"
    side_effects: "none"      # read | write | none
```

| Wert | Bedeutung |
| --- | --- |
| `read` | Liest ein System und ändert nichts. |
| `write` | Ändert ein System. Der Kernel behandelt den Aufruf als einen, der Sorgfalt braucht (Bestätigung, Schutz gegen doppelte Schreibvorgänge). |
| `none` | Berührt kein System (reine Berechnung, der eigene Zähler des Plugins). |

Ein registriertes Tool ohne `capabilities`-Eintrag gilt als `unknown`;
deklariere also jedes Tool.

Das optionale dritte Argument (`ToolRegistrationOptions`):

| Option | Zweck |
| --- | --- |
| `promptDoc` | Ein Absatz, der in die Tool-Liste des System-Prompts eingefügt wird. |
| `isAvailable: () => boolean` | Blendet das Tool (Spec und `promptDoc`) in Turns aus, in denen es nur scheitern kann, etwa ein Tool, das nur manche Channels bedienen. Wird pro Turn ausgewertet und muss für den ganzen Turn gleich antworten. Es blendet nur aus: Der Handler muss einen Aufruf trotzdem wahrheitsgemäß beantworten. Ab plugin-api 1.31.0; ältere Hosts ignorieren es. |
| `writeCapabilities` | Erklärt, dass das Tool Daten ändern kann; das schaltet den Schutz gegen doppelte Schreibvorgänge ein. Kombiniere es mit `side_effects: "write"`. |
| `attachmentSink` | Sammelt pro Turn die Medien ein, die das Tool erzeugt hat. |

### Fehler, die das Modell lesen kann

Ein geworfener Fehler erreicht das Modell nur als zurückgehaltener Hinweis
(„das Ergebnis ist unbekannt"). Hat das Tool den Aufruf **nicht** ausgeführt
und kannst du den Grund in einer Nachricht nennen, die gefahrlos sichtbar sein
darf (keine Datensätze, kein Fehlertext von außen), wirf stattdessen einen
`ToolRefusalError`:

```ts
throw Object.assign(new Error('Ticket ids are numeric, e.g. 4711.'), {
  name: 'ToolRefusalError',
});
```

Hosts erkennen ihn am `name` (ab plugin-api 1.28.0). Diese Form lädt also auch
auf einem älteren Host, der ihn wie jeden anderen Fehler zurückhält. Setzt du
den Host ohnehin voraus, geht auch
`import { ToolRefusalError } from '@idaria/plugin-api'`.

## Konfiguration & Secrets lesen

Manifest-`setup.fields` werden zu Eingaben, die der Administrator bei der
Installation ausfüllt:

```ts
const greeting = ctx.config.get<string>('greeting') ?? 'Hello';   // normales Feld
const apiKey   = await ctx.secrets.require('api_key');            // type: secret
```

`ctx.secrets.require` wirft, wenn das Secret fehlt; `ctx.secrets.get` gibt
`undefined` zurück. Deklariere jedes Feld unter `setup.fields`, sonst fragt der
Host es nicht ab. Beide Accessoren lösen außerdem entlang der
`depends_on`-Kette auf: Ein Plugin, das von einer Integration abhängt, liest
deren Secrets über den Key, ohne sie zu benennen. Deklariere ein Feld also nur
selbst, wenn es kein Parent schon hat.

> **Sag dem Administrator, wie er an diese Werte kommt.** Für alles, was er
> *außerhalb* von idaria einrichten muss (API-Key erstellen, App registrieren),
> ergänze ein lokalisiertes `setup.guide` im Manifest. Es erscheint neben
> diesen Feldern auf der Hub-Seite und im Store. Siehe
> [Manifest & Packaging](./04-manifest-und-packaging.md).

## Die Verbindung prüfen: `verifyConnection`

Prüfe Secrets **nicht** in `activate`: Eine Aktivierung darf nicht
scheitern, weil das Zielsystem gerade nicht erreichbar ist. Exportiere
stattdessen neben `activate` ein optionales `verifyConnection` (ab plugin-api
1.35.0). Der Host ruft es nach jeder erfolgreichen Aktivierung auf und wenn
der Administrator *Erneut prüfen* klickt, mit 5 s Budget, und es kann die
Aktivierung nie scheitern lassen:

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
    if (cause) return { status: 'rejected', cause, title: 'Nicht verbunden', detail: 'Der API-Key wurde abgelehnt.' };
    return res.ok ? { status: 'connected', title: 'Verbunden' } : { status: 'inconclusive' };
  } catch {
    return { status: 'inconclusive' };   // Timeout, DNS, Ausfall: Status des Administrators bleibt
  }
}
```

`rejected` färbt das Plugin rot **und** entzieht ihm seine Tools. Der Host
nimmt es deshalb nur mit einem `cause` an (`http_401`, `http_403_auth`,
`protocol_auth_failure`); ohne wird es zu `inconclusive` herabgestuft.
`classifyHttpAuthFailure` und `PluginConnectionVerdict` gibt es ab plugin-api
1.35.0, also in jeder Version auf npm (ab 1.120.0); `@idaria/plugin-api`-
devDependency und Untergrenze von `compat.core` bleiben wie immer gleich (siehe
[01](./01-erste-schritte.md#gegen-welche-idaria-version-du-baust)).

Probleme, die du später bemerkst (ein Key wird im Betrieb widerrufen), meldest
du selbst: `ctx.status.report({ state: 'error', title, detail })`, und
`ctx.status.clear()`, sobald sie behoben sind. `state: 'ok'` mit `title`
erscheint als positives Badge mit einer Zeit, die der Host setzt.

`ctx.smokeMode` ist `true`, wenn der Agent Builder das Plugin nur aktiviert,
um seine Admin-Routen zu prüfen. Verzweige darauf, um Mock-Daten zu liefern,
statt eine nicht idempotente API aufzurufen.

## Ins Netz rufen

Ausgehendes HTTP ist gesperrt, bis du die Hosts deklarierst:

```yaml
permissions:
  network:
    outbound:
      - "api.example.com"
      - "*.example.com"     # eine Subdomain-Ebene, nicht example.com selbst
```

…erst dann ist `ctx.http` vorhanden. Schick **allen** Traffic darüber, damit
Allow-List, SSRF-Schutz und Rate-Limit (60 Requests pro gleitender Minute)
greifen. Das ist mehr als ein Rat: Der Kernel sandboxt den globalen `fetch`
(`PLUGIN_EGRESS_MODE`), ein Plugin, das am `ctx.http` vorbei ins Netz geht,
wird blockiert oder protokolliert. Nutz auch weder `node:http(s)` noch ein SDK
mit eigenem Netzwerk; richte ein SDK auf `ctx.http.fetch` aus, wenn es dir
eine `fetch`-Implementierung erlaubt:

```ts
if (!ctx.http) throw new Error('manifest must declare permissions.network.outbound');
const res = await ctx.http.fetch('https://api.example.com/v1/ping');
```

Ein Host außerhalb der Liste wirft `HttpForbiddenError`, ein überschrittenes
Budget `HttpRateLimitError`. Zeilenprotokolle (SMTP, IMAP) laufen über
`ctx.net.connect` und sind über `permissions.network.outbound_tcp` freigegeben.

## Ein Modell nutzen: nur `ctx.llm`

Ein Plugin spricht nie selbst mit einem Modell-Provider. Braucht ein Tool ein
Sprachmodell (Extraktion, Zusammenfassung), deklariere `permissions.llm` und
ruf `ctx.llm` auf: Es läuft im Turn des aufrufenden Agenten, mit Modell-Allow-
List, Aufruf-Budget und Token-Limit aus deinem Manifest (siehe
[04](./04-manifest-und-packaging.md)).

Das ist **nicht** erlaubt:

- `anthropicClient@1`, `llm@1` oder `llmProviderPool` unter `requires`,
- ein eigener Anthropic- oder OpenAI-Client,
- ein `fetch` auf den Host eines Modell-Providers.

Nur Plugins vom Kind `model` rufen Modell-APIs auf, und sie ruft nur das
Modell-Gateway des Kernels auf. `embeddingClient@1` und `transcription@1`
bleiben erlaubt; der Kernel bindet sie an das Gateway.

## Andere Plugins nutzen: `requires`, `optional_requires`, `depends_on`

Plugins teilen Capabilities über `ctx.services`. Der Service-Name **ist** der
Capability-Name, und du darfst nur Namen auflösen, die dein Manifest
deklariert:

```yaml
requires: ["embeddingClient@^1"]         # muss bereitgestellt sein, sonst scheitert die Installation
optional_requires: ["transcription@^1"]  # darf fehlen
```

```ts
const embed = ctx.services.get<MyEmbedder>('embeddingClient');        // requires
const stt = ctx.services.getOptional<MyStt>('transcription');          // optional_requires
```

Ein nicht deklarierter Name wirft `ServiceNotDeclaredError` (ein
Manifest-Fehler), was etwas anderes ist als `undefined` (kein Provider
installiert). Ein optionaler Provider kann nach dir aktiviert werden; löse
optionale Services deshalb erst bei der ersten Nutzung auf.

`depends_on` nennt konkrete Plugin-IDs statt Capabilities. Der Host
installiert dein Plugin erst, wenn diese Parents installiert sind, und dein
`ctx.secrets`/`ctx.config` liest bis zu ihren Werten durch (siehe oben).

## Den Wissensgraph nutzen

Ein Plugin erreicht den Graphen auf zwei Wegen. `ctx.knowledgeGraph` ist der
normale: Er schreibt die eigenen Entities des Plugins und durchsucht Turns.
Den Service `knowledgeGraph@1` aus `ctx.services` brauchst du nur, um
Stammdaten mit `findEntities` zu lesen. Beide begrenzt der Kernel (idaria
ADR-0044, ab plugin-api 1.96.0; die Entity-System-Prüfungen aus ADR-0167 ab
1.98.0).

### `ctx.knowledgeGraph`: Entities schreiben, Turns durchsuchen

`ctx.knowledgeGraph` gibt es, wenn das Manifest mindestens ein Entity-System
deklariert:

```yaml
permissions:
  graph:
    entity_systems: ["acme"]
```

| Methode | Was sie tut |
| --- | --- |
| `ingestEntities(entities)` | Schreibt Entities. Jedes `system` muss in deinen `entity_systems` stehen, sonst `KgEntityNamespaceError`, und nichts wird geschrieben. |
| `ingestFacts(facts)` | Schreibt Fakten. `factId` muss eine Fakt-ID sein (`fact:…`), und jede ID in `mentionedEntityIds` muss eines deiner Systeme tragen (`<system>:<model>:<id>`), sonst `KgEntityNamespaceError`. |
| `searchTurns(opts)`, `findEntityCapturedTurns(opts)`, `getNeighbors(nodeId)` | Lesen Turns und Nachbarn, **nur innerhalb eines Turns** und nur, was die Graph-Lesegrenze des Turns zulässt. Das Ergebnis kann leer sein. Außerhalb eines Turns werfen sie `GraphServiceRefusedError` (`no-boundary`). |
| `stats()` | Grobe Zählwerte, innerhalb und außerhalb eines Turns. |
| `entitySystems` | Die Systeme, mit denen der Accessor angelegt wurde. |

Die eigenen Namespaces des Kernels (`turn`, `session`, `user`, `fact`,
`process`, `dataset`, jede Channel-Art, …) und jeder Wert mit Doppelpunkt
sind nie ein Entity-System: Der Manifest-Loader streicht sie aus
`entity_systems`. Der Graph-Provider wird bei jedem Aufruf aufgelöst; ist kein
`knowledgeGraph`-Provider installiert, wirft ein Aufruf
`KgServiceUnavailableError`.

„Innerhalb eines Turns“ heißt: während der Kernel einen Chat-Turn
ausführt, zum Beispiel wenn der Agent deinen Tool-Handler aufruft.
`activate()`, Jobs, Routen, Webhooks und ein Tool, das über den öffentlichen
MCP-Endpunkt aufgerufen wird, laufen außerhalb eines Turns, ein
Turn-Lesezugriff wirft dort:

```ts
import { GraphServiceRefusedError, type PluginContext } from '@idaria/plugin-api';

async function syncCustomer(ctx: PluginContext, id: string, name: string) {
  const kg = ctx.knowledgeGraph;
  if (!kg) return; // keine entity_systems deklariert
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

### `knowledgeGraph@1` über `ctx.services`: nur Stammdaten

`ctx.knowledgeGraph` hat kein `findEntities`. Um Stammdaten nachzuschlagen
(einen Odoo-Partner, eine Confluence-Seite), deklarierst du den Service und
typisierst die eine Methode, die du aufrufst:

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

`ctx.services.get('knowledgeGraph')` liefert nicht den rohen Service. Den
bekommen nur die Graph-Provider und die Kernel-Module, die die Lesegrenze
umsetzen. Jedes andere Plugin bekommt eine begrenzte Form:

| Methoden | Verhalten |
| --- | --- |
| `findEntities` | Geht innerhalb und außerhalb eines Turns. In einem an einen Chat gebundenen Turn bleiben Stammdaten, die kein Turn erfasst hat, plus Entities, die ein von der Grenze zugelassener Turn erfasst hat. |
| `ingestEntities`, `ingestFacts`, `stats` | Wie bei `ctx.knowledgeGraph`, mit derselben Prüfung gegen `entity_systems`. |
| `searchTurns`, `findEntityCapturedTurns`, `searchTurnsByEmbedding`, `getNeighbors`, `getSession` | Nur innerhalb eines Turns, innerhalb seiner Grenze; außerhalb eines Turns `no-boundary`. |
| Plan-Methoden (`getPlan`, `ingestPlan`, …) | Nur innerhalb eines Turns und nur für den eigenen Chat des Turns. Ein Plan anderswo liest sich als nicht vorhanden; ein Schreibzugriff dort wirft `out-of-scope`. |
| Alles, was Daten über Nutzer oder Agenten hinweg liest oder ändert (Turn-Ingest, Session-Listen, kuratiertes Gedächtnis, Purges, Topics, Review-Queues, Datasets) | Wirft `kernel-only`. |

Methoden, die ein Provider über den Vertrag hinaus hat, fehlen auf dem
begrenzten Objekt.

### `GraphServiceRefusedError`

Die begrenzten Services und die Turn-Lesezugriffe von `ctx.knowledgeGraph`
werfen `GraphServiceRefusedError` aus `@idaria/plugin-api`. Der Fehler trägt
`pluginId`, `capability` (zum Beispiel `knowledgeGraph` oder
`ctx.knowledgeGraph`), `method` und `reason`:

| `reason` | Bedeutung | Was zu tun ist |
| --- | --- | --- |
| `no-boundary` | Ein Turn-, Session-, Nachbar-, Plan- oder Prozess-Lesezugriff oder ein Plan- oder Prozess-Schreibzugriff außerhalb eines Turns (oder bevor die Grenze des Turns gesetzt ist). | Den Lesezugriff aus einem Tool-Handler während eines Turns machen; in `activate()`, Jobs, Routen oder Webhooks keine Turns lesen. |
| `kernel-only` | Die Methode arbeitet über Nutzer oder Agenten hinweg. Nur Kernel-Module rufen sie auf. | Nicht aus einem Plugin aufrufen. |
| `out-of-scope` | Ein Plan-Schreibzugriff außerhalb des eigenen Chats des Turns, oder ein Prozess, der in den Bereich eines anderen Agenten geschrieben wird. (Ein Plan-Lesezugriff dort liefert stattdessen nichts.) | Im aktuellen Chat bleiben. |

### `memoryStore@1` erreicht kein privates Gedächtnis

Das begrenzte `memoryStore@1` erreicht nie die privaten `/memories`-Bäume
(`orchestrators`, `agents`, `contexts`, `sessions`, `chat-sessions`,
`ui-prefs`, `_plugin-trees`) und keine losen Dateien an der Wurzel, weder
innerhalb noch außerhalb eines Turns. Ein abgelehnter Pfad wirft
`MemoryPathError`, nicht `GraphServiceRefusedError`. Ein Plugin liest `core`
und die übrigen `_*`-Bäume und ändert nur die Top-Level-Bäume, die es unter
`permissions.memory.trees` deklariert und besitzt
([04](./04-manifest-und-packaging.md)). Seine eigenen Notizen laufen über
`ctx.memory`.

## Seiten und Teams-Tabs

Ein Plugin kann mit `ctx.routes.register(prefix, router, options)` eigene
HTTP-Routen ausliefern. Der Host legt eine feste Kette um deinen
Express-Router: Deaktivierungs-Guard → Auth-Prüfung, und aus dieser Prüfung
heraus Body-Parser und dein Router.

**`auth`** (Default `'session'`):

| Modus | Wer kommt rein |
| --- | --- |
| `'session'` | Requests mit gültiger idaria-Administrator-Session. Auf **jedem** Prefix, `/p/…` eingeschlossen: Kein Prefix ist ausgenommen. |
| `'public'` | Alle. Nur für Inhalte, die jeder sehen darf, etwa eine Seitenhülle ohne Daten. |
| `'custom'` | Alle, und dein Router sagt zu, jeden Request selbst zu authentifizieren (Webhook-HMAC, OAuth-`state`, signierte Links). |
| `'teams-sso'` | Requests mit gültigem Microsoft-Teams-SSO-Token, das der Host prüft (ab plugin-api 1.51.0). Siehe unten. |

`'public'`, `'custom'` und `'teams-sso'` brauchen **zwei** Dinge:

1. Das Prefix liegt unterhalb eines Eintrags in `permissions.public_paths`
   deines Manifests, sonst wirft `register()`. Jeder Eintrag ist ein schlichter
   Pfad mit mindestens zwei Segmenten (keine Wildcards, kein
   Percent-Encoding), unter `/api/plugins/` oder unter einem Prefix, an dem
   dein Plugin einen Router registriert. Die Prüfung geht in eine Richtung:
   Eine Deklaration `/api/plugins/acme/hooks` erlaubt
   `register('/api/plugins/acme/hooks', …)`, aber nicht
   `register('/api/plugins/acme', …)`.
2. Der Administrator gibt diesen Pfad frei, im Install-Dialog oder später auf der
   Store-Seite des Plugins. Bis dahin liefert der Host ihn gar nicht aus, und
   die Freigabe endet, wenn das Plugin deaktiviert wird.

Einen Modus „ohne Auth", den du selbst wählen kannst, gibt es nicht: Du
beantragst ein Prefix, der Administrator stimmt zu.

**`body`** (Default `'json'`): `'json'` ist geparstes JSON (10 MB); `'raw'`
liefert die unveränderten Bytes als `Buffer` auf `req.body` und `req.rawBody`
(Default 512 KB, änderbar mit `bodyLimit`), genau das, was eine HMAC-Prüfung
braucht; `'none'` hängt keinen Parser ein. `'raw'` wird vor der
Authentifizierung gepuffert und braucht deshalb dieselbe
`public_paths`-Deklaration wie `'public'`.

### Eine Seite im Browser

```ts
ctx.routes.register('/p/tool-hello', pageRouter, { auth: 'session' });
ctx.uiRoutes.register({ routeId: 'greetings', path: '/greetings', title: 'Greetings' });
```

Hänge Seiten unter `/p/<deine ID ohne @scope/>` ein. `ctx.uiRoutes.register`
veröffentlicht die Seite im Katalog, den die Hub-Karten und die
Tab-Konfiguration von channel-teams lesen; `path` ist relativ zu diesem
`/p/<slug>`-Mount. Für einen Eintrag in der Navigation der Administrator-Weboberfläche
nimm `ctx.uiRoutes.registerNav({ navId, label: { en, de }, href })` (oder
`pluginUi: true` für eine mitgelieferte UI).

### Dieselbe Seite als Teams-Tab

Ein Teams-Tab öffnet seine URL als schlichten GET: kein idaria-Session-Cookie,
kein Token. Eine `'session'`-Seite antwortet in Teams deshalb mit 401. Behebe
das **nicht**, indem du eine Seite mit Daten auf `'public'` oder `'custom'`
stellst. Nimm das Muster, das das Beispiel umsetzt
([`src/teamsTab.ts`](../../examples/tool-plugin/src/teamsTab.ts)):

| Prefix | `auth` | Liefert |
| --- | --- | --- |
| `/p/<slug><path>` | `'session'` | die Seite, für Administratoren im Browser |
| `/p/<slug>/teams<path>` | `'public'` | eine Hülle **ohne Daten**: Titel und eine Statuszeile |
| `/p/<slug>/teams/_data<path>` | `'teams-sso'` | die Seite, nur mit gültigem Teams-Token |

```ts
const MOUNT = '/p/tool-hello/teams';
ctx.routes.register('/p/tool-hello', pageRouter, { auth: 'session' });
ctx.routes.register(MOUNT, teamsTab.shell, { auth: 'public' });
ctx.routes.register(`${MOUNT}/_data`, teamsTab.data, { auth: 'teams-sso' });
ctx.uiRoutes.register({ routeId: 'greetings', path: '/teams/greetings', title: 'Greetings' });
```

```yaml
compat:
  core: ">=1.135.0 <2.0"     # = @idaria/plugin-api-devDependency; Teams-SSO allein braucht 1.51.0,
                             #   Zugriffsbereiche (unten) 1.135.0
permissions:
  public_paths:
    - "/p/tool-hello/teams"
```

- **Die Hülle** lädt das Teams-JS-SDK 2.34.0 von `res.cdn.office.net` mit
  seinem Subresource-Integrity-Hash, ruft `app.initialize()` auf (nach 8 s
  Timeout erscheint „Open this page inside Microsoft Teams."), holt mit
  `authentication.getAuthToken()` ein Token, ruft `<MOUNT>/_data<path>` plus
  `location.search` mit `Authorization: Bearer <token>`,
  `credentials: 'omit'` und `cache: 'no-store'` ab und ersetzt sich durch die
  Antwort (`document.open(); document.write(html); document.close()`), sonst
  zeigt sie eine Fehlerzeile.
- **Der Daten-Router** ist **ein** Router für alle Seiten: Der Host leitet
  einen freigegebenen Pfad an genau einen Routen-Eintrag weiter, mehrere
  Router auf demselben Prefix würden also nur den ersten bedienen. Er enthält
  eine Prüfung, die für ältere Hosts ohne `'teams-sso'` geschlossen bleibt,
  und die Seiten laufen **aus dieser Prüfung heraus**:

  ```ts
  const pagesRouter = express.Router();
  pagesRouter.use(pageRouter);  // die Renderer der Session-Seite wiederverwenden

  data.use((req, res, next) => {
    if (!(req as { teamsSsoUser?: unknown }).teamsSsoUser) {
      res.status(401).json({ code: 'auth.teams_sso_required' });
      return;
    }
    pagesRouter(req, res, next);
  });
  ```

  Schreib die Prüfung nicht als Layer, der `next()` aufruft, mit den Seiten
  als späterem Layer (`data.use(check); data.use(pageRouter)`). Dann führt
  jeder Weg, auf dem die Prüfung den Request weitergibt, zu den Seiten, nicht
  nur der Zweig, der einen Nutzer gesehen hat. Aus der Prüfung heraus
  aufgerufen haben die Seiten genau einen Zugang. Neuere Hosts (Core 0.315.5
  und später, ADR 0449 im idaria-Repo) rufen die `'session'`- und
  `'teams-sso'`-Router eines Plugins genauso auf; die Prüfung in deinem
  Router hält das Muster auf jedem Host. Bau jede eigene
  Authentifizierungsprüfung vor einem Router so.

- **Der `uiRoutes`-Eintrag** zeigt auf die Hülle (`/teams<path>`), weil
  channel-teams genau diesen Pfad als Tab-URL festhält.
- **Wer reinkommt.** Der Host prüft die Signatur des Tokens gegen Entra, dass
  es für einen Bot des installierten, aktiven `@idaria/channel-teams` an einen
  Teams- oder Microsoft-365-Client ausgestellt wurde, dass es ein delegiertes
  Token eines **Mitglieds** des Tenants ist (Gastkonten, private
  Microsoft-Konten und reine App-Tokens werden abgewiesen), und seine
  Laufzeit. Jeder Fehler ist derselbe
  `401 {"code":"auth.teams_sso_required"}`. Ein idaria-Session-Cookie öffnet
  eine `'teams-sso'`-Route **nicht**. Ohne Zugriffsbereich kann jedes Mitglied
  des Bot-Tenants den Tab öffnen; die Freigabe des Pfads ist die Zustimmung
  des Administrators zu dieser Reichweite. Zum Einschränken gibst du der
  Datenroute einen Zugriffsbereich (siehe
  [Zugriffsbereiche](#zugriffsbereiche-wer-die-daten-einer-seite-oder-eines-tools-sieht)),
  nie eine `oid`-Liste im Handler.
- **Der Nutzer** steht auf `req.teamsSsoUser`, Typ `TeamsSsoUser`
  (`{ oid, tenantId, appId, upn? }`). `upn` ist für Anzeige und Logs;
  autorisiere auf `oid`.

Ein echter Login im Teams-Tab braucht außerdem die Entra-Einrichtung „Expose an
API" (Scope `access_as_user`, vorab autorisierte Teams-Clients) an der
App-Registrierung des Bots; das ist Einrichtung von channel-teams, kein
Plugin-Code.

### Ein Webhook

Eine Route, die ein externes System ohne idaria-Credential aufruft, nimmt
`auth: 'custom'` und prüft jeden Request selbst. Für eine HMAC-Signatur nimm
`body: 'raw'` und signiere die Bytes, wie sie ankamen. Genau das macht das
Channel-Beispiel; siehe [03 · Channel bauen](./03-channel-bauen.md#eingang-die-webhook-route).

## Zugriffsbereiche: wer die Daten einer Seite oder eines Tools sieht

Manche Daten sind nur für einen Teil der Organisation: Personaldaten, Inhalte
einer Moderation, Zahlen einer Abteilung. Ein Plugin führt dafür keine
Personenlisten. Es **benennt, was geschützt werden muss**, der Administrator
**bindet es an Personen und Gruppen**, und der Kernel **prüft** (ADR 0424,
plugin-api 1.135.0, idaria core v0.302.0 oder neuer).

**1. Scope deklarieren** in `permissions.access_scopes`: eine `id`
(kleingeschriebene, durch Punkte getrennte Segmente, höchstens 64 Zeichen),
ein `label` und eine `reason`, jeweils Locale-Map oder schlichter String (gilt
als Englisch); höchstens 16 Einträge. Der Administrator entscheidet anhand der
`reason`, also schreib hinein, was jemand mit dem Scope zu sehen bekommt.

```yaml
permissions:
  access_scopes:
    - id: "hello.stats"
      label: { en: "Greeting statistics", de: "Begrüßungsstatistik" }
      reason:
        en: "Shows how many greetings were served and who was greeted last."
        de: "Zeigt, wie viele Begrüßungen es gab und wer zuletzt begrüßt wurde."
```

**2. Dort nennen, wo die Daten rausgehen**, und nur, wenn der Host Scopes prüft:

```ts
if (ctx.accessScopes) {
  ctx.routes.register('/p/tool-hello', pageRouter, { auth: 'session', scope: 'hello.stats' });
  ctx.routes.register(`${MOUNT}/_data`, teamsTab.data, { auth: 'teams-sso', scope: 'hello.stats' });
  ctx.tools.register(statsSpec, statsHandler, { accessScope: 'hello.stats' });
}
```

- **Ein Feature-Test:** `ctx.accessScopes` gibt es nur auf einem Host, der
  Scopes an Routen **und** Tools prüft. Ohne ihn registrierst du für diese
  Daten nichts (das Beispiel behält `hello_say` und lässt `hello_stats` und die
  Seite weg): Ein Host vor plugin-api 1.126.0 ignoriert `scope` und
  `accessScope` und würde die Daten allen ausliefern; ein Host von 1.126.0 bis
  1.134.x lehnt die Registrierung ab, die Aktivierung scheitert.
  `compat.core` (und die plugin-api-devDependency) auf `>=1.135.0` anheben.
- **Routen:** `scope` nur mit `auth: 'session'` oder `'teams-sso'`, nie mit
  `'public'`, `'custom'` oder `body: 'raw'`; für einen Scope, den das Manifest
  nicht deklariert, wirft die Registrierung. Der Kernel prüft nach der
  Authentifizierung und antwortet `403 access.scope_required`, ohne den Scope
  zu nennen. Heute ist jedes angemeldete Konto Administrator, auf einer
  `'session'`-Route schränkt der Scope also noch nichts ein; auf einem
  Teams-Tab schon: Administratoren und die Personen und Gruppen, an die der
  Scope gebunden ist, kommen rein, jedes andere Tenant-Mitglied nicht. Als
  Administrator gilt im Teams-Tab nur, wer ein Entra-Konto im selben Tenant
  hat (ein Konto mit lokalem Passwort ist nur im Browser Administrator). Zeig in
  der Tab-Hülle bei 403 einen Satz wie „Kein Zugriff – bitte die Freigabe beim
  Administrator anfragen.“
- **Feinere Prüfung im Handler:** Der Kernel nennt den Aufrufer auf jeder
  `'session'`- und `'teams-sso'`-Route in `req.idariaCaller`
  (`readRouteCaller(req)`); `requireRouteScope(req, id)` und
  `routeScopeGuard(id)` aus `@idaria/plugin-api` lehnen ab, wenn der Aufrufer
  den Scope nicht hält oder kein Aufrufer genannt ist. Nimm bevorzugt
  `requireRouteScope(req, id)` am Anfang des Handlers, dann läuft seine Arbeit
  erst danach; `routeScopeGuard(id)` ist dieselbe Prüfung als Layer und
  verlässt sich auf die Prüfung des Hosts vor deinem Router.
  `ctx.accessScopes.routeCallerHolds(req, id)` fragt den Kernel erneut, für
  eine Antwort, die offen bleibt.
- **Tools:** Ein mit `accessScope` registriertes Tool führt der Kernel nur
  aus, wenn alle, die die Antwort erreicht, den Scope halten. In einem Lauf,
  den keine Nachricht einer Person gestartet hat, muss der Urheber ihn halten:
  wer die Routine oder den Trigger angelegt hat, wer die laufende
  Workflow-Version veröffentlicht hat, der Besitzer eines API-Keys. Hat eine
  Kanalnachricht einer Person den Lauf ausgelöst, zählen stattdessen die Leser
  dieses Chats. Das Ergebnis behält den Scope als Label: spätere Antworten
  darauf werden gegen ihre eigenen Leser geprüft, und im selben Turn geht ein
  Aufruf aus dem Kernel heraus nur noch in ein Tool mit demselben Scope oder
  in ein System, dessen Leserschaft der Administrator deklariert hat und das den
  Scope hält (andere Daten vorher holen). Ein Tool für mehrere Scopes fragt je Aufruf
  `ctx.accessScopes.turnAudienceHolds(id)`. Ein Scope-Tool versendet nichts
  auf eigenem Weg; Versand läuft über die Sende-Dienste des Kernels.
- **Wer einen Scope hält**, entscheidet der Administrator auf der Plugin-Seite
  (**Zugriff**): Personen per E-Mail-Adresse oder Verzeichniseintrag und
  **Gruppen** (die Conductor-Gruppen, gepflegt unter Workflows › Gruppen;
  „Gruppe“ ist der Produktbegriff, im Code heißt es `role:<key>`).
  Administratoren halten jeden Scope. Ein Scope ohne Bindung lässt nur
  Administratoren durch; nach einem Update, das einen Scope hinzufügt, also
  gleich binden.
- Ein Scope schützt vor Aufrufern, nicht vor Plugin-Code: nenne im Plugin nie
  Personen und gib die Daten nie auf einem Weg ohne den Scope heraus.

## Geplante Jobs

Deklariere Jobs im Manifest (der Host registriert sie vorab) oder registriere
sie im Code:

```ts
const dispose = ctx.jobs.register(
  { name: 'refresh-cache', schedule: { cron: '*/15 * * * *' }, overlap: 'skip' },
  async (signal) => { /* `signal` an fetch weitergeben; bricht bei Deaktivierung/Timeout ab */ },
);
```

`schedule` ist `{ cron }` oder `{ intervalMs }`; `timeoutMs` ist per Default
30 s; `overlap` ist `'skip'` (Default) oder `'queue'`. Ein Fehler wird geloggt
und stoppt keine späteren Ausführungen.

## Keine Prompt-Partials

Ein Capability-Plugin liefert weder `skills` mit `kind: prompt_partial` noch
eine `AGENT.md`; der Kernel lehnt beides ab. Tool-Wissen gehört in die
Tool-Beschreibungen und `playbook.when_to_use`, die Aufgabe in
[`agent_templates`](#agent-vorlagen).

## Bauen & installieren

```bash
npm run build -w examples/tool-plugin
# → examples/tool-plugin/out/acme-tool-hello-0.1.0.zip
```

Lade sie über **Admin-UI → Store → Upload** hoch, füll das Setup-Formular aus
leg im Agent Builder einen Agenten aus der Vorlage `greeter-de` an (oder gewähre
das Plugin einem bestehenden) und sprich ihn an (z.B. *„Sag Hallo zu Ada."*). Die Browser-Seite liegt
unter `/p/tool-hello/greetings`; der Teams-Tab braucht die Freigabe von
`/p/tool-hello/teams` und ein aktives `@idaria/channel-teams`.

## Viele Tools

Bei einem Plugin mit vielen Tools und geteiltem Zustand hältst du die Handler
in einem eigenen Modul (ein Toolkit aus `{ name, description, input, run }`)
und registrierst sie in einer Schleife aus `activate`, so wie die `tool`- und
`integration`-Boilerplates des Plugin Builders (`registerTools.ts`). `activate`
gibt weiterhin nur `{ close }` zurück: Das Toolkit-Objekt geht nie an den
Kernel.

→ Weiter: [03 · Channel bauen](./03-channel-bauen.md) ·
[04 · Manifest & Packaging](./04-manifest-und-packaging.md)
