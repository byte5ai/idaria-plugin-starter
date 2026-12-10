// Tests for the Teams-tab data router (src/teamsTab.ts): the pages run only
// from inside the check that saw a verified Teams user.
//
// The source is TypeScript, so the test bundles it with esbuild first (express
// stays external and resolves from node_modules), then serves the data router
// from a local express app the way the host would mount it.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

// esbuild and express come from the starter's root devDependencies.
import { build } from 'esbuild';
import express from 'express';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');

/** A fictional Teams user, as the host's Teams SSO check would state it. */
const VIEWER = Object.freeze({
  oid: '00000000-0000-4000-8000-000000000001',
  tenantId: 't-1',
  appId: 'a-1',
  upn: 'viewer@contoso.example',
});

let outDir;
let createTeamsTabRouters;

before(async () => {
  const cacheDir = join(pkgDir, 'node_modules', '.cache');
  mkdirSync(cacheDir, { recursive: true });
  outDir = mkdtempSync(join(cacheDir, 'teams-tab-test-'));
  const outfile = join(outDir, 'teamsTab.mjs');
  await build({
    entryPoints: [join(pkgDir, 'src', 'teamsTab.ts')],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    logLevel: 'silent',
  });
  ({ createTeamsTabRouters } = await import(pathToFileURL(outfile).href));
});

after(() => {
  if (outDir) rmSync(outDir, { recursive: true, force: true });
});

/**
 * Serves the data router behind `stateUser`, which stands in for the host's
 * Teams SSO check. Returns the base URL, a counter of page calls and `close`.
 */
async function serve(stateUser) {
  const calls = { page: 0 };
  const pageRouter = express.Router();
  pageRouter.get('/greetings', (_req, res) => {
    calls.page += 1;
    res.type('text').send('page');
  });
  const { data } = createTeamsTabRouters({
    mountPath: '/p/tool-hello/teams',
    pages: [{ path: '/greetings', title: 'Greetings' }],
    pageRouters: [pageRouter],
  });

  const app = express();
  app.use((req, _res, next) => {
    stateUser(req);
    next();
  });
  app.use('/data', data);
  app.use((_req, res) => {
    res.status(404).type('text').send('not found');
  });
  // Plain error handler: no stack trace in the test output.
  app.use((_err, _req, res, _next) => {
    res.status(500).type('text').send('error');
  });

  const server = await new Promise((resolve, reject) => {
    const s = app.listen(0, '127.0.0.1', (err) => (err ? reject(err) : resolve(s)));
  });
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}/data`,
    calls,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

describe('Teams-tab data router', () => {
  it('answers 401 without a verified Teams user and runs no page', async () => {
    const s = await serve(() => {});
    try {
      const res = await fetch(`${s.url}/greetings`);
      assert.equal(res.status, 401);
      assert.deepEqual(await res.json(), { code: 'auth.teams_sso_required' });
      assert.equal(s.calls.page, 0);
    } finally {
      await s.close();
    }
  });

  it('runs the page for a verified Teams user', async () => {
    const s = await serve((req) => {
      req.teamsSsoUser = VIEWER;
    });
    try {
      const res = await fetch(`${s.url}/greetings`);
      assert.equal(res.status, 200);
      assert.equal(await res.text(), 'page');
      assert.equal(s.calls.page, 1);
    } finally {
      await s.close();
    }
  });

  it('passes an unknown path on to the host', async () => {
    const s = await serve((req) => {
      req.teamsSsoUser = VIEWER;
    });
    try {
      const res = await fetch(`${s.url}/unknown`);
      assert.equal(res.status, 404);
      assert.equal(await res.text(), 'not found');
      assert.equal(s.calls.page, 0);
    } finally {
      await s.close();
    }
  });

  // Whatever the check throws, no page runs.
  for (const [label, thrown, status] of [
    ['an error', new Error('check failed'), 500],
    ['a non-error value', 'route', 404],
  ]) {
    it(`runs no page when the check throws ${label}`, async () => {
      const s = await serve((req) => {
        Object.defineProperty(req, 'teamsSsoUser', {
          configurable: true,
          get() {
            throw thrown;
          },
        });
      });
      try {
        const res = await fetch(`${s.url}/greetings`);
        assert.equal(res.status, status);
        assert.equal(s.calls.page, 0);
      } finally {
        await s.close();
      }
    });
  }
});
