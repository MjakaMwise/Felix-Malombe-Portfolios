import { renderSite } from './render.js';
import { validate, resolve, pickOption } from './validate.js';

// ---------- configuration ----------
const DEFAULTS = { repo: 'MjakaMwise/Felix-Malombe-Portfolios', branch: 'main' };
const CONTENT_PATH = 'content/site.json';
const SITE_DIR = 'Felix-Portfolio';
const UPLOAD_DIR = 'assets/uploads';
const IMAGE_RE = /\.(png|jpe?g|gif|webp|svg|avif)$/i;
const MAX_IMAGE_WIDTH = 1800;

// ---------- state ----------
const $ = sel => document.querySelector(sel);
const settings = () => ({
  token: localStorage.getItem('cms.token') || '',
  repo: localStorage.getItem('cms.repo') || DEFAULTS.repo,
  branch: localStorage.getItem('cms.branch') || DEFAULTS.branch,
});
let SCHEMA = null;       // site.schema.json: drives both the forms and the checks
let content = null;      // the content being edited
let savedJson = '';      // content as last loaded or published
let baseCommit = '';     // commit the content was loaded from
let contentBlobSha = ''; // blob sha of content/site.json at baseCommit
let assets = [];         // [{ path, url }] images already in the repo, path relative to the site
const uploads = new Map(); // path -> { base64, dataUrl }
let activeTab = 0;       // 'site', 'json', or the index of a page

const loadSchema = async () => { SCHEMA ||= await (await fetch('site.schema.json', { cache: 'no-cache' })).json(); };

// ---------- GitHub API ----------
async function gh(path, options = {}) {
  const { token, repo } = settings();
  const res = await fetch(`https://api.github.com/repos/${repo}${path}`, {
    ...options,
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28', ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
  });
  if (res.status === 404 && options.allow404) return null;
  if (!res.ok) {
    let message = res.statusText;
    try { message = (await res.json()).message || message; } catch {}
    const err = new Error(`GitHub: ${message} (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return res.status === 204 ? null : res.json();
}

const decodeBase64 = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, '')), ch => ch.charCodeAt(0)));

async function headCommit() {
  const ref = await gh(`/git/ref/heads/${encodeURIComponent(settings().branch)}`);
  return ref.object.sha;
}

async function fetchContentAt(commit) {
  const file = await gh(`/contents/${CONTENT_PATH}?ref=${commit}`);
  return { sha: file.sha, json: decodeBase64(file.content) };
}

async function listImages(dir, commit) {
  const items = await gh(`/contents/${SITE_DIR}/${dir}?ref=${commit}`, { allow404: true }) || [];
  return items.filter(i => i.type === 'file' && IMAGE_RE.test(i.name)).map(i => ({ path: `${dir}/${i.name}`, url: i.download_url }));
}

// ---------- loading ----------
async function load() {
  setStatus('Loading content from GitHub…');
  await loadSchema();
  baseCommit = await headCommit();
  const file = await fetchContentAt(baseCommit);
  contentBlobSha = file.sha;
  savedJson = file.json;
  content = JSON.parse(file.json);
  assets = [...await listImages('assets', baseCommit), ...await listImages(UPLOAD_DIR, baseCommit)]
    .filter(a => a.path !== 'assets/mark.svg');
  uploads.clear();
  if (typeof activeTab === 'number' && !content.pages?.[activeTab]) activeTab = 0;
  renderTabs();
  renderEditor();
  updateDirty();
  const problems = validate(content, SCHEMA);
  if (problems.length) showProblems(problems, 'The content on GitHub has problems. Fix them before publishing:');
  else setStatus(`Loaded the latest content from ${settings().branch}.`);
}

// ---------- publishing ----------
async function publish() {
  const problems = validate(content, SCHEMA);
  if (problems.length) return showProblems(problems, 'Not published. Please fix these first:');
  const message = $('#commit-message').value.trim() || 'Update site content';
  $('#publish').disabled = true;
  setStatus('Publishing…');
  try {
    const head = await headCommit();
    if (head !== baseCommit) {
      const latest = await fetchContentAt(head);
      if (latest.sha !== contentBlobSha) {
        throw new Error('Someone else changed the content since you opened it. Copy your changes from the JSON / AI tab if you need them, then press “Reload” to get the latest version.');
      }
    }
    const headInfo = await gh(`/git/commits/${head}`);
    const json = JSON.stringify(content, null, 2) + '\n';
    const pages = renderSite(content);
    const tree = [{ path: CONTENT_PATH, mode: '100644', type: 'blob', content: json }];
    for (const [file, html] of Object.entries(pages)) {
      tree.push({ path: `${SITE_DIR}/${file}`, mode: '100644', type: 'blob', content: html });
    }
    // Pages that were removed or renamed: delete their old files.
    const before = new Set(Object.keys(renderSite(JSON.parse(savedJson))));
    for (const file of before) {
      if (!pages[file]) tree.push({ path: `${SITE_DIR}/${file}`, mode: '100644', type: 'blob', sha: null });
    }
    for (const [path, upload] of uploads) {
      if (!json.includes(`"${path}"`)) continue; // uploaded, then removed again before publishing
      setStatus(`Uploading ${path.split('/').pop()}…`);
      const blob = await gh('/git/blobs', { method: 'POST', body: JSON.stringify({ content: upload.base64, encoding: 'base64' }) });
      tree.push({ path: `${SITE_DIR}/${path}`, mode: '100644', type: 'blob', sha: blob.sha });
    }
    const newTree = await gh('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: headInfo.tree.sha, tree }) });
    const commit = await gh('/git/commits', { method: 'POST', body: JSON.stringify({ message, tree: newTree.sha, parents: [head] }) });
    await gh(`/git/refs/heads/${encodeURIComponent(settings().branch)}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha }) });

    baseCommit = commit.sha;
    contentBlobSha = (await fetchContentAt(commit.sha)).sha;
    savedJson = json;
    for (const [path, upload] of uploads) assets.push({ path, url: upload.dataUrl });
    uploads.clear();
    $('#commit-message').value = '';
    setStatus('Published. The live site updates as soon as the server picks up the new commit.', 'ok');
  } catch (err) {
    setStatus(err.status === 403 || err.status === 404
      ? `${err.message}. Check that your token has “Contents: Read and write” access to ${settings().repo}.`
      : err.message, 'error');
  } finally {
    updateDirty();
  }
}

// ---------- form building, driven by the schema ----------
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'class') node.className = v;
    else if (v !== false && v != null) node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...children.flat(Infinity).filter(c => c != null && c !== false));
  return node;
}

const R = s => resolve(s, SCHEMA);
const titleOf = (raw, key) => raw.title || R(raw).title || key;
const move = (arr, from, to) => arr.splice(to, 0, arr.splice(from, 1)[0]);

// An empty value that satisfies a schema: what “Add …” inserts.
function blank(raw) {
  const s = R(raw);
  if ('const' in s) return s.const;
  if (s.type === 'string') return s.enum ? s.enum[0] : '';
  if (s.type === 'boolean') return false;
  if (s.type === 'array') return s.minItems ? Array.from({ length: s.minItems }, () => blank(s.items)) : [];
  if (s.type === 'object') {
    const out = {};
    for (const [k, p] of Object.entries(s.properties || {})) {
      if ((s.required || []).includes(k) || R(p)['x-widget'] === 'image') out[k] = blank(p);
    }
    return out;
  }
  return null;
}

// The fields of an object, one per property of its schema.
function objectFields(obj, raw, skip = []) {
  const s = R(raw);
  return Object.entries(s.properties || {})
    .filter(([k, p]) => !skip.includes(k) && !('const' in R(p)) && k !== '$schema')
    .map(([k, p]) => field(obj, k, p));
}

let fieldId = 0;
function field(obj, key, raw) {
  const s = R(raw);
  const label = titleOf(raw, key);
  const help = raw.description || s.description;
  if (s.type === 'object' && s['x-widget'] === 'image') return imageField(obj, key, label);
  if (s.type === 'object') {
    const target = () => (obj[key] ||= {});
    return el('fieldset', { class: 'group' }, el('legend', {}, label), help ? el('p', { class: 'help' }, help) : null, objectFields(obj[key] || target(), raw));
  }
  if (s.type === 'array') {
    const items = R(s.items);
    return items.type === 'string' ? stringList(obj, key, label) : itemList(obj, key, label, s, items);
  }
  const id = `f${++fieldId}`;
  let input;
  if (s.type === 'boolean') {
    input = el('input', { id, type: 'checkbox', onchange: e => { obj[key] = e.target.checked; changed(); } });
    input.checked = Boolean(obj[key]);
    return el('div', { class: 'field check' }, input, el('label', { for: id }, label), help ? el('small', {}, help) : null);
  }
  if (s.enum) {
    const names = s['x-enumLabels'] || s.enum;
    input = el('select', { id, onchange: e => { obj[key] = e.target.value; changed(); } },
      s.enum.map((v, i) => el('option', { value: v, selected: obj[key] === v }, names[i])));
  } else if (s['x-widget'] === 'textarea') {
    input = el('textarea', { id, rows: 3, oninput: e => { obj[key] = e.target.value; changed(); } });
    input.value = obj[key] ?? '';
  } else {
    input = el('input', { id, type: 'text', value: obj[key] ?? '', placeholder: s.format === 'uri' ? 'https://…' : null, oninput: e => { obj[key] = e.target.value; changed(); } });
  }
  return el('div', { class: 'field' }, el('label', { for: id }, label), input, help ? el('small', {}, help) : null);
}

function summaryOf(item, listSchema, itemSchema) {
  const key = listSchema['x-summary'];
  const text = (key && item?.[key]) || item?.heading || item?.title || item?.label || item?.text
    || item?.tabs?.map(t => t.label).join(' · ') || (item?.items || item?.cards || item?.buttons)?.map(x => x.title || x.label).join(' · ') || '';
  return String(text).slice(0, 80);
}

function itemList(obj, key, label, listSchema, itemsRaw) {
  const get = () => obj[key] || [];
  const choices = itemsRaw.oneOf ? itemsRaw.oneOf.map(R) : null;
  const wrap = el('div', { class: 'list' });
  const draw = (openIndex = -1) => {
    const items = get();
    const kind = item => choices ? choices.find(c => c.properties.type.const === item?.type) : itemsRaw;
    const typeSelect = choices && el('select', { 'aria-label': 'Kind of item to add' },
      choices.map(c => el('option', { value: c.properties.type.const }, c.title)));
    wrap.replaceChildren(
      el('div', { class: 'list-head' }, el('h3', {}, label), el('span', { class: 'count' }, `${items.length}`)),
      listSchema.description ? el('p', { class: 'help' }, listSchema.description) : null,
      ...items.map((item, i) => {
        const schema = kind(item);
        const title = () => summaryOf(item, listSchema, schema) || 'Untitled';
        const details = el('details', { class: 'item', open: i === openIndex },
          el('summary', {},
            choices ? el('span', { class: 'kind' }, schema?.title?.replace(/ \(.*\)$/, '') || item?.type) : null,
            el('span', { class: 'item-title' }, title()),
            el('span', { class: 'item-actions' },
              el('button', { type: 'button', title: 'Move up', 'aria-label': 'Move up', disabled: i === 0, onclick: e => { e.preventDefault(); move(items, i, i - 1); draw(i - 1); changed(); } }, '↑'),
              el('button', { type: 'button', title: 'Move down', 'aria-label': 'Move down', disabled: i === items.length - 1, onclick: e => { e.preventDefault(); move(items, i, i + 1); draw(i + 1); changed(); } }, '↓'),
              el('button', { type: 'button', class: 'danger', onclick: e => {
                e.preventDefault();
                if (!confirm(`Remove “${title()}”?`)) return;
                items.splice(i, 1); draw(); changed();
              } }, 'Remove'))),
          el('div', { class: 'item-body' },
            schema ? [schema.description ? el('p', { class: 'help' }, schema.description) : null, objectFields(item, schema)]
              : el('p', { class: 'error' }, `Unknown type “${item?.type}”. Fix it in the JSON / AI tab.`)));
        details.addEventListener('input', () => { details.querySelector('.item-title').textContent = title(); });
        return details;
      }),
      el('div', { class: 'add-row' }, typeSelect,
        el('button', { type: 'button', class: 'add', onclick: () => {
          const schema = choices ? choices.find(c => c.properties.type.const === typeSelect.value) : itemsRaw;
          (obj[key] ||= []).push(blank(schema));
          draw(obj[key].length - 1); changed();
        } }, choices ? '+ Add' : `+ Add ${(R(itemsRaw).title || 'item').toLowerCase()}`)));
  };
  draw();
  return wrap;
}

function stringList(obj, key, label) {
  const wrap = el('div', { class: 'list strings' });
  const draw = () => {
    const items = obj[key] || [];
    wrap.replaceChildren(
      el('div', { class: 'list-head' }, el('h3', {}, label)),
      ...items.map((value, i) => el('div', { class: 'string-row' },
        el('input', { type: 'text', value, 'aria-label': `${label} ${i + 1}`, oninput: e => { items[i] = e.target.value; changed(); } }),
        el('button', { type: 'button', title: 'Move up', 'aria-label': 'Move up', disabled: i === 0, onclick: () => { move(items, i, i - 1); draw(); changed(); } }, '↑'),
        el('button', { type: 'button', class: 'danger', onclick: () => { items.splice(i, 1); draw(); changed(); } }, 'Remove'))),
      el('button', { type: 'button', class: 'add', onclick: () => { (obj[key] ||= []).push(''); draw(); changed(); wrap.querySelector('.string-row:last-of-type input')?.focus(); } }, '+ Add line'));
  };
  draw();
  return wrap;
}

function imageUrl(path) {
  if (!path) return '';
  if (uploads.has(path)) return uploads.get(path).dataUrl;
  return new URL(`../${path}`, location.href).href;
}

function imageField(obj, key, label) {
  const value = () => obj[key] || { src: '', alt: '' };
  const set = (k, v) => { obj[key] = { ...value(), [k]: v }; changed(); };
  const id = `f${++fieldId}`;
  const preview = el('img', { alt: '', class: 'thumb' });
  const select = el('select', { id });
  const fileInput = el('input', { type: 'file', accept: 'image/*', hidden: true });
  const altInput = el('input', { type: 'text', value: value().alt || '', 'aria-label': `${label}: description`, placeholder: 'Describe the picture for screen readers', oninput: e => set('alt', e.target.value) });

  const refresh = () => {
    const src = value().src;
    const options = [...assets.map(a => a.path), ...uploads.keys()];
    if (src && !options.includes(src)) options.unshift(src);
    select.replaceChildren(el('option', { value: '' }, '— No image —'), ...[...new Set(options)].map(p => el('option', { value: p, selected: p === src }, p.replace(/^assets\//, ''))));
    preview.src = imageUrl(src);
    preview.hidden = !src;
    preview.onerror = () => { const a = assets.find(x => x.path === src); if (a && preview.src !== a.url) preview.src = a.url; };
  };
  select.addEventListener('change', () => { set('src', select.value); refresh(); });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;
    setStatus(`Preparing ${file.name}…`);
    try {
      const path = await stageUpload(file);
      set('src', path);
      if (!value().alt) { set('alt', file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ')); altInput.value = value().alt; }
      document.dispatchEvent(new Event('assets-changed'));
      setStatus(`${file.name} is ready. It will be uploaded when you publish.`);
    } catch (err) { setStatus(err.message, 'error'); }
    fileInput.value = '';
  });
  const onAssets = () => select.isConnected ? refresh() : document.removeEventListener('assets-changed', onAssets);
  document.addEventListener('assets-changed', onAssets);
  refresh();
  return el('div', { class: 'field image-field' },
    el('label', { for: id }, label),
    el('div', { class: 'image-row' }, preview, el('div', { class: 'image-controls' },
      select,
      el('button', { type: 'button', onclick: () => fileInput.click() }, 'Upload new image…'),
      fileInput,
      el('label', { class: 'sub' }, 'Image description (alt text)', altInput))));
}

async function stageUpload(file) {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.');
  const { blob, ext } = await shrink(file);
  const base = file.name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'image';
  const path = `${UPLOAD_DIR}/${base}-${Date.now().toString(36)}.${ext}`;
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the image.'));
    reader.readAsDataURL(blob);
  });
  uploads.set(path, { dataUrl, base64: dataUrl.slice(dataUrl.indexOf(',') + 1) });
  return path;
}

// Large photos are scaled down so pages stay fast. PNGs stay PNG to keep transparency.
async function shrink(file) {
  const originalExt = (file.name.match(/\.([a-z0-9]+)$/i)?.[1] || 'jpg').toLowerCase();
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return { blob: file, ext: originalExt };
  const bitmap = await createImageBitmap(file);
  if (bitmap.width <= MAX_IMAGE_WIDTH && file.size < 1_500_000) return { blob: file, ext: originalExt };
  const scale = Math.min(1, MAX_IMAGE_WIDTH / bitmap.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const png = file.type === 'image/png';
  const blob = await new Promise(r => canvas.toBlob(r, png ? 'image/png' : 'image/jpeg', 0.85));
  return blob && blob.size < file.size ? { blob, ext: png ? 'png' : 'jpg' } : { blob: file, ext: originalExt };
}

// ---------- tabs and editor ----------
function renderTabs() {
  const tab = (id, label, extra = {}) => el('button', {
    type: 'button', role: 'tab', 'aria-selected': String(id === activeTab), ...extra,
    onclick: () => { activeTab = id; renderTabs(); renderEditor(); },
  }, label);
  $('#tabs').replaceChildren(
    tab('site', 'Site settings'),
    ...content.pages.map((p, i) => tab(i, p.navLabel || p.file)),
    el('button', { type: 'button', class: 'new-page', title: 'Add a page', onclick: addPage }, '+ Page'),
    tab('json', 'JSON / AI', { class: 'json-tab' }));
}

function addPage() {
  const taken = new Set(content.pages.map(p => p.file));
  let n = 1;
  while (taken.has(`new-page${n > 1 ? '-' + n : ''}.html`)) n++;
  const file = `new-page${n > 1 ? '-' + n : ''}.html`;
  content.pages.push({
    file, navLabel: 'New page', metaTitle: `New page | ${content.site.name}`, metaDescription: '',
    sections: [{ type: 'intro', eyebrow: '', heading: 'New page', lede: '' }],
  });
  activeTab = content.pages.length - 1;
  renderTabs(); renderEditor(); changed();
  setStatus('Page added. Give it a file name and menu label, then add sections.');
}

function renderEditor() {
  const editor = $('#editor');
  if (activeTab === 'json') editor.replaceChildren(...jsonPanel());
  else if (activeTab === 'site') editor.replaceChildren(el('h2', {}, 'Site settings'), ...objectFields(content.site, SCHEMA.properties.site));
  else {
    const page = content.pages[activeTab];
    const pageSchema = SCHEMA.$defs.page;
    editor.replaceChildren(
      el('div', { class: 'page-head' }, el('h2', {}, page.navLabel || page.file),
        activeTab === 0 ? el('small', {}, 'Home page') : el('button', { type: 'button', class: 'danger', onclick: () => {
          if (!confirm(`Remove the page “${page.navLabel || page.file}”? Links to it from other pages are not removed.`)) return;
          content.pages.splice(activeTab, 1);
          activeTab = 0; renderTabs(); renderEditor(); changed();
        } }, 'Remove page')),
      el('fieldset', { class: 'group' }, el('legend', {}, 'Page settings'), objectFields(page, pageSchema, ['sections'])),
      field(page, 'sections', pageSchema.properties.sections));
    editor.addEventListener('input', onPageLabelInput);
  }
  editor.scrollTop = 0;
  schedulePreview();
}
function onPageLabelInput(e) {
  if (typeof activeTab === 'number' && e.target.closest('fieldset.group') && !e.target.closest('.list')) {
    const btn = $('#tabs').children[activeTab + 1];
    if (btn) btn.textContent = content.pages[activeTab].navLabel || content.pages[activeTab].file;
  }
}

// ---------- JSON / AI ----------
let instructions = '';
function jsonPanel() {
  const text = el('textarea', { class: 'json', spellcheck: 'false', 'aria-label': 'Site content as JSON' });
  text.value = JSON.stringify(content, null, 2);
  const problems = el('div', { class: 'problems', role: 'alert' });
  const current = validate(content, SCHEMA);
  if (current.length) problems.append(el('p', {}, 'The current content has these problems:'), el('ul', {}, current.slice(0, 50).map(e => el('li', {}, e))));
  const copy = async (what, button) => {
    try {
      if (what === 'ai' && !instructions) instructions = await (await fetch('ai-instructions.md', { cache: 'no-cache' })).text();
      const json = JSON.stringify(content, null, 2);
      await navigator.clipboard.writeText(what === 'ai' ? `${instructions.trim()}\n\n(write your request here)\n\nThe current site.json:\n\n\`\`\`json\n${json}\n\`\`\`\n` : json);
      const old = button.textContent;
      button.textContent = 'Copied ✓';
      setTimeout(() => { button.textContent = old; }, 1800);
    } catch { setStatus('Copying was blocked by the browser. Select the text in the box and copy it instead.', 'error'); }
  };
  const apply = () => {
    problems.replaceChildren();
    let next;
    try { next = JSON.parse(text.value.trim().replace(/^```(?:json)?\s*|\s*```$/g, '')); }
    catch (err) { problems.replaceChildren(el('p', {}, `This is not valid JSON: ${err.message}`)); return; }
    const errors = validate(next, SCHEMA);
    const known = new Set([...assets.map(a => a.path), ...uploads.keys()]);
    const missing = [];
    JSON.stringify(next, (k, v) => { if (v && typeof v === 'object' && typeof v.src === 'string' && v.src && !known.has(v.src)) missing.push(v.src); return v; });
    errors.push(...[...new Set(missing)].map(src => `Image not found on the site: ${src}. Upload it from an image field first, or use an existing image.`));
    if (errors.length) {
      problems.replaceChildren(el('p', {}, `Not applied: ${errors.length} problem${errors.length > 1 ? 's' : ''}. You can send this list back to the AI to fix:`), el('ul', {}, errors.slice(0, 50).map(e => el('li', {}, e))));
      return;
    }
    content = next;
    if (typeof activeTab === 'number' && !content.pages[activeTab]) activeTab = 0;
    renderTabs(); changed();
    problems.replaceChildren(el('p', { class: 'ok' }, 'Applied. Check the preview and the other tabs, then press “Publish changes”. Nothing is live until you publish.'));
  };
  return [
    el('h2', {}, 'JSON / AI'),
    el('p', {}, 'The whole site — every page, section and piece of text — is this one JSON file. You can hand it to an AI assistant (ChatGPT, Claude, Gemini…) to make larger changes, such as adding a page, rewriting a section or reordering the home page.'),
    el('ol', { class: 'steps' },
      el('li', {}, 'Press “Copy for AI”. It copies instructions for the AI plus the current JSON.'),
      el('li', {}, 'Paste it into the AI chat and replace “(write your request here)” with what you want changed.'),
      el('li', {}, 'Copy the JSON the AI gives back, paste it into the box below and press “Check and apply”.'),
      el('li', {}, 'Review the preview, then press “Publish changes”.')),
    el('div', { class: 'json-actions' },
      el('button', { type: 'button', class: 'primary', onclick: e => copy('ai', e.target) }, 'Copy for AI'),
      el('button', { type: 'button', onclick: e => copy('json', e.target) }, 'Copy JSON only'),
      el('button', { type: 'button', onclick: () => { text.value = JSON.stringify(content, null, 2); problems.replaceChildren(); } }, 'Reset box to current content')),
    text,
    el('div', { class: 'json-actions' }, el('button', { type: 'button', class: 'primary', onclick: apply }, 'Check and apply')),
    problems,
  ];
}

// ---------- preview ----------
let previewTimer;
function schedulePreview() {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(drawPreview, 250);
}
function drawPreview() {
  if (!content || $('#preview-pane').hidden) return;
  let html;
  try {
    const page = content.pages[typeof activeTab === 'number' ? activeTab : 0];
    html = renderSite(content)[page.file];
  } catch (err) {
    html = `<p style="font:16px system-ui;padding:24px">The preview cannot be drawn yet: ${String(err.message).replace(/</g, '&lt;')}</p>`;
  }
  for (const [path, upload] of uploads) html = html.split(`"${path}"`).join(`"${upload.dataUrl}"`);
  html = html.replace('<head>', `<head><base href="${new URL('../', location.href).href}">`);
  const frame = $('#preview');
  const y = frame.contentWindow?.scrollY || 0;
  frame.onload = () => frame.contentWindow.scrollTo(0, y);
  frame.srcdoc = html;
}

// ---------- status ----------
function changed() { updateDirty(); schedulePreview(); }
const isDirty = () => Boolean(content) && JSON.stringify(content) !== JSON.stringify(JSON.parse(savedJson));
function updateDirty() {
  const dirty = isDirty();
  $('#publish').disabled = !dirty;
  $('#discard').disabled = !dirty;
  $('#dirty').hidden = !dirty;
}
function setStatus(message, kind = '') {
  const s = $('#status');
  s.textContent = message;
  s.dataset.kind = kind;
}
function showProblems(problems, intro) {
  setStatus(`${intro} ${problems.slice(0, 3).join(' ')}${problems.length > 3 ? ` (and ${problems.length - 3} more: see the JSON / AI tab)` : ''}`, 'error');
}

// ---------- wiring ----------
function showApp() {
  $('#login').hidden = true;
  $('#app').hidden = false;
  $('#repo-label').textContent = `${settings().repo} · ${settings().branch}`;
  load().catch(err => {
    setStatus(err.message, 'error');
    if (err.status === 401) signOut(`Your token was rejected (${err.message}). Please sign in again.`);
  });
}

function signOut(message = '') {
  localStorage.removeItem('cms.token');
  content = null;
  $('#app').hidden = true;
  $('#login').hidden = false;
  $('#login-error').textContent = message;
}

$('#login-form').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target;
  localStorage.setItem('cms.token', form.token.value.trim());
  localStorage.setItem('cms.repo', form.repo.value.trim() || DEFAULTS.repo);
  localStorage.setItem('cms.branch', form.branch.value.trim() || DEFAULTS.branch);
  $('#login-error').textContent = '';
  try {
    await headCommit();
    form.token.value = '';
    showApp();
  } catch (err) {
    localStorage.removeItem('cms.token');
    $('#login-error').textContent = err.status === 401 ? 'That token was not accepted. Check it was copied in full and has not expired.'
      : err.status === 404 ? `Could not find ${settings().repo} (branch ${settings().branch}). Check the names, and that the token can access this repository.`
      : err.message;
  }
});

$('#publish').addEventListener('click', publish);
$('#discard').addEventListener('click', () => {
  if (!confirm('Discard all unpublished changes?')) return;
  content = JSON.parse(savedJson);
  uploads.clear();
  if (typeof activeTab === 'number' && !content.pages[activeTab]) activeTab = 0;
  renderTabs(); renderEditor(); updateDirty();
  setStatus('Changes discarded.');
});
$('#reload').addEventListener('click', () => {
  if (isDirty() && !confirm('Reloading discards your unpublished changes. Continue?')) return;
  load().catch(err => setStatus(err.message, 'error'));
});
$('#sign-out').addEventListener('click', () => {
  if (isDirty() && !confirm('You have unpublished changes. Sign out anyway?')) return;
  signOut();
});
$('#toggle-preview').addEventListener('click', e => {
  const pane = $('#preview-pane');
  pane.hidden = !pane.hidden;
  e.target.setAttribute('aria-pressed', String(!pane.hidden));
  document.body.classList.toggle('no-preview', pane.hidden);
  drawPreview();
});
window.addEventListener('beforeunload', e => { if (isDirty()) { e.preventDefault(); e.returnValue = ''; } });

const s = settings();
$('#login-form').repo.value = s.repo;
$('#login-form').branch.value = s.branch;
if (s.token) showApp();
