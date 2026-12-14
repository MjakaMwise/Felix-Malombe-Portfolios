// Turns content/site.json into the site's HTML pages.
// Used by build.js (Node) and by the admin panel (browser), so both produce identical files.

const esc = (value = '') => String(value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const has = value => typeof value === 'string' && value.trim() !== '';

const link = (label, url) => has(url) ? `<a href="${esc(url)}">${esc(label || url)} ↗</a>` : '';

const PAGES = [
  ['index.html', 'Home'],
  ['profile.html', 'Profile'],
  ['engage.html', 'Engage Felix'],
  ['contact.html', 'Contact'],
];

const navLinks = current => PAGES
  .map(([href, label]) => `<a href="${href}"${href === current ? ' aria-current="page"' : ''}>${label}</a>`)
  .join('');

function layout(c, file, { title, description }, main) {
  const s = c.site;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(description)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:image" content="${esc(s.shareImage)}"><meta property="og:type" content="website"><link rel="icon" href="assets/mark.svg" type="image/svg+xml"><link rel="stylesheet" href="assets/site.css"><script defer src="assets/site.js"></script></head><body><a class="skip" href="#main">Skip to content</a><header><div class="shell mast"><a class="brand" href="index.html" aria-label="${esc(s.name)}, home"><img src="assets/mark.svg" alt="" width="42" height="42"><span>${esc(s.name)}<small>${esc(s.brandSubtitle)}</small></span></a><button class="menu" aria-expanded="false" aria-controls="main-nav">Menu</button><nav id="main-nav" aria-label="Main navigation">${navLinks(file)}</nav><a class="pill top-book" href="contact.html">${esc(s.bookButton)} <span aria-hidden="true">↗</span></a></div></header><main id="main">${main}</main><footer><div class="shell foot"><div><a class="brand" href="index.html"><img src="assets/mark.svg" alt="" width="42" height="42">${esc(s.name)}</a><p>${esc(s.tagline)}</p></div><nav aria-label="Footer navigation">${navLinks(file)}</nav><div><a href="mailto:${esc(s.email)}">Email Felix ↗</a>${link('LinkedIn', s.linkedin)}${link('Lead & Learn', s.newsletter)}</div><small>${esc(s.copyright)}</small></div></footer></body></html>
`;
}

const intro = p => `<div class="intro"><div class="shell"><p class="eyebrow">${esc(p.eyebrow)}</p><h1>${esc(p.heading)}</h1><p class="lede">${esc(p.lede)}</p></div></div>`;

const photo = (img, caption) => img && has(img.src)
  ? `<figure class="context-photo"><img src="${esc(img.src)}" alt="${esc(img.alt)}" loading="lazy" width="752" height="423">${has(caption) ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`
  : '';

const card = (x, extra = '') => `<article class="card"><h3>${esc(x.title)}</h3><p>${[esc(x.text), link(x.linkLabel, x.linkUrl)].filter(Boolean).join(' ')}</p>${extra}</article>`;

const row = (title, text, tag = '') => `<article class="row"><div><h3>${esc(title)}</h3><p>${text}</p></div><span>${esc(tag)}</span></article>`;

function home(c) {
  const h = c.home;
  const areas = h.focusAreas || [];
  const first = areas[0] || {};
  const main = `
<section class="hero" aria-labelledby="hero-title"><div class="shell hero-inner">
<div class="hero-copy"><h1 id="hero-title">${esc(h.heroTitle)}</h1><p>${esc(h.heroText)}</p></div>
<figure class="portrait"><img src="${esc(h.portrait.src)}" alt="${esc(h.portrait.alt)}" fetchpriority="high"></figure>
<a class="hero-scroll" href="#areas-of-focus" aria-label="Scroll down to ${esc(h.focusHeading)}"></a>
</div></section>
<section class="home-panel focus-panel" id="areas-of-focus" aria-labelledby="focus-title">
<div class="shell section focus-areas" data-scene="0">
<div class="focus-content"><h2 id="focus-title">${esc(h.focusHeading)}</h2>
<div class="switcher" aria-label="Explore focus areas">${areas.map((a, i) => `<button type="button" data-slide="${i}" data-title="${esc(a.title)}" data-text="${esc(a.text)}" aria-pressed="${i === 0}">${esc(a.label)}</button>`).join('')}</div>
<div class="scene-copy" aria-live="polite"><h3>${esc(first.title)}</h3><p>${esc(first.text)}</p></div></div>
<div class="focus-photos">${areas.map((a, i) => photo(a.image, a.caption).replace('<figure class="context-photo">', `<figure class="context-photo${i === 0 ? ' is-active' : ''}">`)).join('')}</div>
</div></section>
<section class="shell section home-panel"><p class="eyebrow">${esc(h.trackRecord.eyebrow)}</p><h2>${esc(h.trackRecord.heading)}</h2><div class="grid">${h.trackRecord.cards.map(x => `<article class="card illustrated-card">${photo(x.image)}<div><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p></div></article>`).join('')}</div></section>
<section class="tint home-panel"><div class="shell section"><p class="eyebrow">${esc(h.partnerships.eyebrow)}</p><h2>${esc(h.partnerships.heading)}</h2><p class="lede">${esc(h.partnerships.lede)}</p><div class="grid">${h.partnerships.cards.map(x => card(x)).join('')}</div></div></section>
<section class="shell section closing home-panel"><div><p class="eyebrow">${esc(h.closing.eyebrow)}</p><h2>${esc(h.closing.heading)}</h2><p class="lede">${esc(h.closing.lede)}</p><div class="engagement-actions"><a class="pill" href="contact.html">${esc(h.closing.primaryButton)} ↗</a><a class="text-link" href="engage.html">${esc(h.closing.secondaryLink)} ↗</a></div></div>${photo(h.closing.image)}</section>`;
  return layout(c, 'index.html', { title: h.metaTitle, description: h.metaDescription }, main);
}

function profile(c) {
  const p = c.profile;
  const v = p.publicVoice;
  const main = `${intro(p)}<nav class="shell jumps" aria-label="Profile sections"><a href="#overview">Overview</a><a href="#leadership">Leadership CV</a><a href="#portfolio">Portfolio</a><a href="#public-voice">Public voice</a><a href="#recognition">Recognition</a><a href="#credentials">Credentials</a></nav>`
    + `<section class="shell section profile-block" id="overview"><h2>${esc(p.overview.heading)}</h2><p class="lede">${esc(p.overview.text)}</p></section>`
    + `<section class="shell section profile-block" id="leadership"><h2>${esc(p.leadership.heading)}</h2><div class="engagement-actions"><a class="pill" href="leadership-cv.html">View CV ↗</a><a class="text-link" href="leadership-cv.html" download="felix-malombe-leadership-cv.html">Download CV (HTML)</a></div>${p.leadership.roles.map(r => row(r.organisation, esc(r.role), r.dates)).join('')}</section>`
    + `<section class="shell section profile-block" id="portfolio"><h2>${esc(p.portfolio.heading)}</h2><div class="grid">${p.portfolio.cards.map(x => card(x)).join('')}</div></section>`
    + `<section class="shell section profile-block" id="public-voice"><h2>${esc(v.heading)}</h2><div class="grid">${v.cards.map(x => card(x)).join('')}</div><div class="media-links">${v.features.map(f => `<article><h3>${esc(f.title)}</h3><p>${esc(f.text)}</p>${(f.list || []).filter(has).length ? `<ul>${f.list.filter(has).map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}${link(f.linkLabel, f.linkUrl)}</article>`).join('')}</div></section>`
    + `<section class="shell section profile-block" id="recognition"><h2>${esc(p.recognition.heading)}</h2>${p.recognition.items.map(r => row(r.title, [esc(r.text), link(r.linkLabel, r.linkUrl)].filter(Boolean).join(' · '), r.tag)).join('')}</section>`
    + `<section class="shell section profile-block" id="credentials"><h2>${esc(p.credentials.heading)}</h2>${p.credentials.items.map(r => row(r.institution, esc(r.qualification))).join('')}</section>`;
  return layout(c, 'profile.html', { title: p.metaTitle, description: p.metaDescription }, main);
}

function engage(c) {
  const e = c.engage;
  const main = `${intro(e)}<section class="shell section"><div class="grid service-grid">${e.services.map((x, i) => `<article class="card"><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p>${has(x.price) ? `<p class="price"><small>Starting from</small> ${esc(x.price)}</p>` : ''}${has(x.details) ? `<p>${esc(x.details)}</p>` : ''}<a class="text-link" href="contact.html?engagement=${i + 1}">Enquire ↗</a></article>`).join('')}</div>${has(e.note) ? `<p class="note">${esc(e.note)}</p>` : ''}</section><section class="tint"><div class="shell section closing"><div><p class="eyebrow">${esc(e.closing.eyebrow)}</p><h2>${esc(e.closing.heading)}</h2></div><a class="pill" href="contact.html">${esc(e.closing.button)} ↗</a><a class="text-link" href="mailto:${esc(c.site.email)}">Email Felix ↗</a></div></section>`;
  return layout(c, 'engage.html', { title: e.metaTitle, description: e.metaDescription }, main);
}

function contact(c) {
  const k = c.contact;
  const s = c.site;
  const types = [...c.engage.services.map(x => x.title), ...(k.otherEnquiryTypes || []).filter(has)];
  const details = [
    `<a href="mailto:${esc(s.email)}">Email <span>${esc(s.email)} ↗</span></a>`,
    has(s.linkedin) ? `<a href="${esc(s.linkedin)}">LinkedIn <span>${esc(s.name)} ↗</span></a>` : '',
    has(s.newsletter) ? `<a href="${esc(s.newsletter)}">Newsletter <span>Lead &amp; Learn ↗</span></a>` : '',
    has(s.xHandle) ? `<a href="https://twitter.com/${esc(s.xHandle.replace(/^@/, ''))}">X <span>@${esc(s.xHandle.replace(/^@/, ''))} ↗</span></a>` : '',
  ].join('');
  const main = `${intro(k)}
<section class="shell section contact"><div><p class="eyebrow">CONTACT DETAILS</p><h2>${esc(k.detailsHeading)}</h2><div class="contact-links">${details}</div></div>
<form id="enquiry" data-email="${esc(s.email)}"><h2>${esc(k.formHeading)}</h2><label for="type">Engagement type</label><select id="type" name="type" required><option value="">Choose an engagement</option>${types.map((t, i) => `<option value="${i + 1}">${esc(t)}</option>`).join('')}</select><label for="org">Organisation</label><input id="org" name="org" autocomplete="organization" required><label for="brief">What are you planning?</label><textarea id="brief" name="brief" rows="5" required aria-describedby="brief-help"></textarea><p id="brief-help">${esc(k.briefHelp)}</p><button class="pill" type="submit">Open email draft ↗</button><p class="note">Opens your email app with the details filled in.${has(s.linkedin) ? ` You can also <a href="${esc(s.linkedin)}">message Felix on LinkedIn ↗</a>.` : ''}</p></form></section>`;
  return layout(c, 'contact.html', { title: k.metaTitle, description: k.metaDescription }, main);
}

function cv(c) {
  const p = c.profile;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Leadership CV | ${esc(c.site.name)}</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 22px;color:#1c2c23}section{break-inside:avoid}article{margin:1rem 0}h3,p{margin:.3rem 0}article span{color:#46534c;font-size:.85rem}</style><main><h1>${esc(c.site.name)}</h1><p>Leadership CV · Career and credentials from the public profile</p><section><h2>Leadership experience</h2>${p.leadership.roles.map(r => row(r.organisation, esc(r.role), r.dates)).join('')}</section><section><h2>Education and credentials</h2>${p.credentials.items.map(r => row(r.institution, esc(r.qualification))).join('')}</section></main></html>
`;
}

export function renderSite(content) {
  return {
    'index.html': home(content),
    'profile.html': profile(content),
    'engage.html': engage(content),
    'contact.html': contact(content),
    'leadership-cv.html': cv(content),
  };
}
