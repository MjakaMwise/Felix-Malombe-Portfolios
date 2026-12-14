#!/usr/bin/env node
// Regenerates the site's HTML pages from content/site.json.
//   node build.js           write the pages into Felix-Portfolio/
//   node build.js --check   exit 1 if any page is out of date
import { readFile, writeFile } from 'node:fs/promises';
import { renderSite } from './Felix-Portfolio/admin/render.js';

const root = new URL('.', import.meta.url);
const content = JSON.parse(await readFile(new URL('content/site.json', root), 'utf8'));
const check = process.argv.includes('--check');
let stale = 0;

for (const [file, html] of Object.entries(renderSite(content))) {
  const target = new URL(`Felix-Portfolio/${file}`, root);
  const current = await readFile(target, 'utf8').catch(() => '');
  if (current === html) continue;
  stale++;
  if (check) console.log(`out of date: ${file}`);
  else { await writeFile(target, html); console.log(`wrote ${file}`); }
}
if (check && stale) process.exit(1);
if (!stale) console.log('all pages up to date');
