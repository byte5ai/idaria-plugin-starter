<div align="center">

# idaria plugin starter

### Bau dir eigene [idaria](https://idaria.ai)-Plugins und -Channels, und pack sie mit einem Befehl in eine hochladbare ZIP.

Eine fertige Vorlage zum Forken, mit zwei lauffähigen Beispielen und einem Build-Script, das deinen Code in genau die ZIP packt, die idaria Admin annimmt. Forken, deine Logik einsetzen, ausliefern.

[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](./LICENSE)
[![Built for idaria](https://img.shields.io/badge/built%20for-idaria-2496ED.svg)](https://github.com/byte5ai/idaria)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

[**Haupt-Repo**](https://github.com/byte5ai/idaria) · [**Website**](https://idaria.ai) · [**Plugin-Hub**](https://hub.idaria.ai) · [**Schnellstart**](#schnellstart) · [**Release**](#release) · [**Doku**](#dokumentation)

🇬🇧 This guide is also available [in English](./README.md).

</div>

---

idaria ist ein agentisches OS: Jede Fähigkeit, jeder Channel und jedes Modell ist ein **Plugin**, das der Host zur Laufzeit lädt, konfiguriert und sandboxed. Ein Plugin ist nur die Lieferform; Agents entstehen im Agent Builder und bekommen die Tools der Plugins, die ein Administrator ihnen gewährt. Dieses Repo ist eine fertige Vorlage zum Forken, mit zwei lauffähigen Beispielen und einem Build-Script, das deinen Code in genau die ZIP packt, die idaria Admin annimmt.

---

## Was du bauen kannst

Das `identity.kind` im Manifest eines Plugins ist einer von:

| Kind | Was es ist | Beispiel |
| --- | --- | --- |
| `integration` | Zugang zu einem System mit eigenen Secrets, angeboten als Tools und Services. | gleiche Form wie das Tool-Beispiel |
| `tool` | Tools mit lokaler Logik, optional mit eigenen Seiten (Browser und Teams-Tab), dazu `agent_templates`. | [`examples/tool-plugin`](./examples/tool-plugin) |
| `skill` | Ein wiederverwendbares Vorgehen, dem ein Agent folgen kann. | |
| `channel` | Eine Oberfläche (Discord, Slack, ein Webhook), die Nutzer-Nachrichten rein- und Antworten rausroutet. | [`examples/channel`](./examples/channel) |
| `model` | Ein Modell-, Embedding- oder Transkriptions-Provider; nur das Modell-Gateway des Kernels ruft ihn auf. | |
| `blueprint` | Ein Blueprint: eine Art von Agent, im Agent Builder wählbar. | |
| `system-function` | Eine Systemfunktion: Infrastruktur von idaria selbst. | |
| `agent-template` | Nur Agentenvorlagen, keine Tools. | |

`agent` und `extension` sind keine Kinds mehr: Der Kernel lehnt ein Paket ab, das eines davon deklariert (was früher eine `extension` war, deklariert `system-function`, oder `model` für einen Modell-Provider).

Alle Plugins teilen einen Vertrag: Du exportierst ein `async activate(...)`, das ein Handle mit `close()` zurückgibt. Der Unterschied liegt darin, was du in der `manifest.yaml` deklarierst und welche `ctx`-Accessoren du nutzt.

### Die Regeln der Plugin-Grenze

Der Kernel lehnt ein Plugin beim Upload ab, das sie verletzt:

- **Keine Persönlichkeit.** Kein `persona`/`speaker`/`personality`/`system_prompt` im Manifest, keine `skills` mit `kind: prompt_partial`, keine `AGENT.md` (außer beim Kind `agent-template`). Ein Plugin hat keine eigene Modell-Schleife. Die Aufgabe, die ein Plugin früher trug, liefert es als **`agent_templates`** (inaktive Vorlagen, je eine pro Sprache), aus denen ein Administrator einen Agenten macht.
- **Tools deklarieren `side_effects`.** Jedes mit `ctx.tools.register` registrierte Tool hat einen `capabilities`-Eintrag mit `side_effects: read | write | none`; ohne Eintrag gilt es als `unknown`. `activate` gibt `{ close }` zurück, kein Toolkit.
- **Modelle nur über `ctx.llm`.** Keine rohen Modell-Services (`anthropicClient@1`, `llm@1`, `llmProviderPool`), kein eigener Anthropic-/OpenAI-Client, kein direkter Aufruf eines Modell-Provider-Hosts.
- **Netz nur über `ctx.http`.** Der Kernel sandboxt den globalen `fetch` (`PLUGIN_EGRESS_MODE`); erlaubte Hosts stehen in `permissions.network.outbound`.
- **`compat.core`** beginnt bei einem neuen Plugin mit `">=2.0.0 <3.0"`: Die Untergrenze ist gleich der exakten `@idaria/plugin-api`-devDependency, und der Build prüft das (siehe [unten](#die-sdk-pakete-von-npm)). Ein Host mit plugin-api 2.x lehnt ein Paket ab, dessen Bereich 2.x nicht zulässt.

---

## Schnellstart

```bash
# Node 22 ist über .nvmrc gepinnt
nvm use            # oder: Node >= 20 installieren

npm ci             # das ganze Setup: Toolchain + idaria-SDK-Pakete von npm

# Beispiel wählen, Upload-ZIP bauen:
npm run build:tool       # -> examples/tool-plugin/out/acme-tool-hello-0.1.0.zip
npm run build:channel    # -> examples/channel/out/acme-channel-webhook-0.1.0.zip

# oder alles testen / typechecken / bauen:
npm test
npm run typecheck
npm run build
```

Um das Plugin während der Entwicklung auszuprobieren, lädst du die ZIP in deine eigene idaria-Instanz: Öffne **idaria Admin -> Plugins -> Store**, wechsle in den lokalen Tab und zieh die ZIP in die Upload-Fläche. Wie du es im [idaria Hub](https://hub.idaria.ai) für alle idaria-Hosts veröffentlichst, steht unter [Release](#release).

---

## Wie das zusammenspielt

```
dein Code (src/plugin.ts)
        |   esbuild-Bundle  (host-bereitgestellte Peers bleiben external)
        v
   dist/plugin.js  +  manifest.yaml  +  assets/
        |   zip
        v
   out/<id>-<version>.zip  --Upload-->  idaria-Host
                                          laedt dist/plugin.js
                                          ruft activate(ctx[, core]) auf
```

Der Host validiert das Manifest, prüft die Permissions und ruft dein `activate` auf. Jeder externe Effekt (Secrets, Netzwerk, Dateisystem, Memory) kommt über `ctx` zu dir, beschränkt auf das, was dein Manifest deklariert.

---

## Repo-Aufbau

```
idaria-plugin-starter/
├── README.md / README.de.md     <- du bist hier
├── docs/en/ · docs/de/          <- vollständige Guides (zweisprachig)
├── scripts/build-zip.mjs        <- der esbuild->zip-Build (von den Beispielen geteilt)
├── scripts/sync-manifest-version.mjs <- `npm version` schreibt die Version ins manifest.yaml
├── scripts/lib/sdk-floor.mjs    <- Prüfung SDK-Version = compat.core-Untergrenze
├── .github/workflows/publish.yml <- läuft bei einem Versions-Tag, ruft release.yml auf
├── .github/workflows/release.yml <- wiederverwendbar: Build, GitHub-Release, Meldung an den Hub
├── tsconfig.base.json           <- geteilte Compiler-Konfig
└── examples/
    ├── tool-plugin/             <- @acme/tool-hello (Kind tool + Agentenvorlagen)
    └── channel/                 <- @acme/channel-webhook
```

### Die SDK-Pakete von npm

`@idaria/plugin-api` und `@idaria/channel-sdk` liegen in der öffentlichen npm-Registry. Jedes Beispiel führt die Pakete, die es importiert, als **exakte** `devDependencies` (`@idaria/plugin-api` `2.0.0` in beiden Beispielen, dazu `@idaria/channel-sdk` `0.5.0` im Channel), `npm ci` ist also das ganze Setup: kein idaria-Checkout, kein Token. Sie dienen nur zum Kompilieren und Testen. Der Build hält sie `external`, die ZIP enthält kein `node_modules`, und zur Laufzeit liefert der Host seine eigene Kopie. Ein Channel braucht außerdem `@types/express`, wie der Beispiel-Channel, weil `CoreApi` seine Route-Typen aus `express` nimmt.

Die exakte `@idaria/plugin-api`-devDependency ist **gleich der Untergrenze von `compat.core`** im Manifest (ADR 0405 im idaria-Repo), ein Plugin kompiliert also gegen den ältesten Host, den es zu unterstützen verspricht. `npm run build` prüft das und bricht bei einer Abweichung ab. Für eine neuere API hebst du beides in einer Änderung an ([01 · Erste Schritte](./docs/de/01-erste-schritte.md#gegen-welche-idaria-version-du-baust)).

---

## Release

Ein Repository, das aus dieser Vorlage entstanden ist, veröffentlicht sein Plugin mit einem Befehl:

```bash
npm version minor && git push --follow-tags
```

### Einmalige Einrichtung

1. Behalte genau ein Plugin im Repository. Lösch das Beispiel, auf dem du nicht aufbaust (`examples/channel` oder `examples/tool-plugin`), und führ `npm install` aus, damit das Lockfile dazu passt. Ein Repository veröffentlicht ein Plugin, und `npm version` bricht ab, wenn es mehr als eines findet.
2. Melde dich im [idaria Hub](https://hub.idaria.ai) an und wähl deine Organisation.
3. Öffne **Account -> Plugins** und verbinde das GitHub-Repository deines Plugins.
4. Der Hub-Betreiber gibt deine Organisation frei. Bis dahin speichert der Hub deine Versionen und führt sie noch nicht im öffentlichen Index. Nach der Freigabe sind sie gelistet, und du musst nicht noch einmal veröffentlichen.

Du brauchst kein Token und kein Repository-Secret. `.github/workflows/publish.yml` gehört zur Vorlage und funktioniert ohne Änderung.

### Was der Befehl tut

`npm version minor` erhöht die Version im `package.json` im Wurzelverzeichnis. Danach schreibt `scripts/sync-manifest-version.mjs` dieselbe Version ins `manifest.yaml` des Plugins (`identity.version`), ins `package.json` des Plugins und ins Lockfile. npm committet diese Dateien und setzt auf den Commit das Tag `v<version>`. `git push --follow-tags` überträgt Commit und Tag. Du kannst `patch`, `minor` oder `major` angeben. Im `package.json` im Wurzelverzeichnis steht noch die Version der Vorlage, nenn deine erste Version deshalb selbst, zum Beispiel `npm version 1.0.0`.

Das Tag startet `.github/workflows/publish.yml`. Dieser Workflow ruft den wiederverwendbaren Workflow [`release.yml`](./.github/workflows/release.yml) aus `byte5ai/idaria-plugin-starter` auf. Der macht Folgendes:

1. Er installiert mit `npm ci` und baut die ZIP mit `npm run build`.
2. Er bricht ab, wenn der Build nicht genau eine ZIP erzeugt hat oder wenn das Tag (`v1.2.3` oder `1.2.3`), `identity.version` im `manifest.yaml` und `version` im `package.json` nicht gleich sind.
3. Er legt das GitHub-Release zum Tag mit automatisch erzeugten Notizen an und hängt die ZIP an. Gibt es das Release schon, lädt er die ZIP nur hoch, wenn das Release noch keine hat. Eine veröffentlichte ZIP wird nie ersetzt.
4. Er holt ein GitHub-OIDC-Token für den Hub und meldet das Tag an `POST <hub-url>/api/releases`. Der Hub kennt das Repository aus dem Token, holt die ZIP aus dem GitHub-Release, prüft sie und speichert die Version.
5. Er schreibt Plugin-ID, Version, `sha256` und Hub-URL in die Zusammenfassung des Jobs und nennt, ob die Version gelistet ist. Eine Version, die gespeichert ist und auf die Freigabe deiner Organisation wartet, erscheint als Warnung. Der Job ist trotzdem erfolgreich.

Eine veröffentlichte Version ist unveränderlich. Um eine Änderung auszuliefern, veröffentlichst du eine neue Version.

### Eingaben des wiederverwendbaren Workflows

| Eingabe | Standard | Bedeutung |
| --- | --- | --- |
| `hub-url` | `https://registry.idaria.ai` | Der Hub, an den das Release gemeldet wird. |
| `working-directory` | `.` | Verzeichnis, in dem gebaut wird. Der Build muss darunter genau eine ZIP erzeugen. |
| `node-version` | `22` | Node.js-Version für den Build, dieselbe wie in `.nvmrc` und CI. |

Für deinen eigenen Hub trägst du dessen URL in `.github/workflows/publish.yml` ein:

```yaml
jobs:
  release:
    uses: byte5ai/idaria-plugin-starter/.github/workflows/release.yml@main
    with:
      hub-url: https://hub.example.com
```

Der Workflow fordert das OIDC-Token für genau diese URL an. Trag deshalb die URL ein, unter der dieser Hub erreichbar ist.

### Private Repositories

Der Hub holt die ZIP aus dem GitHub-Release. Bei einem privaten Repository klappt das nur, wenn das GitHub-Token des Hub-Betreibers das Repository lesen kann. Frag den Betreiber deines Hubs, bevor du dich darauf verlässt.

---

## Dokumentation

| Guide | Deutsch | English |
| --- | --- | --- |
| Erste Schritte | [01](./docs/de/01-erste-schritte.md) | [01](./docs/en/01-getting-started.md) |
| Fähigkeits-Plugin bauen | [02](./docs/de/02-faehigkeits-plugin-bauen.md) | [02](./docs/en/02-build-a-capability-plugin.md) |
| Channel bauen | [03](./docs/de/03-channel-bauen.md) | [03](./docs/en/03-build-a-channel.md) |
| Manifest & Packaging | [04](./docs/de/04-manifest-und-packaging.md) | [04](./docs/en/04-manifest-and-packaging.md) |

---

## Lizenz

[MIT](./LICENSE). Fork es, ship es, verkauf es. Ersetz die `@acme/*`-Platzhalter und den `authors`-Block durch deine eigenen, bevor du veröffentlichst.
