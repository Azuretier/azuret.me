import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { windows } from '../src/app/skyweft/release.ts';

const repo = 'Azuretier/azuret.me';
const prefix = 'skyweft-v';

function check(field, expected, actual) {
  if (actual !== expected) {
    throw new Error(`${field}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

// A different project may own /releases/latest. A lookup by the page's tag
// alone would keep passing if a new SKYWEFT version was never added to the page.
async function latestRelease(request, token) {
  const headers = { Accept: 'application/vnd.github+json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  let latest;
  for (let page = 1; ; page++) {
    const url = `https://api.github.com/repos/${repo}/releases?per_page=100&page=${page}`;
    const response = await request(url, { headers, signal: AbortSignal.timeout(30_000) });
    check('GitHub Releases HTTP status', 200, response.status);
    const releases = await response.json();
    if (!Array.isArray(releases)) throw new Error('Invalid GitHub Releases response');
    for (const release of releases) {
      if (release.draft || release.prerelease || !release.tag_name.startsWith(prefix)) continue;
      if (!latest || release.published_at > latest.published_at) latest = release;
    }
    if (releases.length < 100) break;
  }
  if (!latest) throw new Error(`No published ${prefix}* release in ${repo}`);
  return latest;
}

async function verifyZip(request, { url, bytes, sha256 }) {
  // Use the same public URL as the download route. Never send the API token here.
  const response = await request(url, { signal: AbortSignal.timeout(10 * 60_000) });
  check('ZIP HTTP status', 200, response.status);
  if (!response.body) throw new Error('Missing ZIP body');
  const hash = createHash('sha256');
  let received = 0;
  for await (const chunk of response.body) {
    received += chunk.byteLength;
    if (received > bytes) throw new Error(`ZIP exceeds ${bytes} bytes`);
    hash.update(chunk);
  }
  check('ZIP bytes', bytes, received);
  check('ZIP SHA-256', sha256, hash.digest('hex'));
}

export async function verifySkyweft(config, { request = fetch, token, eventTag, full = false } = {}) {
  const { version, file, bytes, sha256, url } = config;
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error('Invalid release.ts version (expected X.Y.Z)');
  }
  if (!Number.isSafeInteger(bytes) || bytes <= 0) throw new Error('Invalid release.ts bytes');
  if (typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256)) {
    throw new Error('Invalid release.ts SHA-256 (expected 64 lowercase hex characters)');
  }

  const tag = prefix + version;
  if (eventTag) check('Published tag vs release.ts', eventTag, tag);
  check('release.ts file', `Skyweft-${version}-Windows-x64.zip`, file);
  check('release.ts url', `https://github.com/${repo}/releases/download/${tag}/${file}`, url);

  const release = await latestRelease(request, token);
  check('Latest SKYWEFT tag vs release.ts', release.tag_name, tag);
  const matches = release.assets.filter(asset => asset.name === file);
  check(`Number of assets named ${file}`, 1, matches.length);
  const [asset] = matches;
  check('Asset state', 'uploaded', asset.state);
  check('Asset bytes', bytes, asset.size);
  check('Asset SHA-256', `sha256:${sha256}`, asset.digest);
  check('Asset download URL', url, asset.browser_download_url);

  if (full) await verifyZip(request, config);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { values } = parseArgs({ options: { full: { type: 'boolean' } } });
    await verifySkyweft(windows, {
      full: values.full,
      token: process.env.GITHUB_TOKEN,
      eventTag: process.env.SKYWEFT_RELEASE_TAG,
    });
    console.log(`Verified ${values.full ? 'metadata and ZIP' : 'metadata only'}: ${windows.file}`);
    console.log(`${windows.bytes} bytes, SHA-256 ${windows.sha256}\n${windows.url}`);
  } catch (error) {
    console.error('SKYWEFT verification failed:', error.message);
    process.exitCode = 1;
  }
}
