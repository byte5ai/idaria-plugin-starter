/**
 * sdk-floor.mjs — the SDK version a plugin builds against must equal the
 * lower bound of its manifest's `compat.core` (ADR 0405 in byte5ai/idaria).
 *
 * A plugin compiles against the exact `@idaria/plugin-api` devDependency. The
 * host refuses the ZIP when its own plugin-api version lies outside
 * `compat.core`. Keeping the two equal means the plugin compiles against the
 * oldest host it claims to support, so it cannot use an export that host lacks.
 */

/** Exact `x.y.z`; ranges (`^`, `~`, `>=`) and tags are refused. */
const EXACT_VERSION = /^\d+\.\d+\.\d+$/;
/** `core:` inside the top-level `compat:` block of manifest.yaml; blank and comment lines and CRLF allowed. */
const COMPAT_CORE = /^compat:[ \t]*(?:#[^\r\n]*)?\r?\n(?:[ \t]*(?:#[^\r\n]*)?\r?\n|[ \t]+[^\r\n]*\r?\n)*?[ \t]+core:[ \t]*["']?([^"'\r\n]+)/m;
/** The range must open with its lower bound: `>=x.y[.z]`. */
const FLOOR = /^>=\s*(\d+)\.(\d+)(?:\.(\d+))?(?:\s|$)/;
/**
 * Throws unless `pkg.devDependencies['@idaria/plugin-api']` is an exact
 * version equal to the lower bound of `compat.core` in `manifestText`.
 *
 * @param {{ devDependencies?: Record<string, string> }} pkg parsed package.json
 * @param {string} manifestText raw manifest.yaml
 * @returns {string} the checked version
 */
export function assertSdkMatchesCompatFloor(pkg, manifestText) {
  const sdkVersion = pkg.devDependencies?.['@idaria/plugin-api'];
  if (!EXACT_VERSION.test(sdkVersion ?? '')) {
    throw new Error(
      `package.json: devDependencies["@idaria/plugin-api"] must be an exact x.y.z version, got ${JSON.stringify(sdkVersion)}`,
    );
  }
  const coreRange = manifestText.match(COMPAT_CORE)?.[1];
  if (coreRange === undefined) {
    throw new Error('manifest.yaml: compat.core not found (expected a `core:` line inside the top-level `compat:` block)');
  }
  const floor = coreRange?.match(FLOOR);
  if (!floor) {
    throw new Error(`manifest.yaml: compat.core must start with ">=x.y.z", got ${JSON.stringify(coreRange)}`);
  }
  const floorVersion = `${floor[1]}.${floor[2]}.${floor[3] ?? '0'}`;
  if (floorVersion !== sdkVersion) {
    throw new Error(
      `SDK drift: the build uses @idaria/plugin-api ${sdkVersion}, but compat.core promises hosts from ${floorVersion}. ` +
        'Make them equal (ADR 0405 §8): raise both to use a newer API.',
    );
  }
  return sdkVersion;
}
