import { renderSite } from './render.js';

// ---------- configuration ----------
const DEFAULTS = { repo: 'MjakaMwise/Felix-Malombe-Portfolios', branch: 'main' };
const CONTENT_PATH = 'content/site.json';
const SITE_DIR = 'Felix-Portfolio';
const UPLOAD_DIR = 'assets/uploads';
const IMAGE_RE = /\.(png|jpe?g|gif|webp|svg|avif)$/i;
const MAX_IMAGE_WIDTH = 1800;

// ---------- content schema: what the editor shows ----------
const text = (key, label, help) => ({ key, label, type: 'text', help });
const area = (key, label, help) => ({ key, label, type: 'textarea', help });
const url = (key, label, help) => ({ key, label, type: 'url', help });
const image = (key = 'image', label = 'Image') => ({ key, label, type: 'image' });
const group = (key, label, fields) => ({ key, label, type: 'group', fields });
const list = (key, label, itemLabel, summary, fields, blank) => ({ key, label, type: 'list', itemLabel, summary, fields, blank });
const strings = (key, label, itemLabel) => ({ key, label, type: 'strings', itemLabel });
const linkFields = [text('linkLabel', 'Link text'), url('linkUrl', 'Link URL', 'Leave empty for no link.')];
const meta = [text('metaTitle', 'Browser tab title'), area('metaDescription', 'Search engine description')];
const intro = [text('eyebrow', 'Small label above heading'), text('heading', 'Heading'), area('lede', 'Introduction')];

const SCHEMA = [
  { id: 'site', label: 'Site settings', preview: 'index.html', fields: [
    text('name', 'Name'),
    text('brandSubtitle', 'Logo subtitle'),
    text('tagline', 'Footer tagline'),
    text('bookButton', 'Header button text'),
    text('email', 'Email address', 'Used for every “Email Felix” link and the contact form.'),
    url('linkedin', 'LinkedIn URL', 'Leave empty to hide.'),
    url('newsletter', 'Newsletter URL', 'Leave empty to hide.'),
    text('xHandle', 'X (Twitter) handle', 'Without the @. Leave empty to hide.'),
    url('shareImage', 'Social share image URL', 'Full web address of the picture shown when a page is shared on social media.'),
    text('copyright', 'Copyright line'),
  ] },
  { id: 'home', label: 'Home', preview: 'index.html', fields: [
    ...meta,
    group('', 'Hero', [text('heroTitle', 'Heading'), text('heroText', 'Subheading'), image('portrait', 'Portrait')]),
    group('', 'Areas of focus', [
      text('focusHeading', 'Section heading'),
      list('focusAreas', 'Focus areas', 'focus area', 'label', [
        text('label', 'Button label'), text('title', 'Title'), area('text', 'Description'), image('image', 'Photo'), text('caption', 'Photo caption'),
      ], { label: 'New area', title: '', text: '', image: { src: '', alt: '' }, caption: '' }),
    ]),
    group('trackRecord', 'Track record', [
      text('eyebrow', 'Small label'), text('heading', 'Heading'),
      list('cards', 'Cards', 'card', 'title', [text('title', 'Title'), area('text', 'Text'), image('image', 'Photo')],
        { title: 'New card', text: '', image: { src: '', alt: '' } }),
    ]),
    group('partnerships', 'Partnerships', [
      text('eyebrow', 'Small label'), text('heading', 'Heading'), area('lede', 'Introduction'),
      list('cards', 'Cards', 'card', 'title', [text('title', 'Title'), area('text', 'Text')], { title: 'New card', text: '' }),
    ]),
    group('closing', 'Closing call to action', [
      text('eyebrow', 'Small label'), text('heading', 'Heading'), area('lede', 'Text'),
      text('primaryButton', 'Button text'), text('secondaryLink', 'Secondary link text'), image('image', 'Photo'),
    ]),
  ] },
  { id: 'profile', label: 'Profile', preview: 'profile.html', fields: [
    ...meta, ...intro,
    group('overview', 'Overview', [text('heading', 'Heading'), area('text', 'Text')]),
    group('leadership', 'Leadership CV', [
      text('heading', 'Heading'),
      list('roles', 'Roles (also used in the printable CV)', 'role', 'organisation',
        [text('organisation', 'Organisation'), text('role', 'Role'), text('dates', 'Dates', 'For example “Aug 2025 – Present”.')],
        { organisation: 'New organisation', role: '', dates: '' }),
    ]),
    group('portfolio', 'Portfolio', [
      text('heading', 'Heading'),
      list('cards', 'Cards', 'card', 'title', [text('title', 'Title'), area('text', 'Text'), ...linkFields],
        { title: 'New card', text: '', linkLabel: '', linkUrl: '' }),
    ]),
    group('publicVoice', 'Public voice', [
      text('heading', 'Heading'),
      list('cards', 'Cards', 'card', 'title', [text('title', 'Title'), area('text', 'Text'), ...linkFields],
        { title: 'New card', text: '', linkLabel: '', linkUrl: '' }),
      list('features', 'Featured links', 'featured link', 'title',
        [text('title', 'Title'), area('text', 'Text'), strings('list', 'Bullet points', 'bullet point'), ...linkFields],
        { title: 'New feature', text: '', list: [], linkLabel: '', linkUrl: '' }),
    ]),
    group('recognition', 'Recognition', [
      text('heading', 'Heading'),
      list('items', 'Awards and recognition', 'item', 'title',
        [text('title', 'Title'), text('text', 'Detail'), ...linkFields, text('tag', 'Tag on the right', 'For example “Award”. Optional.')],
        { title: 'New recognition', text: '', linkLabel: '', linkUrl: '', tag: '' }),
    ]),
    group('credentials', 'Credentials', [
      text('heading', 'Heading'),
      list('items', 'Credentials (also used in the printable CV)', 'credential', 'institution',
        [text('institution', 'Institution'), text('qualification', 'Qualification')],
        { institution: 'New institution', qualification: '' }),
    ]),
  ] },
  { id: 'engage', label: 'Engage', preview: 'engage.html', fields: [
    ...meta, ...intro,
    list('services', 'Services (each also appears in the contact form)', 'service', 'title',
      [text('title', 'Title'), area('text', 'Description'), text('price', 'Starting price', 'For example “USD 500 / session”. Leave empty to hide.'), text('details', 'Small print')],
      { title: 'New service', text: '', price: '', details: '' }),
    area('note', 'Note under services'),
    group('closing', 'Closing call to action', [text('eyebrow', 'Small label'), text('heading', 'Heading'), text('button', 'Button text')]),
  ] },
  { id: 'contact', label: 'Contact', preview: 'contact.html', fields: [
    ...meta, ...intro,
    text('detailsHeading', 'Contact details heading'),
    text('formHeading', 'Form heading'),
    strings('otherEnquiryTypes', 'Extra enquiry types (listed after the services)', 'enquiry type'),
    text('briefHelp', 'Help text under the message box'),
  ] },
];

// ---------- state ----------
const $ = sel => document.querySelector(sel);
const settings = () => ({
  token: localStorage.getItem('cms.token') || '',
  repo: localStorage.getItem('cms.repo') || DEFAULTS.repo,
  branch: localStorage.getItem('cms.branch') || DEFAULTS.branch,
});
let content = null;      // the content being edited
let savedJson = '';      // content as last loaded or published
let baseCommit = '';     // commit the content was loaded from
let contentBlobSha = ''; // blob sha of content/site.json at baseCommit
let assets = [];         // [{ path, url }] images already in the repo, path relative to the site
const uploads = new Map(); // path -> { base64, dataUrl }
let activeTab = 'home';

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
  const found = [];
  for (const item of items) {
    if (item.type === 'file' && IMAGE_RE.test(item.name)) found.push({ path: `${dir}/${item.name}`, url: item.download_url });
  }
  return found;
}

// ---------- loading ----------
async function load() {
  setStatus('Loading content from GitHub…');
  baseCommit = await headCommit();
  const file = await fetchContentAt(baseCommit);
  contentBlobSha = file.sha;
  savedJson = file.json;
  content = JSON.parse(file.json);
  assets = [...await listImages('assets', baseCommit), ...await listImages(UPLOAD_DIR, baseCommit)]
    .filter(a => a.path !== 'assets/mark.svg');
  uploads.clear();
  renderTabs();
  renderEditor();
  updateDirty();
  setStatus(`Loaded the latest content from ${settings().branch}.`);
}

// ---------- publishing ----------
async function publish() {
  const message = $('#commit-message').value.trim() || 'Update site content';
  const button = $('#publish');
  button.disabled = true;
  setStatus('Publishing…');
  try {
    const head = await headCommit();
    if (head !== baseCommit) {
      const latest = await fetchContentAt(head);
      if (latest.sha !== contentBlobSha) {
        throw new Error('Someone else changed the content since you opened it. Copy anything you need, then press “Reload” to get the latest version.');
      }
    }
    const headInfo = await gh(`/git/commits/${head}`);
    const json = JSON.stringify(content, null, 2) + '\n';
    const tree = [{ path: CONTENT_PATH, mode: '100644', type: 'blob', content: json }];
    for (const [file, html] of Object.entries(renderSite(content))) {
      tree.push({ path: `${SITE_DIR}/${file}`, mode: '100644', type: 'blob', content: html });
    }
    const used = JSON.stringify(content);
    for (const [path, upload] of uploads) {
      if (!used.includes(`"${path}"`)) continue; // uploaded, then removed again before publishing
      setStatus(`Uploading ${path.split('/').pop()}…`);
      const blob = await gh('/git/blobs', { method: 'POST', body: JSON.stringify({ content: upload.base64, encoding: 'base64' }) });
      tree.push({ path: `${SITE_DIR}/${path}`, mode: '100644', type: 'blob', sha: blob.sha });
    }
    const newTree = await gh('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: headInfo.tree.sha, tree }) });
    const commit = await gh('/git/commits', { method: 'POST', body: JSON.stringify({ message, tree: newTree.sha, parents: [head] }) });
    await gh(`/git/refs/heads/${encodeURIComponent(settings().branch)}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha }) });

    baseCommit = commit.sha;
    const fresh = await fetchContentAt(commit.sha);
    contentBlobSha = fresh.sha;
    savedJson = json;
    for (const [path, upload] of uploads) assets.push({ path, url: upload.dataUrl });
    uploads.clear();
    $('#commit-message').value = '';
    updateDirty();
    setStatus('Published. The live site updates as soon as the server picks up the new commit.', 'ok');
  } catch (err) {
    setStatus(err.status === 403 || err.status === 404
      ? `${err.message}. Check that your token has “Contents: Read and write” access to ${settings().repo}.`
      : err.message, 'error');
  } finally {
    updateDirty();
  }
}

// ---------- editor UI ----------
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'class') node.className = v;
    else if (v !== false && v != null) node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...children.flat().filter(c => c != null && c !== false));
  return node;
}

let fieldId = 0;
function renderFields(obj, fields) {
  return fields.map(f => renderField(obj, f));
}

function renderField(obj, f) {
  if (f.type === 'group') {
    const target = f.key ? obj[f.key] : obj;
    return el('fieldset', { class: 'group' }, el('legend', {}, f.label), renderFields(target, f.fields));
  }
  if (f.type === 'list') return renderList(obj, f);
  if (f.type === 'strings') return renderStrings(obj, f);
  if (f.type === 'image') return renderImage(obj, f);

  const id = `f${++fieldId}`;
  const attrs = { id, value: obj[f.key] ?? '', oninput: e => { obj[f.key] = e.target.value; changed(); } };
  const input = f.type === 'textarea'
    ? el('textarea', { ...attrs, rows: 3 })
    : el('input', { ...attrs, type: f.type === 'url' ? 'url' : 'text', placeholder: f.type === 'url' ? 'https://…' : null });
  if (f.type === 'textarea') input.value = obj[f.key] ?? '';
  return el('div', { class: 'field' }, el('label', { for: id }, f.label), input, f.help ? el('small', {}, f.help) : null);
}

function renderList(obj, f) {
  if (!Array.isArray(obj[f.key])) obj[f.key] = [];
  const items = obj[f.key];
  const wrap = el('div', { class: 'list' });
  const draw = (openIndex = -1) => {
    wrap.replaceChildren(
      el('div', { class: 'list-head' }, el('h3', {}, f.label), el('span', { class: 'count' }, `${items.length}`)),
      ...items.map((item, i) => {
        const details = el('details', { class: 'item', open: i === openIndex },
          el('summary', {},
            el('span', { class: 'item-title' }, item[f.summary] || `Untitled ${f.itemLabel}`),
            el('span', { class: 'item-actions' },
              el('button', { type: 'button', title: 'Move up', 'aria-label': `Move ${f.itemLabel} up`, disabled: i === 0, onclick: e => { e.preventDefault(); move(items, i, i - 1); draw(i - 1); changed(); } }, '↑'),
              el('button', { type: 'button', title: 'Move down', 'aria-label': `Move ${f.itemLabel} down`, disabled: i === items.length - 1, onclick: e => { e.preventDefault(); move(items, i, i + 1); draw(i + 1); changed(); } }, '↓'),
              el('button', { type: 'button', class: 'danger', onclick: e => {
                e.preventDefault();
                if (!confirm(`Remove “${item[f.summary] || f.itemLabel}”?`)) return;
                items.splice(i, 1); draw(); changed();
              } }, 'Remove'))),
          el('div', { class: 'item-body' }, renderFields(item, f.fields)));
        details.addEventListener('input', () => {
          details.querySelector('.item-title').textContent = item[f.summary] || `Untitled ${f.itemLabel}`;
        });
        return details;
      }),
      el('button', { type: 'button', class: 'add', onclick: () => { items.push(structuredClone(f.blank)); draw(items.length - 1); changed(); } }, `+ Add ${f.itemLabel}`));
  };
  draw();
  return wrap;
}
const move = (arr, from, to) => arr.splice(to, 0, arr.splice(from, 1)[0]);

function renderStrings(obj, f) {
  if (!Array.isArray(obj[f.key])) obj[f.key] = [];
  const items = obj[f.key];
  const wrap = el('div', { class: 'list strings' });
  const draw = () => wrap.replaceChildren(
    el('div', { class: 'list-head' }, el('h3', {}, f.label)),
    ...items.map((value, i) => el('div', { class: 'string-row' },
      el('input', { type: 'text', value, 'aria-label': `${f.itemLabel} ${i + 1}`, oninput: e => { items[i] = e.target.value; changed(); } }),
      el('button', { type: 'button', title: 'Move up', 'aria-label': 'Move up', disabled: i === 0, onclick: () => { move(items, i, i - 1); draw(); changed(); } }, '↑'),
      el('button', { type: 'button', class: 'danger', onclick: () => { items.splice(i, 1); draw(); changed(); } }, 'Remove'))),
    el('button', { type: 'button', class: 'add', onclick: () => { items.push(''); draw(); changed(); wrap.querySelector('.string-row:last-of-type input')?.focus(); } }, `+ Add ${f.itemLabel}`));
  draw();
  return wrap;
}

function imageUrl(path) {
  if (!path) return '';
  if (uploads.has(path)) return uploads.get(path).dataUrl;
  return new URL(`../${path}`, location.href).href;
}

function renderImage(obj, f) {
  if (!obj[f.key] || typeof obj[f.key] !== 'object') obj[f.key] = { src: '', alt: '' };
  const value = obj[f.key];
  const id = `f${++fieldId}`;
  const preview = el('img', { alt: '', class: 'thumb' });
  const select = el('select', { id });
  const fileInput = el('input', { type: 'file', accept: 'image/*', hidden: true });

  const refresh = () => {
    const options = [...assets.map(a => a.path), ...uploads.keys()];
    if (value.src && !options.includes(value.src)) options.unshift(value.src);
    select.replaceChildren(el('option', { value: '' }, '— No image —'), ...[...new Set(options)].map(p => el('option', { value: p, selected: p === value.src }, p.replace(/^assets\//, ''))));
    preview.src = imageUrl(value.src);
    preview.hidden = !value.src;
    preview.onerror = () => { const a = assets.find(x => x.path === value.src); if (a && preview.src !== a.url) preview.src = a.url; };
  };
  select.addEventListener('change', () => { value.src = select.value; refresh(); changed(); });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;
    setStatus(`Preparing ${file.name}…`);
    try {
      const path = await stageUpload(file);
      value.src = path;
      if (!value.alt) value.alt = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
      altInput.value = value.alt;
      document.dispatchEvent(new Event('assets-changed'));
      changed();
      setStatus(`${file.name} is ready. It will be uploaded when you publish.`);
    } catch (err) { setStatus(err.message, 'error'); }
    fileInput.value = '';
  });
  const onAssets = () => select.isConnected ? refresh() : document.removeEventListener('assets-changed', onAssets);
  document.addEventListener('assets-changed', onAssets);
  const altInput = el('input', { type: 'text', value: value.alt || '', 'aria-label': `${f.label} description`, placeholder: 'Describe the picture for screen readers', oninput: e => { value.alt = e.target.value; changed(); } });
  refresh();
  return el('div', { class: 'field image-field' },
    el('label', { for: id }, f.label),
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

function renderTabs() {
  $('#tabs').replaceChildren(...SCHEMA.map(page => el('button', {
    type: 'button', role: 'tab', 'aria-selected': String(page.id === activeTab),
    onclick: () => { activeTab = page.id; renderTabs(); renderEditor(); },
  }, page.label)));
}

function renderEditor() {
  const page = SCHEMA.find(p => p.id === activeTab);
  $('#editor').replaceChildren(el('h2', {}, page.label), ...renderFields(content[page.id], page.fields));
  $('#editor').scrollTop = 0;
  schedulePreview();
}

// ---------- preview ----------
let previewTimer;
function schedulePreview() {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(drawPreview, 250);
}
function drawPreview() {
  if (!content || $('#preview-pane').hidden) return;
  const page = SCHEMA.find(p => p.id === activeTab).preview;
  let html = renderSite(content)[page];
  for (const [path, upload] of uploads) html = html.split(`"${path}"`).join(`"${upload.dataUrl}"`);
  const base = new URL('../', location.href).href;
  html = html.replace('<head>', `<head><base href="${base}">`);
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
  renderEditor();
  updateDirty();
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
