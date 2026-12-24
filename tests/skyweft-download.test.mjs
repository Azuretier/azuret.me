import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { windows } from '../src/app/skyweft/release.ts';

const skyweft = new URL('../src/app/skyweft/', import.meta.url);

test('the page uses the stable download route and shared release data', async () => {
  const page = await readFile(new URL('page.tsx', skyweft), 'utf8');
  const links = page.match(/<a\s[^>]*>/g) ?? [];
  assert.ok(links.some(link =>
    /\shref\s*=\s*['"]\/skyweft\/download['"]/.test(link) &&
    /\sdownload\s*=\s*\{\s*windows\.file\s*\}/.test(link)
  ), 'Expected a /skyweft/download link with download={windows.file}');
  for (const field of ['version', 'bytes', 'sha256']) {
    assert.ok(page.includes('windows.' + field), `Expected the page to use windows.${field}`);
  }
});

test('GET /skyweft/download redirects to the configured asset without caching', async t => {
  const route = new URL('download/route.ts', skyweft);
  // Node requires the .ts extension for the import that Next resolves automatically.
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (context.parentURL === route.href && specifier === '../release') {
        return nextResolve('../release.ts', context);
      }
      return nextResolve(specifier, context);
    },
  });
  t.after(() => hooks.deregister());

  const { GET } = await import(route.href);
  const response = await GET();
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('Location'), windows.url);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
});
