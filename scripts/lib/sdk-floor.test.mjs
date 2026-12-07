import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { assertSdkMatchesCompatFloor } from './sdk-floor.mjs';

const manifest = (core) => `schema_version: "1"\n\ncompat:\n  core: ${core}\n  node: ">=20"\n`;
const pkg = (version) => ({ devDependencies: { '@idaria/plugin-api': version } });

test('passes when the exact devDependency equals the compat.core floor', () => {
  assert.equal(assertSdkMatchesCompatFloor(pkg('1.120.0'), manifest('">=1.120.0 <2.0"')), '1.120.0');
});

test('reads a floor without patch as x.y.0', () => {
  assert.equal(assertSdkMatchesCompatFloor(pkg('1.120.0'), manifest("'>=1.120 <2.0'")), '1.120.0');
});

test('finds core after other keys and comments inside the compat block', () => {
  const text = 'compat:\n  node: ">=20"\n  # host range\n  core: ">=1.120.0 <2.0"\n';
  assert.equal(assertSdkMatchesCompatFloor(pkg('1.120.0'), text), '1.120.0');
});

test('reads core across blank lines, comment lines and CRLF line endings', () => {
  const blank = 'compat:\n  node: ">=20"\n\n  # host range\n  core: ">=1.120.0 <2.0"\n';
  assert.equal(assertSdkMatchesCompatFloor(pkg('1.120.0'), blank), '1.120.0');
  const crlf = 'compat:\r\n  node: ">=20"\r\n  core: ">=1.120.0 <2.0"\r\n';
  assert.equal(assertSdkMatchesCompatFloor(pkg('1.120.0'), crlf), '1.120.0');
});

test('names a missing compat.core as not found', () => {
  assert.throws(
    () => assertSdkMatchesCompatFloor(pkg('1.120.0'), 'compat:\n  node: ">=20"\nother:\n  core: ">=1.120.0"\n'),
    /compat\.core not found/,
  );
});

test('refuses a range or a missing devDependency', () => {
  for (const version of ['^1.120.0', '~1.120.0', 'latest', undefined]) {
    assert.throws(() => assertSdkMatchesCompatFloor(pkg(version), manifest('">=1.120.0 <2.0"')), /exact x\.y\.z/);
  }
  assert.throws(() => assertSdkMatchesCompatFloor({}, manifest('">=1.120.0 <2.0"')), /exact x\.y\.z/);
});

test('refuses a compat.core without a leading lower bound', () => {
  for (const core of ['"^1.120.0"', '"<2.0"', '"*"']) {
    assert.throws(() => assertSdkMatchesCompatFloor(pkg('1.120.0'), manifest(core)), /must start with ">=x\.y\.z"/);
  }
  assert.throws(() => assertSdkMatchesCompatFloor(pkg('1.120.0'), 'schema_version: "1"\n'), /not found/);
});

test('refuses a floor that differs from the devDependency', () => {
  assert.throws(
    () => assertSdkMatchesCompatFloor(pkg('1.120.0'), manifest('">=1.78.0 <2.0"')),
    /SDK drift: the build uses @idaria\/plugin-api 1\.120\.0, but compat\.core promises hosts from 1\.78\.0/,
  );
  assert.throws(() => assertSdkMatchesCompatFloor(pkg('1.121.0'), manifest('">=1.120.0 <2.0"')), /SDK drift/);
});

test('every example in this repo keeps its devDependency on the compat.core floor', () => {
  const root = fileURLToPath(new URL('../..', import.meta.url));
  for (const example of ['examples/tool-plugin', 'examples/channel']) {
    const dir = join(root, example);
    const examplePkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    assertSdkMatchesCompatFloor(examplePkg, readFileSync(join(dir, 'manifest.yaml'), 'utf8'));
  }
});
