# 01 · Erste Schritte

Diese Seite bringt dich vom frischen Clone zur hochladbaren ZIP.

## Voraussetzungen

- **Node ≥ 20** (das Repo pinnt **22** über `.nvmrc`; führ `nvm use` aus).
- Das **`zip`**-CLI (auf macOS/Linux vorinstalliert; unter Windows `7z` oder
  PowerShell `Compress-Archive` nutzen und `scripts/build-zip.mjs` anpassen).
- Zugang zu einem **idaria-Host** mit idaria Admin, um das Gebaute zu installieren.

## Installation

```bash
git clone https://github.com/byte5ai/idaria-plugin-starter.git
cd idaria-plugin-starter
nvm use
npm ci
```

`npm ci` ist das ganze Setup. Es richtet einen npm-**Workspace** ein: Die
geteilte Toolchain (`typescript`, `esbuild`, `@types/node`) liegt im Root, und
jedes Beispiel unter `examples/*` bekommt die idaria-SDK-Pakete, gegen die es
kompiliert (`@idaria/plugin-api`, beim Channel zusätzlich
`@idaria/channel-sdk`), aus der öffentlichen npm-Registry. Kein idaria-Checkout,
kein Token.

## Das mentale Modell

Ein Plugin ist ein Ordner, der zu einer ZIP baut, die enthält:

- `dist/plugin.js` — dein gebundelter Code, der `activate(...)` exportiert.
- `manifest.yaml` — wer du bist, was du brauchst, was du bereitstellst.
- optional `assets/` (und `skills/` beim Kind `skill`).

Beim Hochladen und Installieren der ZIP macht der idaria-Host Folgendes:

1. liest `manifest.yaml` und validiert es,
2. prüft `compat.core` gegen seine eigene `@idaria/plugin-api`-Version und
   lehnt das Paket ab, wenn der Bereich sie nicht einschließt (siehe unten),
3. merkt sich die deklarierten Permissions und fragt den Administrator nach den
   Freigaben, die Zustimmung brauchen (öffentliche Pfade, SQL, …),
4. importiert `dist/plugin.js` dynamisch,
5. ruft `activate(ctx)` auf (oder `activate(ctx, core)` bei einem Channel),
   danach deinen optionalen Export `verifyConnection(ctx)`,
6. behält das zurückgegebene Handle und ruft `close()` beim Deaktivieren,
   Deinstallieren oder Herunterfahren.

Du greifst nie zu Globals wie `process.env` oder rohem `fetch` (der Kernel sandboxt ihn; Netz läuft über `ctx.http`, Modelle über `ctx.llm`). Alles hängt an
`ctx`, scoped auf dein Plugin:

| Du brauchst… | Nimm… | Bereitgestellt, wenn… |
| --- | --- | --- |
| Ein Secret (Token, Key) | `await ctx.secrets.require('x')` | als `type: secret`-Setup-Feld deklariert |
| Einen Config-Wert | `ctx.config.get<T>('x')` | als Setup-Feld deklariert |
| Ein Tool registrieren | `ctx.tools.register(spec, handler, options?)` | immer (Capability-Plugins) |
| HTTP-Routen mounten | `ctx.routes.register(prefix, router, { auth, body })` | immer; jedes `auth` außer `'session'` braucht einen freigegebenen `permissions.public_paths`-Eintrag |
| Eine Seite listen (Teams-Tab, Hub-Karte) | `ctx.uiRoutes.register({ routeId, path, title })` | immer |
| Ein Status-Badge zeigen | `ctx.status.report({ state, title })` | immer |
| Ausgehendes HTTP | `ctx.http.fetch(url)` | `permissions.network.outbound` ist nicht leer |
| Eine Capability eines anderen Plugins | `ctx.services.get(name)` / `getOptional(name)` | `name` steht unter `requires` / `optional_requires` |
| Eine Capability anbieten | `ctx.services.provide(name, impl)` | immer; unter `provides` eintragen, damit andere sie per `requires` anfordern können |

Optionale Accessoren (`ctx.http`, `ctx.llm`, …) sind
`undefined`, solange das Manifest die zugehörige Permission nicht deklariert.
Prüfe sie mit `if (ctx.http)`. Die vollständige Oberfläche steht in den
Deklarationen von
[`@idaria/plugin-api`](https://www.npmjs.com/package/@idaria/plugin-api)
(nach `npm ci` unter `node_modules/@idaria/plugin-api/dist/index.d.ts`).

## Welche Art Plugin du baust

Ein Plugin ist nur die Lieferform; `identity.kind` sagt, was es liefert:
`integration`, `tool`, `skill`, `channel`, `model`, `archetype`,
`system-module` oder `agent-template`. Die Kinds `agent` und `extension` gibt es
nicht mehr, der Kernel lehnt ein Paket ab, das eines davon deklariert: Ein Plugin hat weder Persönlichkeit noch eigene Modell-Schleife, es
liefert Tools, und der Agent spricht. Siehe
[02](./02-capability-plugin-bauen.md#was-ein-plugin-ist-und-was-nicht).

## Gegen welche idaria-Version du baust

`@idaria/plugin-api` ist der Vertrag zwischen deinem Plugin und dem Host. Er
ist nach SemVer versioniert und wächst innerhalb von 1.x nur. Es liegt auf npm,
und jedes Beispiel pinnt es als **exakte** `devDependency` (dieses Repo:
**`@idaria/plugin-api` 1.135.0** im Tool-Beispiel, das Zugriffsbereiche
nutzt, und **1.120.0** plus **`@idaria/channel-sdk` 0.3.28** im Channel). Das Paket bringt sein `CHANGELOG.md` mit;
die Quelle ist
[`middleware/packages/plugin-api/CHANGELOG.md`](https://github.com/byte5ai/idaria/blob/main/middleware/packages/plugin-api/CHANGELOG.md)
im idaria-Repo.

Die SDK-Pakete dienen nur zum Kompilieren und Testen. Der Build hält sie
`external`, die ZIP enthält kein `node_modules`, und zur Laufzeit linkt dein
Plugin gegen die plugin-api **des Hosts**, die älter sein kann als die, gegen
die du kompiliert hast. Welche Versionen du unterstützt, sagst du mit
`compat.core`: Der Host prüft den Bereich beim Hochladen der ZIP und noch einmal
bei der Installation gegen seine eigene plugin-api-Version und lehnt das Paket
außerhalb davon ab (`package.incompatible_core` / `install.incompatible_core`).

**Die Untergrenze von `compat.core` ist gleich der exakten
`@idaria/plugin-api`-devDependency** (ADR 0405 im idaria-Repo). Dein Plugin
kompiliert damit gegen den ältesten Host, den es zu unterstützen verspricht, und
kann keinen Export nutzen, der diesem Host fehlt. `npm run build` prüft das und
bricht ab bei einer Abweichung, bei einem Versionsbereich (`^1.120.0`) als
devDependency oder bei einem `compat.core`, das nicht mit `>=x.y.z` beginnt.
Der Channel nutzt `"1.120.0"` und `">=1.120.0 <2.0"` (1.120.0 ist die erste
plugin-api-Version auf npm), das Tool-Beispiel `"1.135.0"` und
`">=1.135.0 <2.0"` (der erste Host, der Zugriffsbereiche durchsetzt).

Für eine neuere API hebst du beides in einer Änderung an, zum Beispiel auf
1.125.0:

```bash
npm install -D -E -w examples/tool-plugin @idaria/plugin-api@1.125.0
# dann in examples/tool-plugin/manifest.yaml:  core: ">=1.125.0 <2.0"
npm run typecheck && npm run build
```

Ein Channel hebt `@idaria/channel-sdk` genauso an, wenn er eine neuere
Channel-API braucht; dafür gibt es keine eigene Untergrenzen-Prüfung. Hosts
unterhalb der neuen Untergrenze lehnen das Plugin danach ab, heb sie also nur
an, wenn du nutzt, was die neue Version mitbringt. Eine neue Version liegt auf
npm, sobald das idaria-Release, das sie enthält, veröffentlicht ist.

## ZIP bauen

Aus dem Repo-Root:

```bash
npm run build:tool       # ein Beispiel
npm run build            # alle Beispiele (Workspaces)
```

Jeder Build führt `scripts/build-zip.mjs` aus: esbuild-bundlet
`src/plugin.ts → dist/plugin.js` und zippt die Runtime-Artefakte nach
`out/<id>-<version>.zip`. Das Type-Gate läuft separat:

```bash
npm run typecheck
```

## Weiter

- Tools für Agents → [02 · Capability-Plugin bauen](./02-capability-plugin-bauen.md)
- Eine Messaging-Oberfläche anbinden → [03 · Channel bauen](./03-channel-bauen.md)
- Jedes Manifest-Feld + wie der Upload läuft → [04 · Manifest & Packaging](./04-manifest-und-packaging.md)
