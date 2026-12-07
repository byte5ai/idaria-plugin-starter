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
/** `core:` inside the top-level `compat:` block of manifest.yaml. */
const COMPAT_CORE = /^compat:\s*\n(?:[ \t]+.*\n)*?[ \t]+core:\s*["']?([^"'\n]+)/m;
/** The range must open with its lower bound: `>=x.y[.z]`. */
const FLOOR = /^>=\s*(\d+)\.(\d+)(?:\.(\d+))?(?:\s|$)/;
/** The first `@idaria/plugin-api` version published to npm (ADR 0405). */
export const FIRST_NPM_PLUGIN_API = '1.120.0';

/** Compares two exact `x.y.z` versions; negative, zero or positive. */
function compareVersions(a, b) {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

/**
 * Throws unless `pkg.devDependencies['@idaria/plugin-api']` is an exact
 * version equal to the lower bound of `compat.core` in `manifestText`.
 *
 * Transition (owner decision 2026-12-07): npm carries plugin-api only from
 * {@link FIRST_NPM_PLUGIN_API}, so an older plugin whose floor lies below it
 * cannot match yet. For such a floor a difference is only reported through
 * `warn`; once the floor is a version npm has, the two must be equal.
 *
 * @param {{ devDependencies?: Record<string, string> }} pkg parsed package.json
 * @param {string} manifestText raw manifest.yaml
 * @param {{ warn?: (message: string) => void }} [options]
 * @returns {string} the checked version
 */
export function assertSdkMatchesCompatFloor(pkg, manifestText, { warn = console.warn } = {}) {
  const sdkVersion = pkg.devDependencies?.['@idaria/plugin-api'];
  if (!EXACT_VERSION.test(sdkVersion ?? '')) {
    throw new Error(
      `package.json: devDependencies["@idaria/plugin-api"] must be an exact x.y.z version, got ${JSON.stringify(sdkVersion)}`,
    );
  }
  const coreRange = manifestText.match(COMPAT_CORE)?.[1];
  const floor = coreRange?.match(FLOOR);
  if (!floor) {
    throw new Error(`manifest.yaml: compat.core must start with ">=x.y.z", got ${JSON.stringify(coreRange)}`);
  }
  const floorVersion = `${floor[1]}.${floor[2]}.${floor[3] ?? '0'}`;
  if (floorVersion !== sdkVersion) {
    const message =
      `the build uses @idaria/plugin-api ${sdkVersion}, but compat.core promises hosts from ${floorVersion} ` +
      '(ADR 0405 §8: make them equal; raise both to use a newer API)';
    if (compareVersions(floorVersion, FIRST_NPM_PLUGIN_API) >= 0) throw new Error(`SDK drift: ${message}`);
    warn(
      `warning: ${message}. The floor is below ${FIRST_NPM_PLUGIN_API}, the first version on npm, ` +
        'so this stays a warning until the floor is raised.',
    );
  }
  return sdkVersion;
}
