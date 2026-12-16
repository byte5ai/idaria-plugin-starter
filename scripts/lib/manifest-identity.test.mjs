import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { assertIdentityMatchesPackage, readIdentityField, setIdentityVersion } from './manifest-identity.mjs';

const MANIFEST = [
  'schema_version: "1"',
  '',
  '# a comment',
  'identity:',
  '  id: "@acme/tool-hello"             # MUST equal package.json "name"',
  '  kind: "tool"',
  '  version: "0.1.0"                   # MUST equal package.json "version"',
  '  description:',
  '    en: "text"',
  '    version: "9.9.9"',
  '',
  'compat:',
  '  core: ">=1.120.0 <2.0"',
  'other:',
  '  version: "7.7.7"',
  '',
].join('\n');

test('reads id and version of the identity block', () => {
  assert.equal(readIdentityField(MANIFEST, 'id'), '@acme/tool-hello');
  assert.equal(readIdentityField(MANIFEST, 'version'), '0.1.0');
});

test('sets only identity.version and keeps every other byte', () => {
  const next = setIdentityVersion(MANIFEST, '0.2.0');
  assert.equal(readIdentityField(next, 'version'), '0.2.0');
  assert.equal(next, MANIFEST.replace('version: "0.1.0" ', 'version: "0.2.0" '));
});

test('keeps the comment column when the version changes length', () => {
  const next = setIdentityVersion(MANIFEST, '0.10.0-rc.1');
  const before = MANIFEST.split('\n').find((line) => line.includes('"0.1.0"'));
  const after = next.split('\n').find((line) => line.includes('"0.10.0-rc.1"'));
  assert.equal(after.indexOf('#'), before.indexOf('#'));
  assert.ok(after.endsWith('# MUST equal package.json "version"'));
});

test('keeps quote style, an unquoted value and CRLF line endings', () => {
  assert.equal(setIdentityVersion("identity:\n  version: '1.0.0'\n", '1.0.1'), "identity:\n  version: '1.0.1'\n");
  assert.equal(setIdentityVersion('identity:\n  version: 1.0.0\n', '1.0.1'), 'identity:\n  version: 1.0.1\n');
  assert.equal(
    setIdentityVersion('identity:\r\n  id: "a"\r\n  version: "1.0.0"\r\nx: 1\r\n', '2.0.0'),
    'identity:\r\n  id: "a"\r\n  version: "2.0.0"\r\nx: 1\r\n',
  );
});

test('does not take a version from another block or a nested map', () => {
  const text = 'identity:\n  id: "a"\n  description:\n    version: "9.9.9"\nother:\n  version: "7.7.7"\n';
  assert.equal(readIdentityField(text, 'version'), undefined);
  assert.throws(() => setIdentityVersion(text, '1.0.0'), /identity\.version not found/);
});

test('refuses a manifest without an identity block', () => {
  assert.throws(() => setIdentityVersion('version: "1.0.0"\n', '1.0.1'), /identity\.version not found/);
});

test('names both sides when id or version differ from package.json', () => {
  assert.doesNotThrow(() => assertIdentityMatchesPackage({ name: '@acme/tool-hello', version: '0.1.0' }, MANIFEST));
  assert.throws(() => assertIdentityMatchesPackage({ name: '@acme/other', version: '0.1.0' }, MANIFEST), /identity\.id.*@acme\/tool-hello.*@acme\/other/);
  assert.throws(() => assertIdentityMatchesPackage({ name: '@acme/tool-hello', version: '0.2.0' }, MANIFEST), /identity\.version.*0\.1\.0.*0\.2\.0/);
});

test('the example manifests match their package.json and survive a version round trip', () => {
  const root = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
  for (const example of ['tool-plugin', 'channel']) {
    const dir = join(root, 'examples', example);
    const manifest = readFileSync(join(dir, 'manifest.yaml'), 'utf8');
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    assertIdentityMatchesPackage(pkg, manifest);
    assert.equal(setIdentityVersion(manifest, pkg.version), manifest);
  }
});
