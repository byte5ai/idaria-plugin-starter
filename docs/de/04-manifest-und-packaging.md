# 04 · Manifest & Packaging

Die `manifest.yaml` ist der Vertrag deines Plugins mit dem Host. Diese Seite ist
die Feld-Referenz plus wie die ZIP gebaut und hochgeladen wird.

## Manifest-Referenz

```yaml
schema_version: "1"            # erforderlich

identity:
  id: "@you/your-plugin"       # erforderlich; Reverse-DNS, == package.json "name"
  kind: "tool"                 # integration | tool | skill | channel | model |
                               # archetype | system-module | agent-template
                               # ("agent" und "extension" sind ausgemustert)
  domain: "your-domain"        # kurzer Routing-/Gruppierungs-Key
  name: "Your Plugin"          # Anzeigename
  version: "0.1.0"             # erforderlich; semver, == package.json "version"
  description:                 # Sprachkarte; ein nackter String gilt als ENGLISCH
    en: "≤140 chars."
    de: "≤140 Zeichen."
  authors:
    - { name: "Your Name", email: "you@example.com", url: "https://example.com" }
  license: "MIT"               # SPDX-Id
  homepage: "https://…"        # optional
  icon: "./assets/icon.svg"    # relativer Pfad, gebundelt
  categories: ["examples"]     # optionale Store-Facetten

compat:
  core: ">=1.120.0 <2.0"       # Bereich der @idaria/plugin-api-Version DES HOSTS;
                               # geprüft bei Upload und Installation (Default ">=1.0 <2.0").
                               # Untergrenze = exakte @idaria/plugin-api-devDependency
                               # (npm run build prüft das); npm beginnt bei 1.120.0
  node: ">=20"                 # optional

depends_on: []                 # Plugin-Ids, die vorher installiert sein müssen;
                               # ihre Secrets/Config sind über deine lesbar
                               # (z. B. "@idaria/memory", wenn du ctx.memory nutzt)

provides: []                   # Capabilities, die du anbietest: "name@<major>"
requires: []                   # Capabilities, die bereitgestellt sein MÜSSEN
                               # ("name@^<major>"); ohne Provider keine Installation
optional_requires: []          # Capabilities, die du nutzt, wenn vorhanden (getOptional)

multi_instance: true           # false → nur eine Installation erlaubt; wenn false…
multi_instance_justification: "" #   …ist hier ein nicht-leerer Grund PFLICHT
privacy_class: "default"       # "default" | "strict" (strengere PII-Behandlung)
is_reference_only: true        # OB-29-0: aus dem Store ausblenden; nur
                               # Builder-Pattern-Quelle. Für echte Plugins weglassen/false.

lifecycle:
  entry: "dist/plugin.js"      # erforderlich; das Modul, das activate(...) exportiert

setup:
  guide:                       # optionale lokalisierte Anleitung (Markdown)
    en: |                      # wie man das Drittsystem aufsetzt
      ## Create the bot / get the API key, step by step …
    de: |                      # mindestens `en` mitliefern; `de` etc. nach Möglichkeit
      ## Bot anlegen / API-Key besorgen, Schritt für Schritt …
  fields:                      # Operator-Eingabeformular bei der Installation
    - key: "api_key"
      type: "secret"           # string | url | secret | oauth | enum | boolean | integer | host_list
      label: { en: "API key", de: "API-Key" }      # Sprachkarten, wie description
      help:  { en: "Where to find it.", de: "Wo du ihn findest." }
      required: true
      # typ-spezifische Extras: default, placeholder, pattern + pattern_hint,
      # enum: [{ value, label }], provider/scopes (oauth),
      # multiline: true (string/secret → Textarea, z. B. ein PEM-Key)
      # options_provider: "list_things"  # Capability-Id liefert dynamisches Enum
      # multi: true                       # mehrere ausgewählte Werte erlauben

permissions:                   # Least-Privilege; weggelassen = verweigert
  memory:
    reads: []                            # Namespace-Globs; nur technischer Zustand, ein
    writes: []                           # Plugin hat keine Konversationserinnerung
    trees: []                            # eigene Top-Level-Bäume unter /memories für
                                         # memoryStore@1, z. B. ["pairings"]; das erste
                                         # Plugin, das einen Baum benutzt, besitzt ihn.
                                         # core und _* nur lesbar, private Bäume
                                         # unerreichbar (idaria ADR-0256)
  graph:
    reads:  []                           # Node-Labels, z. B. "Turn", "Person"
    writes: []
    entity_systems: []                   # plugin-eigene KG-Namespaces, akzeptiert von
                                         # ctx.knowledgeGraph.ingestEntities; Kernel-
                                         # Namespaces ("turn", ...) werden gestrichen
  network:
    outbound: []                         # Hosts, "*.x.com" = eine Subdomain-Ebene;
                                         # nicht leer → ctx.http existiert. Netz NUR über
                                         # ctx.http (globaler fetch ist gesandboxt)
    outbound_tcp: []                     # [{ host, port }], Literal oder "$config.<feld>"
                                         # → ctx.net (SMTP, IMAP, …)
    web_scanner: false                   # true → ctx Web-Scanner-Oberfläche
    audit_mode: "single-host"            # single-host | allowlist | public-web
  public_paths: []                       # Prefixe, die OHNE idaria-Session ausgeliefert
                                         # werden (auth 'public' | 'custom' | 'teams-sso');
                                         # der Operator gibt jeden einzeln frei
  access_scopes: []                      # { id, label, reason }: was geschützt werden muss;
                                         # der Betreiber bindet es an Personen und Gruppen
  sql:                                   # plugin-eigene Postgres-Tabellen → ctx.sql,
    ledger: "plg_you_your_plugin_migrations" # nach Freigabe durch den Operator
    migrations: "migrations"
  filesystem: { scratch: false }         # true → ctx.scratch-Verzeichnis
  secrets: { runtime_write: false }      # true → ctx.secrets darf zur Laufzeit schreiben
  llm:                                   # models_allowed nicht leer → ctx.llm (der EINZIGE
                                         # Modellzugang; läuft im Turn des aufrufenden Agenten)
    models_allowed: []                   # Modell-Globs, z. B. "claude-haiku-4-5*"
    calls_per_invocation: 2              # Default 5
    max_tokens_per_call: 1024            # Default 4096
  flows: false                           # true → Conductor-Flow-Toolkit
  events: { emit: false }                # true → ctx.events.emit deklarierter Events
  mcp: false                             # true, oder { servers_hint: [...] } → ctx.mcp

# ── Capability-Plugins (Kinds tool / integration) ──────────────────────────
capabilities:                  # ein Eintrag pro registriertem Tool
  - id: "do_thing"             # == der ctx.tools.register-Name, eindeutig je Instanz
    description: "…"
    input_schema:  { type: "object", required: ["x"], properties: { x: { type: "string" } } }
    output_schema: { type: "object", properties: { y: { type: "string" } } }
    side_effects: "read"       # "read" | "write" | "none"; ohne Angabe: unknown
    idempotent: true
    timeout_ms: 5000
    rate_limit: { per_minute: 30 }

playbook:                      # Hinweise in natürlicher Sprache: wann die Tools nutzen
  when_to_use: "…"
  example_prompts: ["…"]
  not_for: ["…"]

agent_templates:               # inaktive Vorlagen für den Agent Builder (die Rolle,
  - id: "greeter"              #   die ein Plugin nicht selbst tragen darf); eine je Sprache
    name: "Begrüßer"
    short_description: "…"     # <= 80
    long_description: "…"      # <= 4000
    instructions: "…"          # <= 20000
    language: "de"             # BCP 47
    capabilities: ["@you/your-plugin"]   # nur Vorschläge
    # optional: archetype, verbosity (tldr|brief|standard|detailed|max),
    #           persona: { axes: { warmth: 60 } }  — streng: unbekannte Felder lehnen ab

jobs:                          # geplante Background-Jobs; braucht den Host-
  - name: "weekly-digest"      #   Scheduler. Gated auch ctx.jobs.register.
    schedule: { cron: "0 8 * * MON" }   # oder "0 8 * * MON", oder { interval_ms: 60000 }
    timeout_ms: 30000          # Default 30000
    overlap: skip              # skip (Default) | queue

# ── nur Integrationen ──────────────────────────────────────────────────────
oauth_providers:               # kernel-vermittelte OAuth-Deskriptoren (inerte
  - id: "acme"                 #   Daten; die Host-Engine führt den Flow aus, nicht dein Code)
    authorize_url: "https://acme.example/oauth/authorize"
    token_url: "https://acme.example/oauth/token"
    client_id_field: "acme_client_id"       # setup.fields-Key mit der Id
    client_secret_field: "acme_client_secret"
    token_auth_style: "body_form"           # body_form | body_json | basic
    pkce: true                              # Default true
service_types:                 # eine ctx.services.provide-Oberfläche auf einen TS-Typ mappen
  - service: "acme.client"
    type: { from: "@acme/integration-acme", name: "AcmeClient" }

# ── nur Channels (Schema-Abschnitt 14) ─────────────────────────────────────
admin_ui_path: "/api/your-channel/admin/index.html"   # optionale iframe-Oberfläche
channel:
  transport:
    kind: "webhook"            # webhook | websocket | long-poll
    routes:                    # erforderlich für kind: webhook
      - { path: "/api/your-channel/webhook", method: "POST" }
    verify_signature: true     # du verifizierst Inbound-Requests im Code
  capabilities: ["text", "typing_indicator"]   # Feature-Flags
  adapters: ["text", "markdown"]               # Outbound-Render-Formen
```

> Capability-Plugins deklarieren `capabilities` + `playbook` (+ `agent_templates`);
> Channels deklarieren stattdessen den `channel`-Block. Nicht mischen.

### Kinds

| Kind | In einem Satz |
| --- | --- |
| `integration` | Zugang zu einem System mit eigenen Zugangsdaten, angeboten als Tools und Services. |
| `tool` | Tools mit lokaler Logik und ohne eigene Zugangsdaten. |
| `skill` | Ein wiederverwendbares Vorgehen, dem ein Agent folgen kann. |
| `channel` | Eine Oberfläche, die Nutzer-Nachrichten rein- und Antworten rausroutet. |
| `model` | Ein Modell-, Embedding- oder Transkriptions-Anbieter; nur das Modell-Gateway des Kernels ruft ihn auf. |
| `archetype` | Eine Art von Agent, im Agent Builder wählbar. |
| `system-module` | Infrastruktur von idaria selbst. |
| `agent-template` | Nur Agent-Vorlagen, keine Tools. |

`agent` und `extension` sind ausgemustert. Eine frühere `extension` ist ein
`system-module` (oder ein `model`-Plugin, wenn sie ein LLM-Anbieter ist); ein
früheres `agent`-Plugin ist ein `tool`- oder `integration`-Plugin plus
Agent-Vorlage.

### Die Grenze (der Kernel lehnt sie beim Upload ab)

- Kein `persona`, `speaker`, `personality` oder `system_prompt` im Manifest.
- Kein `skills`-Eintrag mit `kind: prompt_partial`.
- Keine `AGENT.md` (außer beim Kind `agent-template`).
- Keine eigene Modell-Schleife und keine Persona: Ein Plugin liefert Tools,
  der Agent spricht.
- Modelle nur über `ctx.llm`. Kein `anthropicClient@1`, `llm@1` oder
  `llmProviderPool` unter `requires`, kein eigener Anthropic-/OpenAI-Client,
  kein direkter `fetch` auf Hosts von Modell-Anbietern. `embeddingClient@1`
  und `transcription@1` bleiben erlaubt.
- Netz nur über `ctx.http` (Allow-List `permissions.network.outbound`). Der
  Kernel sandboxt den globalen `fetch` (`PLUGIN_EGRESS_MODE`).

### Erweiterte Felder

Alles unten ist **optional** und defaultet auf den sicheren/Aus-Wert — deklarier
ein Feld nur, wenn du die Capability nutzt, die es gated.

- **`compat.core`** — ein Semver-Bereich über die `@idaria/plugin-api`-Version
  **des Hosts**, denn gegen die linkt dein Plugin zur Laufzeit. Der Host lehnt
  eine ZIP, deren Bereich ihn ausschließt, beim Upload
  (`package.incompatible_core`) und bei der Installation
  (`install.incompatible_core`) ab; ein ungültiger Bereich wird ebenfalls
  abgelehnt. Die Untergrenze muss der exakten `@idaria/plugin-api`-Version in
  den `devDependencies` der `package.json` entsprechen, also dem SDK, gegen das
  du kompilierst; sonst bricht `npm run build` ab (ADR 0405). Für eine später
  hinzugekommene API (jede Ergänzung steht im `CHANGELOG.md` des Pakets) hebst
  du beides zusammen an, siehe
  [01](./01-erste-schritte.md#gegen-welche-idaria-version-du-baust). Behalte
  `<2.0`. Ohne `compat` nimmt der Host `">=1.0 <2.0"` an, die Build-Prüfung
  braucht die Untergrenze aber ausgeschrieben.
- **`depends_on`** — konkrete Plugin-Ids. Die Installation wird abgelehnt,
  solange sie nicht installiert sind, und dein `ctx.secrets` / `ctx.config`
  lösen über ihre Werte auf (deine eigenen zuerst). Deklariere ein Setup-Feld
  also nur, wenn kein Parent es hat.
- **`provides` / `requires` / `optional_requires`** — Capabilities in der Form
  `name@<major>` (`name@^<major>` ist auf der konsumierenden Seite erlaubt).
  Der Name ist zugleich der `ctx.services`-Key. Ein `requires` ohne Provider
  stoppt die Installation (`install.missing_capability`); `optional_requires`
  nicht, und es legt keine Aktivierungsreihenfolge fest. Löse diese deshalb
  erst bei Bedarf mit `ctx.services.getOptional(name)` auf.
  `ctx.services.get`/`getOptional` werfen `ServiceNotDeclaredError` für einen
  Namen, der nirgends deklariert ist.
- **`permissions.public_paths`** — URL-Prefixe, die das Plugin ohne
  idaria-Session ausliefern will, für `ctx.routes.register(prefix, router,
  { auth: 'public' | 'custom' | 'teams-sso' })` und für `body: 'raw'`. Das
  registrierte Prefix muss **unterhalb** eines Eintrags liegen, sonst wirft
  `register()`. Jeder Eintrag ist ein schlichter Pfad mit mindestens zwei
  Segmenten (keine Wildcards, kein Percent-Encoding, höchstens 16 Einträge),
  unter `/api/plugins/` oder unter einem Prefix, an dem das Plugin einen Router
  registriert, nie unter einer Core-Route. Der Operator gibt jeden Eintrag im
  Install-Dialog oder auf der Store-Seite frei; ohne Freigabe wird er nicht
  ausgeliefert. Siehe [Seiten und Teams-Tabs](./02-capability-plugin-bauen.md#seiten-und-teams-tabs).
- **`permissions.access_scopes`** — Daten, die nur manche sehen dürfen (ADR
  0424, plugin-api 1.135.0): eine Liste aus `{ id, label, reason }`, höchstens
  16. Das Plugin registriert Routen mit `{ scope }` und Tools mit
  `{ accessScope }`; der Betreiber bindet jeden Scope auf der Plugin-Seite an
  Personen und Gruppen; Administratoren halten jeden Scope. Siehe
  [Zugriffsbereiche](./02-capability-plugin-bauen.md#zugriffsbereiche-wer-die-daten-einer-seite-oder-eines-tools-sieht).
- **`permissions.sql`** — `{ ledger, migrations?, handoff? }`: plugin-eigene
  Tabellen. Der Ledger-Name muss mit `plg_` und deiner bereinigten Plugin-Id
  beginnen. Nach der Freigabe durch den Operator führt der Host das
  Migrationsverzeichnis vor `activate()` aus und stellt `ctx.sql` bereit.
  Löst das Plugin zusätzlich den geteilten `graphPool` auf, darf jedes
  Statement nur die eigenen Tabellen nennen: Ein Statement mit einer
  Kernel-Tabelle, einem `$$`-Body, `DO`, `CREATE FUNCTION` oder einer
  SQL-Text-Funktion wird mit `SqlTableRefusedError` abgelehnt (idaria ADR-0255).
- **`permissions.memory.trees`** — Top-Level-Bäume unter `/memories`, die das
  `memoryStore@1` des Plugins lesen und ändern darf. Das erste Plugin, das
  einen Baum benutzt, besitzt ihn; jedes andere bekommt `MemoryPathError`.
  Jedes Plugin liest `core` und die `_*`-Bäume und ändert keinen davon
  (idaria ADR-0256).
- **`permissions.sql.tables`** — die Tabellen, die dir gehören, und was ein
  User-Purge mit den Zeilen einer Person darin tut (idaria ADR-0426,
  `@idaria/plugin-api` >= 1.137.0; ein älterer Host ignoriert den Schlüssel).
  Liste **jede** Tabelle, auch die ohne Personendaten (`person: none`); eine
  Tabelle mit Daten und ohne Eintrag meldet der Kernel dem Operator als
  „enthält Daten, die dieser Purge nicht erreicht“. Pro Tabelle:
  `person.keys` (`column`, optional `json_path` für einen Wert in jsonb und
  eine `form`: `idaria_user_id`, `account_id`, `channel_identity`,
  `channel_user_id`, `aad_object_id`, `principal`, `routing_principal`,
  `email`) und eine `action`: `delete` löscht die Zeile; `anonymize` behält sie
  und wendet `set` je Spalte an (`null`, `{ value: "Text" }` oder `pseudonym`;
  jede Key-Spalte braucht einen `set`-Eintrag). Gruppendaten (eine Abstimmung,
  ein Abschluss) gehören auf `anonymize`, persönliche Datensätze auf `delete`.
  `free_text` nennt Prosa-Spalten; der Purge durchsucht sie nicht. Namen
  passen auf `^[a-z_][a-z0-9_]{0,62}$`. Kindtabellen vor Elterntabellen
  listen: der Kernel führt die Liste der Reihe nach aus. Ein Name liegt unter
  deinem `plg_`-Präfix, wird von deinen Migrationen angelegt oder liegt
  außerhalb jedes `plg_`-Präfixes; nie eine Kernel-Tabelle oder die eines
  anderen Plugins. Eine fehlerhafte Deklaration lässt die Aktivierung mit
  `plugin.person_data_invalid` scheitern. Der Kernel speichert die
  Deklaration, der Purge erreicht deine Daten also auch nach dem Deinstallieren.

  ```yaml
  permissions:
    sql:
      ledger: plg_acme_notes_migrations
      tables:
        - name: plg_acme_notes_comments       # wird mit der Person gelöscht
          person:
            keys: [{ column: author_principal, form: principal }]
            action: delete
        - name: plg_acme_notes_participants   # die Zeile bleibt, die Person geht
          person:
            keys:
              - { column: principal_id, form: principal }
              - { column: email, form: email }
            action: anonymize
            set: { principal_id: pseudonym, display_name: { value: "entfernt" }, email: null }
            free_text: [note]
        - name: plg_acme_notes_settings       # keine Personendaten
          person: none
  ```

  Vertragstest (`node --test`), damit ein Tippfehler in deiner CI auffällt und
  nicht in einem Purge:

  ```ts
  import { parseSqlTablesDeclaration } from '@idaria/plugin-api';
  import { parse } from 'yaml';
  import { readFileSync } from 'node:fs';
  import { test } from 'node:test';
  import assert from 'node:assert/strict';

  test('Personendaten-Deklaration ist gültig und vollständig', () => {
    const manifest = parse(readFileSync('manifest.yaml', 'utf8'));
    const { tables, issues } = parseSqlTablesDeclaration(manifest.permissions.sql.tables);
    assert.deepEqual(issues, []);
    // jede Tabelle deiner Migrationen steht in der Deklaration
    assert.deepEqual(tables.map((t) => t.name).sort(), [
      'plg_acme_notes_comments',
      'plg_acme_notes_participants',
      'plg_acme_notes_settings',
    ]);
  });
  ```

  `parseSqlTablesDeclaration` steckt in `@idaria/plugin-api` 1.137.0, das erst
  auf npm liegt, wenn der idaria-Core-Release mit ADR-0426 veröffentlicht ist;
  hebe dann die devDependency (und `compat.core`) an.
- **`permissions.memory.person_paths`** — Dateien oder Ordner je Person in
  deinen eigenen Memory-Bäumen, die ein User-Purge löscht, z. B.
  `["pairings/{channel_user_id}.json"]`. Eine Vorlage beginnt mit einem deiner
  `permissions.memory.trees`, hat genau einen `{form}`-Platzhalter (eine Form
  aus der Liste oben, nicht im ersten Segment) und kein `..`. Nur Löschen. Eine
  Datei mit mehreren Personen (`members.json`) ist nicht erreichbar: lege eine
  Datei je Person an oder nimm eine Tabelle. `parsePersonPathsDeclaration`
  liest sie.
- **`jobs`** — geplante Background-Arbeit (`{ name, schedule, timeout_ms,
  overlap }`; `schedule` ist ein Cron-String, `{ cron }` oder
  `{ interval_ms }`; `overlap: skip | queue`). Braucht den Host-Scheduler;
  derselbe Check gated das programmatische `ctx.jobs.register`.
- **`side_effects`** (je `capabilities`-Eintrag) — `read`, `write` oder
  `none`: `write` ändert ein System, `none` berührt keines. Ein Tool ohne
  Eintrag gilt als `unknown`; deklariere also jedes registrierte Tool.
- **`agent_templates`** — inaktive Agent-Vorlagen, streng gelesen (ein
  unbekanntes Feld lehnt das Manifest ab). Persona-Achsen: `formality`,
  `directness`, `warmth`, `humor`, `sarcasm`, `conciseness`, `proactivity`,
  `autonomy`, `risk_tolerance`, `creativity`, `drama`, `philosophy` (0-100),
  dazu optional `template` und `custom_notes` (<= 2000). Siehe
  [02](./02-capability-plugin-bauen.md#agent-vorlagen).
- **`permissions.llm`** — `{ models_allowed: [globs], calls_per_invocation (Def
  5), max_tokens_per_call (Def 4096) }`. Stellt `ctx.llm` bereit, den einzigen
  Weg eines Plugins zu einem Modell (der Host zahlt, kein API-Key im Plugin); ein Modell außerhalb der Liste wirft
  `LlmModelNotAllowedError`. `complete()` nimmt außerdem `outputFormat`
  (JSON-Schema, ab 1.22.0) und einen erzwungenen Tool-Aufruf (`tools` +
  `toolChoice`, ab 1.44.0).
- **`permissions.graph.entity_systems`** — die KG-Namespaces, in die das
  Plugin Entities und Fakten schreibt, über `ctx.knowledgeGraph` oder den
  Service `knowledgeGraph@1`; ein Schreibzugriff in ein anderes System wirft
  `KgEntityNamespaceError`. `odoo` und `confluence` deklariert das Plugin, das
  sie schreibt, wie jedes andere System. Die eigenen Namespaces des Kernels
  (`turn`, `session`, `fact`, jede Channel-Art, …) und Werte mit Doppelpunkt
  werden gestrichen (idaria ADR-0167). Siehe
  [Den Knowledge Graph nutzen](./02-capability-plugin-bauen.md#den-knowledge-graph-nutzen).
- **`permissions.secrets.runtime_write: true`** — erlaubt dem Plugin, Vault-
  Secrets zur Laufzeit zu schreiben (`ctx.secrets.set`), nicht nur
  Install-Zeit-Felder zu lesen.
- **`permissions.flows: true`** — schaltet das Conductor-Flow-Toolkit frei.
- **`permissions.events.emit: true`** — erlaubt dem Plugin, deklarierte
  Domain-Events über `ctx.events.emit` zu senden.
- **`permissions.mcp: true`** (oder `{ servers_hint: [...] }`) — schaltet
  `ctx.mcp` frei, host-gepoolten Zugriff auf MCP-Tool-Server. Nur Server, die
  der Operator *explizit für dieses Plugin* im Control Center freigegeben hat,
  lösen auf — kein ambienter Zugriff auf jeden registrierten Server. Calls
  laufen durch den geteilten Connection-Pool des Hosts, das
  Scan-Verdict-Dispatch-Gate und ein Per-Plugin-Call-Audit-Log.
  `servers_hint` ist eine optionale Liste erwarteter Server-Ids, rein
  informativ für die Grant-UI des Operators — sie gewährt selbst keinen
  Zugriff. Mit `if (ctx.mcp)` gaten: ein Hub-Plugin kann auf einem älteren
  Core landen, dem dieser Accessor komplett fehlt.
- **`permissions.network.web_scanner` / `audit_mode`** — die Web-Scanner-
  Oberfläche freischalten; `audit_mode` ist `single-host | allowlist | public-web`.
- **`oauth_providers`** *(Integrationen)* — inerte OAuth-Deskriptoren, die der
  Broker des Hosts ausführt. Jeder braucht `id`, `authorize_url`, `token_url`,
  `client_id_field`, `client_secret_field` und einen `token_auth_style` von
  `body_form | body_json | basic`; fehlerhafte Einträge werden verworfen.
- **`service_types`** *(Integrationen)* — eine `ctx.services.provide(...)`-
  Oberfläche auf den TypeScript-Typ mappen, den ein Konsument importiert:
  `{ service, type: { from, name } }`.
- **`multi_instance`** — defaultet `true`; setz `false` für Singletons, dann
  ist eine nicht-leere `multi_instance_justification` **erforderlich**.
- **Sichtbarer Text ist eine Sprachkarte** — `identity.description`,
  `setup.guide`, `setup.fields[].label` / `help` / `pattern_hint` und die
  Labels von Enum-Optionen schreibst du als `{ en: "…", de: "…" }`. Ein nackter
  String lädt weiter, gilt aber als Englisch und erscheint unverändert in jeder
  UI-Sprache. `identity.name` bleibt ein schlichter String.
- **Felder, die der aktuelle Core nicht auswertet** — `lifecycle.hooks`,
  `setup.self_test` und `skills[].shareable` werden akzeptiert, aber heute
  liest sie nichts. Um Credentials nach der Installation zu prüfen,
  exportiere `verifyConnection` (siehe
  [02](./02-capability-plugin-bauen.md#die-verbindung-prüfen-verifyconnection)),
  der Ersatz für `setup.self_test`.
- **`lifecycle.uninstall_policy` ist veraltet** (idaria ADR 0425). Der Host
  nimmt das Feld noch an und loggt einen Hinweis, wertet es aber nie aus;
  lass es weg. Was mit den Daten deines Plugins passiert: Eine Deinstallation
  löscht seine Secrets und Freigaben und behält seine Daten (die
  `permissions.sql`-Tabellen samt Ledger, ein Archetyp-Schema, seine
  Memory-Bäume). Der Operator löscht diese Daten in einem eigenen Schritt mit
  Vorschau, wenn das Plugin nicht mehr installiert ist. Tabellen über
  Migrationen anlegen oder in `permissions.sql.tables` deklarieren, sonst
  findet der Löschschritt sie nicht. Was der User-Purge mit den Zeilen einer
  Person tut, steht oben unter `permissions.sql.tables` (ADR 0426). Ein
  Neuinstall unter derselben ID fragt den Operator vorher, ob er behaltene
  Memory-Bäume, Zeilen und Dateien übernimmt oder erst löscht (ADR 0441, ab
  Core 0.313.0); über vorhandene Tabellen fragt die SQL-Freigabe (ADR 0425).
  Für Autor:innen heißt das: Memory-Inhalte einer älteren Version lesen
  können. Schreib Migrationen außerdem so, dass sie auch auf Tabellen einer
  früheren Version laufen.
- **`privacy_class`** — `default` oder `strict` (strengere PII-Behandlung);
  alles andere fällt auf `default` zurück.
- **`is_reference_only: true`** — blendet das Plugin aus dem Operator-Store
  aus und markiert es als Builder-Pattern-Quelle. Für echte Plugins weglassen
  (oder `false`).
- **Setup-Field-Extras** — `options_provider: "<capability_id>"` liefert das
  Enum eines Feldes dynamisch nach der Installation; `multi: true` erlaubt
  mehrere ausgewählte Werte.

### `setup.guide` — Anleitung für das Drittsystem

`setup.guide` ist eine **optionale** lokalisierte Markdown-Anleitung, die
automatisch auf der Hub-Seite deines Plugins und im idaria-Store neben dem
Install-Formular gerendert wird. Damit erklärst du, was der Operator **außerhalb**
von idaria tun muss — einen Discord-Bot anlegen, eine Azure-AD-App registrieren,
einen API-Key holen. Sie ist nach Locale gekeyt (`en`, `de`, …); liefere
mindestens `en` mit. Markdown unterstützt Überschriften, nummerierte Listen,
Links und Code. Sie ist reine Anzeige (wird nie ausgeführt) und wird unverändert
ins ZIP kopiert, reist also mit deinem Plugin mit. Weglassen, wenn dein Plugin
keinen externen Setup braucht.

## Was in die ZIP kommt

`scripts/build-zip.mjs` staged und zippt genau diese (falls vorhanden):

```
manifest.yaml   package.json   dist/   assets/   skills/   README.md   LICENSE   NOTICE
```

Regeln:

- **`dist/plugin.js` und `manifest.yaml` sind Pflicht**, und `lifecycle.entry`
  muss auf Ersteres zeigen.
- **Kein `node_modules/`** — esbuild bundlet deine Nicht-Host-Deps in
  `dist/plugin.js`; die idaria-SDK-Pakete bleiben external, sie liefert der Host.
- **`package.json` kommt ohne `devDependencies` und `scripts` in die ZIP.** Der
  Host installiert und startet sie nie. Die exakten SDK-Versionen sind Eingaben
  des Builds, welche Hosts du unterstützt, sagt `compat.core` (idaria ADR 0405
  §7).
- **Jeder Build beginnt sauber.** Das Skript löscht `dist/`, bevor es bundlet;
  `dist/` in der ZIP enthält also nur, was dieser Lauf erzeugt hat. Was ein
  Schritt vor dem Skript nach `dist/` legt, geht verloren; statische Dateien
  gehören nach `assets/` oder werden nach dem Bundeln kopiert. Kompilierst du
  stattdessen mit reinem `tsc`, gilt dieselbe Regel: vor `tsc` `dist/` und jede
  `*.tsbuildinfo` löschen, `composite` und `incremental` nicht in die
  `tsconfig.json`. Mit einer veralteten Build-Info überspringt `tsc` Dateien,
  die es für schon erzeugt hält; der ZIP fehlt dann ein Modul (das Plugin lädt
  nicht) oder sie enthält Dateien gelöschter Quellen.

- `skills/` ist nur für Daten eines `skill`-Plugins; ein Capability-Plugin
  hat keine Prompt-Partials.

Bevor er bundlet, prüft der Build die SDK-Untergrenze: Die exakte
`@idaria/plugin-api`-devDependency muss der Untergrenze von `compat.core`
entsprechen. Ein Versionsbereich (`^1.120.0`) als devDependency, ein
`compat.core` ohne führendes `>=x.y.z` oder zwei verschiedene Versionen
stoppen den Build mit einer Fehlermeldung, die beide nennt.

## Hochladen

Im idaria-Admin-UI unter *Store* den lokalen Tab öffnen und die ZIP in die
Upload-Fläche ziehen. Der Host validiert das Manifest, prüft `compat.core`
gegen seine plugin-api-Version, prüft auf fehlende Host-Peers und registriert
das Plugin; *Installieren* rendert dann das Setup-Formular und fragt nach den
Freigaben, die dein Manifest anfordert (öffentliche Pfade, SQL, …).

Mit diesem Upload in deine eigene idaria-Instanz probierst du ein Plugin
während der Entwicklung aus.

## Im Hub veröffentlichen

**Der idaria-Hub** unter [hub.idaria.ai](https://hub.idaria.ai) ist die
öffentliche Registry. Jeder idaria-Host listet ihn unter *Store → Hub* und
installiert daraus, nachdem er den `sha256` der ZIP geprüft hat. Du
veröffentlichst mit einem Versions-Tag: Verbinde dein Repository einmal im
Hub und führ dann diesen Befehl aus:

```bash
npm version minor && git push --follow-tags
```

Der Workflow `.github/workflows/publish.yml` baut die ZIP, hängt sie an das
GitHub-Release des Tags und meldet das Release an den Hub. Er braucht kein
Token. Die einmalige Einrichtung und jeder Schritt stehen im
[README](../../README.de.md#release).

## Versionierung

Veröffentlichte Versionen sind **unveränderlich**. Um eine Änderung
auszuliefern, veröffentlichst du eine neue Version.
`npm version <patch|minor|major>` schreibt die neue Version ins `package.json`
und in `identity.version` im `manifest.yaml`, beide bleiben also gleich. Der
Build bricht ab, wenn sie voneinander abweichen, und der ZIP-Name
(`out/<id>-<version>.zip`) ändert sich mit der Version.

## Pre-Flight-Checkliste

- [ ] `identity.id` == `package.json` `name`; `version`s stimmen überein (der Build prüft beides).
- [ ] Untergrenze von `compat.core` = exakte `@idaria/plugin-api`-devDependency (der Build prüft das); für eine neuere API beides anheben.
- [ ] `identity.kind` ist nicht `agent` oder `extension`; keine Persona, kein `prompt_partial`-Skill, keine `AGENT.md`.
- [ ] `lifecycle.entry: "dist/plugin.js"`.
- [ ] Jedes registrierte Tool hat einen passenden `capabilities`-Eintrag mit `side_effects`.
- [ ] Modelle nur über `ctx.llm`, Netz nur über `ctx.http`.
- [ ] Jeder `ctx.secrets`/`ctx.config`-Key hat einen `setup.fields`-Eintrag.
- [ ] Drittsystem-Setup (falls vorhanden) in einer lokalisierten `setup.guide` dokumentiert.
- [ ] `permissions` listen genau die Hosts/Namespaces, die du nutzt — nicht mehr.
- [ ] Jede eigene Tabelle steht in `permissions.sql.tables` (`person: none`, wenn sie keine Personendaten hält); der Vertragstest ist grün.
- [ ] Jede Route hat das richtige `auth`; Seiten mit Daten sind `'session'` oder
      `'teams-sso'`, nie `'public'`; jedes Prefix ohne Session liegt unterhalb
      eines `public_paths`-Eintrags.
- [ ] Daten, die nur manche sehen dürfen, haben einen Zugriffsbereich in
      `permissions.access_scopes`, werden nur mit vorhandenem `ctx.accessScopes`
      mit `scope`/`accessScope` registriert, und `compat.core` ist `>=1.135.0`.
- [ ] Jeder Name für `ctx.services.get`/`getOptional` steht unter
      `requires`/`optional_requires`.
- [ ] `npm run typecheck` sauber, `npm run build` erzeugt die ZIP.
- [ ] Platzhalter (`@acme/*`, `Your Name`) ersetzt.
