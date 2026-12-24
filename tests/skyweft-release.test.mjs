import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { verifySkyweft } from '../scripts/verify-skyweft.mjs';

const zip = Buffer.from('504b0506' + '00'.repeat(18), 'hex'); // Empty ZIP
const config = {
  version: '1.2.3',
  file: 'Skyweft-1.2.3-Windows-x64.zip',
  bytes: zip.length,
  sha256: createHash('sha256').update(zip).digest('hex'),
  url: 'https://github.com/Azuretier/azuret.me/releases/download/skyweft-v1.2.3/Skyweft-1.2.3-Windows-x64.zip',
};
const asset = {
  name: config.file, size: zip.length, state: 'uploaded',
  digest: 'sha256:' + config.sha256, browser_download_url: config.url,
};
const release = {
  tag_name: 'skyweft-v1.2.3', published_at: '2026-01-02T00:00:00Z',
  draft: false, prerelease: false, assets: [{ name: 'SHA256SUMS.txt' }, asset],
};
const newer = { ...release, tag_name: 'skyweft-v1.2.4', published_at: '2026-01-03T00:00:00Z' };
const api = 'https://api.github.com/repos/Azuretier/azuret.me/releases?per_page=100&page=1';

function metadataOnly(releases) {
  return async url => {
    assert.equal(url, api, 'Unexpected download');
    return Response.json(releases);
  };
}

test('default checks metadata only and ignores other products, drafts and prereleases', async () => {
  const request = metadataOnly([
    { ...newer, tag_name: 'another-app' }, { ...newer, draft: true },
    { ...newer, prerelease: true }, release,
  ]);
  await verifySkyweft(config, { request });
  await assert.rejects(verifySkyweft(config, { request: metadataOnly([]) }), /No published/);
});

test('detects a stale page even if its old release still exists', async () => {
  const request = metadataOnly([release, newer]);
  await assert.rejects(verifySkyweft(config, { request }), /Latest SKYWEFT tag/);
  await assert.rejects(verifySkyweft(config, {
    eventTag: newer.tag_name, request: metadataOnly([release]),
  }), /Published tag/);
});

test('checks further pages by publication time', async () => {
  const request = async url => {
    if (url === api) return Response.json(Array(100).fill(release));
    assert.equal(url, api.replace(/1$/, '2'));
    return Response.json([newer]);
  };
  await assert.rejects(verifySkyweft(config, { request }), /Latest SKYWEFT tag/);
});

test('rejects invalid page metadata before making requests', async () => {
  for (const [key, value] of Object.entries({
    file: 'Other.zip', url: 'https://example.org/file.zip', bytes: -1,
    version: '1.2', sha256: 'abcd',
  })) {
    const request = () => assert.fail('Unexpected request');
    await assert.rejects(verifySkyweft({ ...config, [key]: value }, { request }), /release\.ts/);
  }
});

test('missing, duplicate, incomplete or mismatched assets stop full verification before download', async () => {
  for (const [assets, error] of [
    [[], /Number of assets/], [[asset, asset], /Number of assets/],
    [[{ ...asset, name: 'Other.zip' }], /Number of assets/],
    [[{ ...asset, state: 'new' }], /state/],
    [[{ ...asset, size: zip.length + 1 }], /bytes/],
    [[{ ...asset, digest: null }], /SHA-256/],
    [[{ ...asset, digest: 'sha256:' + '0'.repeat(64) }], /SHA-256/],
    [[{ ...asset, browser_download_url: 'https://example.com' }], /download URL/],
  ]) {
    const request = metadataOnly([{ ...release, assets }]);
    await assert.rejects(verifySkyweft(config, { request, full: true }), error);
  }
});

function withZip(body) {
  return async (url, { headers }) => {
    if (url === api) {
      assert.equal(headers.Authorization, 'Bearer test-token');
      return Response.json([release]);
    }
    assert.equal(url, config.url);
    assert.equal(new Headers(headers).has('Authorization'), false);
    return new Response(body);
  };
}

test('full mode hashes all chunks without forwarding the API token', async () => {
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(zip.subarray(0, 6));
      controller.enqueue(zip.subarray(6));
      controller.close();
    },
  });
  await verifySkyweft(config, { request: withZip(body), token: 'test-token', full: true });
  assert.equal((await body.getReader().read()).done, true);
});

test('rejects truncated, oversized and same-size corrupted downloads', async () => {
  for (const [bytes, error] of [
    [zip.subarray(1), /ZIP bytes/], [Buffer.concat([zip, zip]), /ZIP exceeds/],
    [Buffer.alloc(zip.length), /ZIP SHA-256/],
  ]) {
    await assert.rejects(verifySkyweft(config, {
      request: withZip(bytes), full: true, token: 'test-token',
    }), error);
  }
});

test('HTTP errors fail both checks', async () => {
  const fail = () => new Response(null, { status: 404 });
  await assert.rejects(verifySkyweft(config, { request: fail }), /Releases HTTP status.*404/);
  const request = url => url === api ? Response.json([release]) : fail();
  await assert.rejects(verifySkyweft(config, { request, full: true }), /ZIP HTTP status.*404/);
});
