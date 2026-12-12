// Locks the folders, and who may use whom. If this fails, move the file or the import.
// To change the structure on purpose, change FOLDERS or USES here and the table in ARCHITECTURE.md.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { SERVICES } from '../../server/adapters/contract.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), service = Object.keys(SERVICES).join('|');
const FOLDERS = {
  '': /^(README\.md|index\.html|vite\.config\.js|package(-lock)?\.json|\.gitignore)$/,
  mock: /^[a-z-]+\.json$/,
  schema: /^(types|services|pages|device)\.json$/,
  server: /^index\.js$/,
  'server/adapters': new RegExp(`^((index|contract|mock|listen)\\.js|(${service})\\.(mock|live)\\.js)$`),
  shared: /^([a-z]+\.js|map\.json)$/,
  src: /^([a-z]+\.(js|css)|[A-Z][a-z]+\.jsx|(main|parts)\.jsx)$/,
  public: /^([a-z0-9-]+\.png|manifest\.webmanifest|sw\.js)$/,
  'media/footage': /^[a-z-]+\.(jpg|mp4)$/,
  test: /^world\.js$/,
  'test/unit': /^[a-z]+\.test\.js$/,
  tools: /^[a-z_]+\.(sh|py|js)$/,
};
// Files > the files of ours they may import. The first line that matches a file counts.
const USES = [
  [/^src\/(data|actions|state|search)\.js$/, /^(src\/(data|state)\.js|shared\/(campaign|catalog|pages)\.js)$/],
  [/^src\//, /^(src\/|shared\/(pages|words|labels)\.js$|shared\/map\.json$)/], // screens get their data from pages.js
  [/^shared\//, /^shared\//],
  [/^server\/adapters\/mock\.js$/, /^mock\//],
  [/^server\/adapters\/contract\.js$/, /^schema\//],
  [/^server\/adapters\/index\.js$/, /^server\/adapters\/contract\.js$/],
  [/^server\/adapters\/.+\.mock\.js$/, /^(server\/adapters\/(mock|listen)\.js|shared\/)/],
  [/^server\/adapters\/.+\.live\.js$/, /^shared\//], // a real service never falls back on mock data
  [/^server\/index\.js$/, /^(server\/adapters\/index\.js|shared\/labels\.js)$/],
];
const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--deduplicate'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter((f) => f && !gone(f));
function gone(f) { try { readFileSync(path.join(ROOT, f)); return false; } catch { return true; } }

test('every file is in its folder', () => {
  const lost = files.filter((f) => { const dir = path.posix.dirname(f); return !FOLDERS[dir === '.' ? '' : dir]?.test(path.posix.basename(f)); });
  assert.deepEqual(lost, [], 'These files have no place in the structure');
  for (const dir of Object.keys(FOLDERS)) assert.ok(files.some((f) => (path.posix.dirname(f) === '.' ? '' : path.posix.dirname(f)) === dir), `${dir} is missing`);
});
test('screens, rules, services and mock data stay apart', () => {
  const wrong = [];
  for (const f of files.filter((x) => /^(src|shared|server)\/.+\.jsx?$/.test(x))) {
    const ours = [...readFileSync(path.join(ROOT, f), 'utf8').matchAll(/(?:from|import|import\(|new URL\()\s*['"`](\.{1,2}\/[^'"`]+)['"`]/g)].map((m) => path.posix.join(path.posix.dirname(f), m[1])), may = USES.find(([who]) => who.test(f))?.[1];
    for (const x of ours) if (!may?.test(x) && !(f === 'server/adapters/index.js' && x.includes('${name}')) && !(f === 'server/index.js' && x === '.')) wrong.push(`${f} uses ${x}`);
  }
  assert.deepEqual(wrong, []);
});
test('every service has a mock, and every mock file is used', () => {
  for (const name of Object.keys(SERVICES)) assert.ok(files.includes(`server/adapters/${name}.mock.js`), name);
  const code = files.filter((f) => f.endsWith('.mock.js')).map((f) => readFileSync(path.join(ROOT, f), 'utf8')).join(); for (const f of files.filter((x) => x.startsWith('mock/'))) assert.ok(code.includes(`mock('${path.basename(f, '.json')}')`), `${f} isn't used`);
});
