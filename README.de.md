<div align="center">

# idaria plugin starter

### Bau dir eigene [idaria](https://idaria.ai)-Plugins und -Channels, und pack sie mit einem Befehl in eine hochladbare ZIP.

Eine fertige Vorlage zum Forken, mit zwei lauffähigen Beispielen und einem Build-Script, das deinen Code in genau die ZIP packt, die das idaria-Admin-UI annimmt. Forken, deine Logik einsetzen, ausliefern.

[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](./LICENSE)
[![Built for idaria](https://img.shields.io/badge/built%20for-idaria-2496ED.svg)](https://github.com/byte5ai/idaria)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

[**Haupt-Repo**](https://github.com/byte5ai/idaria) · [**Website**](https://idaria.ai) · [**Plugin-Hub**](https://hub.idaria.ai) · [**Schnellstart**](#schnellstart) · [**Doku**](#dokumentation)

🇬🇧 This guide is also available [in English](./README.md).

</div>

---

idaria ist ein agentisches OS: Jede Fähigkeit, jeder Channel und jedes Modell ist ein **Plugin**, das der Host zur Laufzeit lädt, konfiguriert und sandboxed. Ein Plugin ist nur die Lieferform; Agents entstehen im Agent Builder und bekommen die Tools der Plugins, die ein Administrator ihnen gewährt. Dieses Repo ist eine fertige Vorlage zum Forken, mit zwei lauffähigen Beispielen und einem Build-Script, das deinen Code in genau die ZIP packt, die das idaria-Admin-UI annimmt.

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
| `archetype` | Ein Blueprint: eine Art von Agent, im Agent Builder wählbar. | |
| `system-module` | Eine Systemfunktion: Infrastruktur von idaria selbst. | |
| `agent-template` | Nur Agent-Vorlagen, keine Tools. | |

`agent` und `extension` sind keine Kinds mehr: Der Kernel lehnt ein Paket ab, das eines davon deklariert (was früher eine `extension` war, deklariert `system-module`, oder `model` für einen Modell-Provider).

Alle Plugins teilen einen Vertrag: Du exportierst ein `async activate(...)`, das ein Handle mit `close()` zurückgibt. Der Unterschied liegt darin, was du in der `manifest.yaml` deklarierst und welche `ctx`-Accessoren du nutzt.

### Die Regeln der Plugin-Grenze

Der Kernel lehnt ein Plugin beim Upload ab, das sie verletzt:

- **Keine Persönlichkeit.** Kein `persona`/`speaker`/`personality`/`system_prompt` im Manifest, keine `skills` mit `kind: prompt_partial`, keine `AGENT.md` (außer beim Kind `agent-template`). Ein Plugin hat keine eigene Modell-Schleife. Die Aufgabe, die ein Plugin früher trug, liefert es als **`agent_templates`** (inaktive Vorlagen, je eine pro Sprache), aus denen ein Administrator einen Agenten macht.
- **Tools deklarieren `side_effects`.** Jedes mit `ctx.tools.register` registrierte Tool hat einen `capabilities`-Eintrag mit `side_effects: read | write | none`; ohne Eintrag gilt es als `unknown`. `activate` gibt `{ close }` zurück, kein Toolkit.
- **Modelle nur über `ctx.llm`.** Keine rohen Modell-Services (`anthropicClient@1`, `llm@1`, `llmProviderPool`), kein eigener Anthropic-/OpenAI-Client, kein direkter Aufruf eines Modell-Provider-Hosts.
- **Netz nur über `ctx.http`.** Der Kernel sandboxt den globalen `fetch` (`PLUGIN_EGRESS_MODE`); erlaubte Hosts stehen in `permissions.network.outbound`.
- **`compat.core`** beginnt bei einem neuen Plugin mit `">=1.120.0 <2.0"`: Die Untergrenze ist gleich der exakten `@idaria/plugin-api`-devDependency, der Build prüft das (siehe [unten](#die-sdk-pakete-von-npm)), und 1.120.0 ist die erste Version auf npm. (Die neuen Kinds und `agent_templates` brauchen Hosts ab 1.78.0.)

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

Danach im idaria **Admin-UI -> Store -> Upload** die ZIP reinziehen.

> ℹ️ Zwei Wege, ein Plugin auszuliefern. Lade die ZIP im Admin-UI hoch, oder
> veröffentliche sie im **idaria Hub** unter [hub.idaria.ai](https://hub.idaria.ai)
> und installiere sie von dort auf jedem Host. Die ZIP, die du hier baust, ist
> genau das, was beide annehmen.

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
├── scripts/lib/sdk-floor.mjs    <- Prüfung SDK-Version = compat.core-Untergrenze
├── tsconfig.base.json           <- geteilte Compiler-Konfig
└── examples/
    ├── tool-plugin/             <- @acme/tool-hello (Kind tool + Agent-Vorlagen)
    └── channel/                 <- @acme/channel-webhook
```

### Die SDK-Pakete von npm

`@idaria/plugin-api` und `@idaria/channel-sdk` liegen in der öffentlichen npm-Registry. Jedes Beispiel führt die Pakete, die es importiert, als **exakte** `devDependencies` (`@idaria/plugin-api` `1.135.0` im Tool-Beispiel, das Zugriffsbereiche nutzt, und `1.120.0` plus `@idaria/channel-sdk` `0.3.28` im Channel), `npm ci` ist also das ganze Setup: kein idaria-Checkout, kein Token. Sie dienen nur zum Kompilieren und Testen. Der Build hält sie `external`, die ZIP enthält kein `node_modules`, und zur Laufzeit liefert der Host seine eigene Kopie. Ein Channel braucht außerdem `@types/express`, wie der Beispiel-Channel, weil `CoreApi` seine Route-Typen aus `express` nimmt.

Die exakte `@idaria/plugin-api`-devDependency ist **gleich der Untergrenze von `compat.core`** im Manifest (ADR 0405 im idaria-Repo), ein Plugin kompiliert also gegen den ältesten Host, den es zu unterstützen verspricht. `npm run build` prüft das und bricht bei einer Abweichung ab. Für eine neuere API hebst du beides in einer Änderung an ([01 · Erste Schritte](./docs/de/01-erste-schritte.md#gegen-welche-idaria-version-du-baust)).

---

## Dokumentation

| Guide | Deutsch | English |
| --- | --- | --- |
| Erste Schritte | [01](./docs/de/01-erste-schritte.md) | [01](./docs/en/01-getting-started.md) |
| Capability-Plugin bauen | [02](./docs/de/02-capability-plugin-bauen.md) | [02](./docs/en/02-build-a-capability-plugin.md) |
| Channel bauen | [03](./docs/de/03-channel-bauen.md) | [03](./docs/en/03-build-a-channel.md) |
| Manifest & Packaging | [04](./docs/de/04-manifest-und-packaging.md) | [04](./docs/en/04-manifest-and-packaging.md) |

---

## Lizenz

[MIT](./LICENSE). Fork es, ship es, verkauf es. Ersetz die `@acme/*`-Platzhalter und den `authors`-Block durch deine eigenen, bevor du veröffentlichst.
