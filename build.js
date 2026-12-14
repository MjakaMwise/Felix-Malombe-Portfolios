#!/usr/bin/env node
// Checks content/site.json and regenerates the site's HTML pages from it.
//   node build.js           write the pages into Felix-Portfolio/
//   node build.js --check   change nothing; exit 1 if the content is invalid or any file is out of date
import { readFile, writeFile, readdir, unlink, access } from 'node:fs/promises';
import { renderSite } from './Felix-Portfolio/admin/render.js';
import { validate, imagePaths } from './Felix-Portfolio/admin/validate.js';

const root = new URL('.', import.meta.url);
const at = path => new URL(path, root);
const check = process.argv.includes('--check');

let content;
try {
  content = JSON.parse(await readFile(at('content/site.json'), 'utf8'));
} catch (err) {
  console.error(`content/site.json is not valid JSON: ${err.message}`);
  process.exit(1);
}
const schemaText = await readFile(at('content/site.schema.json'), 'utf8');
const errors = validate(content, JSON.parse(schemaText));
for (const src of imagePaths(content)) {
  if (src.startsWith('assets/') && !await access(at(`Felix-Portfolio/${src}`)).then(() => true, () => false)) {
    errors.push(`Image not found: Felix-Portfolio/${src}`);
  }
}
if (errors.length) {
  console.error(`content/site.json has ${errors.length} problem${errors.length > 1 ? 's' : ''}:\n- ${errors.join('\n- ')}`);
  process.exit(1);
}

// The generated pages, plus copies of the schema and AI instructions that the site editor loads.
const outputs = Object.fromEntries(Object.entries(renderSite(content)).map(([f, html]) => [`Felix-Portfolio/${f}`, html]));
outputs['Felix-Portfolio/admin/site.schema.json'] = schemaText;
outputs['Felix-Portfolio/admin/ai-instructions.md'] = await readFile(at('content/AI-INSTRUCTIONS.md'), 'utf8');

let stale = 0;
for (const [file, text] of Object.entries(outputs)) {
  if (await readFile(at(file), 'utf8').catch(() => '') === text) continue;
  stale++;
  if (check) console.log(`out of date: ${file}`);
  else { await writeFile(at(file), text); console.log(`wrote ${file}`); }
}
// Every .html file at the top of the site is generated: remove pages that no longer exist in the content.
for (const name of await readdir(at('Felix-Portfolio'))) {
  if (!name.endsWith('.html') || outputs[`Felix-Portfolio/${name}`]) continue;
  stale++;
  if (check) console.log(`no longer in the content: Felix-Portfolio/${name}`);
  else { await unlink(at(`Felix-Portfolio/${name}`)); console.log(`removed Felix-Portfolio/${name}`); }
}
if (check && stale) {
  console.log('Run "npm run build" to update.');
  process.exit(1);
}
if (!stale) console.log('content is valid; all files up to date');
