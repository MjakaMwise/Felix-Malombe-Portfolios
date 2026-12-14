// Checks site content against site.schema.json and returns readable error messages.
// Supports the parts of JSON Schema the site's schema uses, plus a few checks a schema cannot express.

export function resolve(schema, root) {
  let s = schema;
  while (s && s.$ref) {
    const target = s.$ref.replace(/^#\//, '').split('/').reduce((o, k) => o?.[k], root);
    if (!target) throw new Error(`Schema reference not found: ${s.$ref}`);
    const { $ref, ...rest } = s;
    s = { ...target, ...rest };
  }
  return s;
}

// For a oneOf whose options each have a "type" const, the option matching value.type.
export function pickOption(schema, value, root) {
  const options = schema.oneOf.map(o => resolve(o, root));
  return { options, match: options.find(o => o.properties?.type?.const === value?.type) };
}

const typeOf = v => Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v;
const where = path => path || 'the file';

function check(value, schema, root, path, errors) {
  const s = resolve(schema, root);
  if (s.oneOf) {
    const { options, match } = pickOption(s, value, root);
    if (!match) {
      const kinds = options.map(o => `"${o.properties.type.const}"`).join(', ');
      errors.push(`${where(path)}: "type" must be one of ${kinds}${value?.type ? `, not "${value.type}"` : ''}.`);
      return;
    }
    return check(value, match, root, path, errors);
  }
  if ('const' in s) {
    if (value !== s.const) errors.push(`${where(path)} must be "${s.const}".`);
    return;
  }
  const want = s.type;
  if (want && typeOf(value) !== want) {
    errors.push(`${where(path)} should be ${want === 'array' ? 'a list' : want === 'object' ? 'an object' : `a ${want}`}, but is ${typeOf(value)}.`);
    return;
  }
  if (want === 'string') {
    if (s.minLength && value.length < s.minLength) errors.push(`${where(path)} must not be empty.`);
    if (s.pattern && !new RegExp(s.pattern).test(value)) errors.push(`${where(path)} has an invalid value "${value}".${s.description ? ' ' + s.description : ''}`);
    if (s.enum && !s.enum.includes(value)) errors.push(`${where(path)} must be one of ${s.enum.map(x => `"${x}"`).join(', ')}.`);
    if (s.format === 'uri' && value && !/^https?:\/\/\S+$/.test(value)) errors.push(`${where(path)} must be a full web address starting with https://.`);
  }
  if (want === 'array') {
    if (s.minItems && value.length < s.minItems) errors.push(`${where(path)} needs at least ${s.minItems} item${s.minItems > 1 ? 's' : ''}.`);
    value.forEach((item, i) => check(item, s.items, root, `${path}[${i}]`, errors));
  }
  if (want === 'object') {
    const props = s.properties || {};
    for (const key of s.required || []) {
      if (!(key in value)) errors.push(`${where(path)} is missing "${key}".`);
    }
    for (const [key, v] of Object.entries(value)) {
      const sub = path ? `${path}.${key}` : key;
      if (props[key]) check(v, props[key], root, sub, errors);
      else if (s.additionalProperties === false) errors.push(`${sub} is not a known field.`);
    }
  }
}

export function validate(content, schema) {
  const errors = [];
  check(content, schema, schema, '', errors);
  if (errors.length || !Array.isArray(content?.pages)) return errors;

  // Rules a schema cannot express.
  const files = content.pages.map(p => p.file);
  if (files[0] !== 'index.html') errors.push('pages[0] must be the home page, with "file": "index.html".');
  files.forEach((f, i) => {
    if (files.indexOf(f) !== i) errors.push(`pages[${i}].file: “${f}” is used by more than one page.`);
    if (f === 'leadership-cv.html') errors.push(`pages[${i}].file: “leadership-cv.html” is reserved for the printable CV.`);
  });
  const ids = new Map();
  content.pages.forEach((page, p) => page.sections.forEach((sec, i) => {
    const list = sec.type === 'tabs' ? sec.tabs.map((t, j) => [t.id, `pages[${p}].sections[${i}].tabs[${j}].id`]) : sec.id ? [[sec.id, `pages[${p}].sections[${i}].id`]] : [];
    for (const [id, at] of list) {
      const key = `${page.file}#${id}`;
      if (ids.has(key)) errors.push(`${at}: the id “${id}” is already used on ${page.file} (${ids.get(key)}).`);
      else ids.set(key, at);
    }
    if (sec.type === 'hero' && i !== 0) errors.push(`pages[${p}].sections[${i}]: a hero section must be the first section of its page.`);
  }));
  // Links to pages of this site must point at pages that exist.
  const pages = new Set([...files, 'leadership-cv.html']);
  if (!pages.has('contact.html')) errors.push('The site needs a contact.html page: the header button on every page and each “Enquire” link go there.');
  const walk = (value, path) => {
    if (Array.isArray(value)) return value.forEach((v, i) => walk(v, `${path}[${i}]`));
    if (!value || typeof value !== 'object') return;
    for (const [k, v] of Object.entries(value)) {
      const page = typeof v === 'string' && (k === 'url' || k === 'linkUrl') ? v.match(/^([a-z0-9-]+\.html)(?:[?#].*)?$/)?.[1] : null;
      if (page && !pages.has(page)) errors.push(`${path}.${k}: links to “${page}”, which is not a page of the site.`);
      else walk(v, `${path}.${k}`);
    }
  };
  walk(content.pages, 'pages');
  const tabIds = new Set(content.pages.flatMap(pg => pg.sections.filter(s => s.type === 'tabs').flatMap(s => s.tabs.map(t => t.id))));
  (content.site.cv?.sections || []).forEach((c, i) => {
    if (!tabIds.has(c.tab)) errors.push(`site.cv.sections[${i}].tab: there is no tab with the id “${c.tab}”.`);
  });
  return errors;
}

// Every image path the content uses, for checking the files exist.
export function imagePaths(content) {
  const found = new Set();
  JSON.stringify(content, (key, value) => {
    if (value && typeof value === 'object' && typeof value.src === 'string' && value.src) found.add(value.src);
    return value;
  });
  return [...found];
}
