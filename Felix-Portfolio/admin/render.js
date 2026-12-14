// Turns content/site.json into the site's HTML pages.
// Used by build.js (Node) and by the admin panel (browser), so both produce identical files.

const esc = (value = '') => String(value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const has = value => typeof value === 'string' && value.trim() !== '';
const handle = x => (x || '').replace(/^@/, '');

const link = (label, url) => has(url) ? `<a href="${esc(url)}">${esc(label || url)} ↗</a>` : '';
const withLink = (text, x, sep = ' ') => [esc(text), link(x.linkLabel, x.linkUrl)].filter(Boolean).join(sep);

const eyebrow = s => has(s.eyebrow) ? `<p class="eyebrow">${esc(s.eyebrow)}</p>` : '';
const lede = text => has(text) ? `<p class="lede">${esc(text)}</p>` : '';

const photo = (img, caption, cls = '') => img && has(img.src)
  ? `<figure class="context-photo${cls}"><img src="${esc(img.src)}" alt="${esc(img.alt)}" loading="lazy" width="752" height="423">${has(caption) ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`
  : '';

const button = b => `<a class="${b.style === 'pill' ? 'pill' : 'text-link'}" href="${esc(b.url)}"${has(b.download) ? ` download="${esc(b.download)}"` : ''}>${esc(b.label)}${has(b.download) ? '' : ' ↗'}</a>`;
const buttons = list => (list || []).length ? `<div class="engagement-actions">${list.map(button).join('')}</div>` : '';

const card = x => has(x.image?.src)
  ? `<article class="card illustrated-card">${photo(x.image)}<div><h3>${esc(x.title)}</h3><p>${withLink(x.text, x)}</p></div></article>`
  : `<article class="card"><h3>${esc(x.title)}</h3><p>${withLink(x.text, x)}</p></article>`;
const cardGrid = cards => `<div class="grid">${(cards || []).map(card).join('')}</div>`;

const row = x => `<article class="row"><div><h3>${esc(x.title)}</h3><p>${withLink(x.text, x, ' · ')}</p></div><span>${esc(x.tag)}</span></article>`;
const rows = items => (items || []).map(row).join('');

const features = items => `<div class="media-links">${(items || []).map(f => {
  const bullets = (f.list || []).filter(has);
  return `<article><h3>${esc(f.title)}</h3><p>${esc(f.text)}</p>${bullets.length ? `<ul>${bullets.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}${link(f.linkLabel, f.linkUrl)}</article>`;
}).join('')}</div>`;

// A section as a band across the page: plain, or tinted, and a full-screen panel on pages that ask for it.
function band(sec, ctx, inner, extra = '') {
  const id = has(sec.id) ? ` id="${esc(sec.id)}"` : '';
  const panel = ctx.page.fullScreenSections ? ' home-panel' : '';
  return sec.tint
    ? `<section class="tint${panel}"${id}><div class="shell section${extra}">${inner}</div></section>`
    : `<section class="shell section${extra}${panel}"${id}>${inner}</section>`;
}

const sections = {
  hero(sec, ctx) {
    const next = ctx.page.sections[ctx.index + 1];
    const target = next ? (has(next.id) ? next.id : `section-${ctx.index + 2}`) : '';
    return `
<section class="hero" aria-labelledby="hero-title"><div class="shell hero-inner">
<div class="hero-copy"><h1 id="hero-title">${esc(sec.title)}</h1><p>${esc(sec.text)}</p></div>
${has(sec.image?.src) ? `<figure class="portrait"><img src="${esc(sec.image.src)}" alt="${esc(sec.image.alt)}" fetchpriority="high"></figure>` : ''}
${target ? `<a class="hero-scroll" href="#${esc(target)}" aria-label="Scroll down to ${esc(next.heading || 'the next section')}"></a>` : ''}
</div></section>`;
  },
  intro: sec => `<div class="intro"><div class="shell">${eyebrow(sec)}<h1>${esc(sec.heading)}</h1>${lede(sec.lede)}</div></div>`,
  focus(sec, ctx) {
    const items = sec.items || [];
    const first = items[0] || {};
    const id = has(sec.id) ? sec.id : `section-${ctx.index + 1}`;
    const panel = ctx.page.fullScreenSections ? 'home-panel ' : '';
    return `
<section class="${panel}focus-panel" id="${esc(id)}" aria-labelledby="${esc(id)}-title">
<div class="shell section focus-areas" data-scene="0">
<div class="focus-content"><h2 id="${esc(id)}-title">${esc(sec.heading)}</h2>
<div class="switcher" aria-label="Explore ${esc(sec.heading)}">${items.map((a, i) => `<button type="button" data-slide="${i}" data-title="${esc(a.title)}" data-text="${esc(a.text)}" aria-pressed="${i === 0}">${esc(a.label)}</button>`).join('')}</div>
<div class="scene-copy" aria-live="polite"><h3>${esc(first.title)}</h3><p>${esc(first.text)}</p></div></div>
<div class="focus-photos">${items.map((a, i) => photo(a.image, a.caption, i === 0 ? ' is-active' : '')).join('')}</div>
</div></section>`;
  },
  cards: (sec, ctx) => band(sec, ctx, `${eyebrow(sec)}<h2>${esc(sec.heading)}</h2>${lede(sec.lede)}${cardGrid(sec.cards)}`),
  list: (sec, ctx) => band(sec, ctx, `${eyebrow(sec)}<h2>${esc(sec.heading)}</h2>${rows(sec.items)}`),
  text: (sec, ctx) => band(sec, ctx, `${eyebrow(sec)}<h2>${esc(sec.heading)}</h2>${lede(sec.text)}`),
  features: (sec, ctx) => band(sec, ctx, `<h2>${esc(sec.heading)}</h2>${features(sec.items)}`),
  services(sec, ctx) {
    const inner = `<div class="grid service-grid">${(sec.items || []).map(x => {
      const n = ctx.services.indexOf(x) + 1;
      return `<article class="card"><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p>${has(x.price) ? `<p class="price"><small>Starting from</small> ${esc(x.price)}</p>` : ''}${has(x.details) ? `<p>${esc(x.details)}</p>` : ''}<a class="text-link" href="contact.html?engagement=${n}">Enquire ↗</a></article>`;
    }).join('')}</div>${has(sec.note) ? `<p class="note">${esc(sec.note)}</p>` : ''}`;
    return band(sec, ctx, inner);
  },
  cta(sec, ctx) {
    const text = `${eyebrow(sec)}<h2>${esc(sec.heading)}</h2>${lede(sec.lede)}`;
    const inner = has(sec.image?.src)
      ? `<div>${text}${buttons(sec.buttons)}</div>${photo(sec.image)}`
      : `<div>${text}</div>${(sec.buttons || []).map(button).join('')}`;
    return band(sec, ctx, inner, ' closing');
  },
  contact(sec, ctx) {
    const s = ctx.site;
    const types = [...ctx.services.map(x => x.title), ...(sec.otherEnquiryTypes || []).filter(has)];
    const details = [
      `<a href="mailto:${esc(s.email)}">Email <span>${esc(s.email)} ↗</span></a>`,
      has(s.linkedin) ? `<a href="${esc(s.linkedin)}">LinkedIn <span>${esc(s.name)} ↗</span></a>` : '',
      has(s.newsletter) ? `<a href="${esc(s.newsletter)}">Newsletter <span>Lead &amp; Learn ↗</span></a>` : '',
      has(s.xHandle) ? `<a href="https://twitter.com/${esc(handle(s.xHandle))}">X <span>@${esc(handle(s.xHandle))} ↗</span></a>` : '',
    ].join('');
    return `
<section class="shell section contact"${has(sec.id) ? ` id="${esc(sec.id)}"` : ''}><div><p class="eyebrow">CONTACT DETAILS</p><h2>${esc(sec.detailsHeading)}</h2><div class="contact-links">${details}</div></div>
<form id="enquiry" data-email="${esc(s.email)}"><h2>${esc(sec.formHeading)}</h2><label for="type">Engagement type</label><select id="type" name="type" required><option value="">Choose an engagement</option>${types.map((t, i) => `<option value="${i + 1}">${esc(t)}</option>`).join('')}</select><label for="org">Organisation</label><input id="org" name="org" autocomplete="organization" required><label for="brief">What are you planning?</label><textarea id="brief" name="brief" rows="5" required aria-describedby="brief-help"></textarea><p id="brief-help">${esc(sec.briefHelp)}</p><button class="pill" type="submit">Open email draft ↗</button><p class="note">Opens your email app with the details filled in.${has(s.linkedin) ? ` You can also <a href="${esc(s.linkedin)}">message Felix on LinkedIn ↗</a>.` : ''}</p></form></section>`;
  },
  tabs: sec => `<nav class="shell jumps" aria-label="Page sections">${sec.tabs.map(t => `<a href="#${esc(t.id)}">${esc(t.label)}</a>`).join('')}</nav>`
    + sec.tabs.map(t => `<section class="shell section profile-block" id="${esc(t.id)}"><h2>${esc(t.heading)}</h2>${(t.blocks || []).map(block).join('')}</section>`).join(''),
};

function block(b) {
  switch (b.type) {
    case 'paragraph': return lede(b.text);
    case 'cards': return cardGrid(b.cards);
    case 'list': return rows(b.items);
    case 'features': return features(b.items);
    case 'buttons': return buttons(b.buttons);
    default: return '';
  }
}

function layout(c, page, main) {
  const s = c.site;
  const nav = c.pages.filter(p => has(p.navLabel))
    .map(p => `<a href="${esc(p.file)}"${p.file === page.file ? ' aria-current="page"' : ''}>${esc(p.navLabel)}</a>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(page.metaTitle)}</title><meta name="description" content="${esc(page.metaDescription)}"><meta property="og:title" content="${esc(page.metaTitle)}"><meta property="og:description" content="${esc(page.metaDescription)}">${has(s.shareImage) ? `<meta property="og:image" content="${esc(s.shareImage)}">` : ''}<meta property="og:type" content="website"><link rel="icon" href="assets/mark.svg" type="image/svg+xml"><link rel="stylesheet" href="assets/site.css"><script defer src="assets/site.js"></script></head><body><a class="skip" href="#main">Skip to content</a><header><div class="shell mast"><a class="brand" href="index.html" aria-label="${esc(s.name)}, home"><img src="assets/mark.svg" alt="" width="42" height="42"><span>${esc(s.name)}<small>${esc(s.brandSubtitle)}</small></span></a><button class="menu" aria-expanded="false" aria-controls="main-nav">Menu</button><nav id="main-nav" aria-label="Main navigation">${nav}</nav><a class="pill top-book" href="contact.html">${esc(s.bookButton)} <span aria-hidden="true">↗</span></a></div></header><main id="main">${main}</main><footer><div class="shell foot"><div><a class="brand" href="index.html"><img src="assets/mark.svg" alt="" width="42" height="42">${esc(s.name)}</a><p>${esc(s.tagline)}</p></div><nav aria-label="Footer navigation">${nav}</nav><div><a href="mailto:${esc(s.email)}">Email Felix ↗</a>${link('LinkedIn', s.linkedin)}${link('Lead & Learn', s.newsletter)}</div><small>${esc(s.copyright)}</small></div></footer></body></html>
`;
}

function page(c, pg, services) {
  const main = pg.sections.map((sec, index) => {
    const render = sections[sec.type];
    if (!render) return '';
    // Sections without an id get one from their position, so the hero's scroll button has somewhere to go.
    const s = has(sec.id) || ['hero', 'intro', 'tabs', 'focus', 'contact'].includes(sec.type) ? sec : { ...sec, id: `section-${index + 1}` };
    return render(s, { page: pg, index, site: c.site, services });
  }).join('\n');
  return layout(c, pg, main);
}

function cv(c) {
  const cvSettings = c.site.cv;
  const tabs = c.pages.flatMap(p => p.sections.filter(s => s.type === 'tabs').flatMap(s => s.tabs));
  const parts = (cvSettings?.sections || []).map(part => {
    const tab = tabs.find(t => t.id === part.tab);
    const items = (tab?.blocks || []).filter(b => b.type === 'list').flatMap(b => b.items);
    return `<section><h2>${esc(part.heading)}</h2>${items.map(x => `<article class="row"><div><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p></div><span>${esc(x.tag)}</span></article>`).join('')}</section>`;
  }).join('');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Leadership CV | ${esc(c.site.name)}</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 22px;color:#1c2c23}section{break-inside:avoid}article{margin:1rem 0}h3,p{margin:.3rem 0}article span{color:#46534c;font-size:.85rem}</style><main><h1>${esc(c.site.name)}</h1><p>${esc(cvSettings?.subtitle)}</p>${parts}</main></html>
`;
}

export function renderSite(content) {
  // Every service on the site, in page order: the contact form lists them, and each "Enquire" link names its number.
  const services = content.pages.flatMap(p => p.sections.filter(s => s.type === 'services').flatMap(s => s.items || []));
  const out = {};
  for (const pg of content.pages) out[pg.file] = page(content, pg, services);
  if (content.site.cv) out['leadership-cv.html'] = cv(content);
  return out;
}
