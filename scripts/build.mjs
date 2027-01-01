#!/usr/bin/env node
/* Genesis Beauty Lounge: page generator. No packages to install.
   Run it from anywhere after changing data/menu.json, data/site.json, data/content.json
   or the phone number at the top of assets/js/main.js:

     node scripts/build.mjs

   It writes every price into the pages as plain HTML. Nothing is loaded in the browser.
   - Home, Services, About and Book: only the parts between <!-- build:... --> and
     <!-- /build:... --> are replaced. Everything else in those files is edited by hand.
   - The category pages, service pages, 404.html, sitemap.xml, robots.txt and llms.txt
     are written in full. Do not edit them by hand. */
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const { settings, categories } = JSON.parse(read('data/menu.json'));
const site = JSON.parse(read('data/site.json'));
const content = JSON.parse(read('data/content.json'));
const brand = site.brand;
const LASTMOD = '2026-12-31';
const ADDRESS_LINES = '292 Smith Street<br>Collingwood VIC 3066<br>Australia';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const hash = (p) => createHash('md5').update(readFileSync(join(ROOT, p))).digest('hex').slice(0, 8);
const money = (n) => '$' + n;
const fileExists = (p) => existsSync(join(ROOT, p));

/* The business mobile number. It is written once, at the top of assets/js/main.js. */
const number = (read('assets/js/main.js').match(/var WHATSAPP_NUMBER = '([^']*)'/) || (() => { throw new Error('WHATSAPP_NUMBER not found in assets/js/main.js'); })())[1].replace(/\D/g, '');
if (number && !/^[1-9]\d{9,14}$/.test(number)) throw new Error(`WHATSAPP_NUMBER "${number}" is not in international format, for example 61400000000`);
const localNumber = (n) => {
  if (!n.startsWith('61')) return '+' + n;
  const l = '0' + n.slice(2);
  return l[1] === '4' ? l.replace(/^(\d{4})(\d{3})(\d+)$/, '$1 $2 $3') : l.replace(/^(\d{2})(\d{4})(\d+)$/, '$1 $2 $3');
};
/* Parts that show only with a number, or only without one. main.js applies the same rule. */
const withNumber = `data-when="number"${number ? '' : ' hidden'}`;
const withoutNumber = `data-when="no-number"${number ? ' hidden' : ''}`;
const telHref = number ? ` href="tel:+${number}"` : '';
const phone = () => `<p class="phone" ${withNumber}><a${telHref} data-tel data-tel-text>${number ? localNumber(number) : ''}</a></p>`;
/* Email, from "email" in data/site.json. The <wbr> lets it break after the @ in a narrow column. */
const email = () => (site.email ? `<p class="phone phone--email"><a href="mailto:${esc(site.email)}">${esc(site.email).replace('@', '@<wbr>')}</a></p>` : '');
/* Phone and email together: Find us, Book and the footer */
const contact = () => `<div class="contact">\n${[phone(), email()].filter(Boolean).join('\n')}\n</div>`;

/* The switches: "settings" in data/menu.json. A category or a group that names a setting
   stays hidden, with a Coming soon card in its place, until that setting is true. */
const off = (x) => !!x.setting && !settings[x.setting];
const isSoon = off;
const info = (c) => {
  if (isSoon(c)) return { ...c, ...c.comingSoon };
  const words = {};
  for (const g of c.groups.filter((x) => off(x) && x.comingSoon)) {
    if (g.comingSoon.description) words.description = g.comingSoon.description;
    if (g.comingSoon.intro) words.intro = g.comingSoon.intro;
  }
  return { ...c, ...words };
};
/* A category whose setting is off and that has no "comingSoon" words is left off the site
   altogether: no page, no tile, no menu line. Its prices stay in the data file. */
const cats = categories.filter((c) => !off(c) || !!c.comingSoon);
const available = cats.filter((c) => !isSoon(c));
const soonTag = (c, cls = 'soon') => (isSoon(c) ? ` <span class="${cls}">Coming soon</span>` : '');
const services = content.services || [];
const catCopy = (slug) => content.categories[slug] || {};
const childrenOf = (slug) => services.filter((s) => s.parent === slug);
const findCat = (slug) => categories.find((c) => c.slug === slug);
const findService = (slug) => services.find((s) => s.slug === slug);

const findItem = (categorySlug, name) => {
  const cat = findCat(categorySlug);
  if (!cat) throw new Error(`Unknown category ${categorySlug}`);
  for (const g of cat.groups) {
    const item = g.items.find((i) => i.name === name);
    if (item) return item;
  }
  throw new Error(`Price item not found: ${categorySlug} / ${name}`);
};
const groupItems = (categorySlug, title) => {
  const cat = findCat(categorySlug);
  const g = cat?.groups.find((x) => x.title === title);
  if (!g) throw new Error(`Group not found: ${categorySlug} / ${title}`);
  if (off(g) || off(cat)) return [];
  return g.items;
};
const pricesFrom = (page) => {
  const groups = [];
  for (const spec of page.priceGroups || []) {
    const items = spec.group ? groupItems(spec.category, spec.group) : spec.items.map((name) => findItem(spec.category, name));
    if (items.length) groups.push({ title: spec.title, items });
  }
  return groups;
};
const allPricedItems = () => {
  const items = [];
  for (const c of available) {
    for (const g of c.groups.filter((x) => !off(x))) items.push(...g.items);
  }
  return items;
};
const priceBounds = () => {
  const nums = [];
  for (const i of allPricedItems()) {
    if (i.prices) nums.push(...i.prices.map((p) => p.price));
    else if (typeof i.price === 'number') nums.push(i.price);
  }
  return { min: Math.min(...nums), max: Math.max(...nums) };
};

/* Width and height of each logo file, read from the file so a new logo is never stretched */
const size = (file) => { const png = readFileSync(join(ROOT, file)); return [png.readUInt32BE(16), png.readUInt32BE(20)]; };

/* ---------- Shared parts ---------- */
const picture = (up, webp1, webp2, png, attrs) => {
  const [w, h] = size(png);
  return `<picture><source type="image/webp" srcset="${up}${webp1} 1x, ${up}${webp2} 2x"><img src="${up}${png}" width="${w}" height="${h}" alt="Genesis Beauty Lounge"${attrs}></picture>`;
};
const logo = (up, attrs = '') => picture(up, brand.logoWebp1x, brand.logoWebp2x, brand.logoPng, attrs);

const salonId = site.baseUrl + '#salon';
const salonNode = () => {
  const bounds = priceBounds();
  const node = {
    '@type': 'BeautySalon',
    '@id': salonId,
    name: 'Genesis Beauty Lounge',
    url: site.baseUrl,
    image: site.baseUrl + brand.shareImage,
    logo: site.baseUrl + brand.logoPng,
    description: 'Genesis Beauty Lounge is a beauty salon opening soon at 292 Smith Street, Collingwood VIC 3066, Australia.',
    address: { '@type': 'PostalAddress', streetAddress: '292 Smith Street', addressLocality: 'Collingwood', addressRegion: 'VIC', postalCode: '3066', addressCountry: 'AU' },
    areaServed: ['Collingwood', 'Fitzroy', 'Abbotsford', 'Clifton Hill', 'Carlton', 'Richmond', 'Melbourne'].map((name) => ({ '@type': 'Place', name })),
    priceRange: site.priceRange || `$${bounds.min}-$${bounds.max}`,
    currenciesAccepted: 'AUD',
  };
  if (site.legalName) node.legalName = site.legalName;
  if (site.geo) node.geo = { '@type': 'GeoCoordinates', latitude: site.geo.latitude, longitude: site.geo.longitude };
  if (number) node.telephone = '+' + number;
  if (site.email) node.email = site.email;
  if (site.hours && site.hours.length) {
    node.openingHoursSpecification = site.hours.map((h) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: h.schemaDays, opens: h.opens, closes: h.closes }));
  }
  node.hasOfferCatalog = {
    '@type': 'OfferCatalog',
    name: 'Services',
    itemListElement: [
      ...available.map((c) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: c.name, url: `${site.baseUrl}${c.slug}/` } })),
      ...services.map((s) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: s.name, url: `${site.baseUrl}${s.slug}/` } })),
    ],
  };
  return node;
};

const crumbsFor = (page) => {
  if (!page.path) return [];
  const items = [{ name: 'Home', path: '' }];
  if (page.kind === 'service') {
    const parent = findCat(page.parent);
    items.push({ name: 'Services', path: 'services/' });
    if (parent) items.push({ name: parent.name, path: parent.slug + '/' });
    items.push({ name: page.crumb || page.name, path: page.path });
  } else if (page.kind === 'category') {
    items.push({ name: 'Services', path: 'services/' });
    items.push({ name: page.crumb || page.name, path: page.path });
  } else {
    items.push({ name: page.crumb || page.name, path: page.path });
  }
  return items;
};

const offerFromItem = (item, url) => {
  if (item.prices) {
    return item.prices.map((p) => ({
      '@type': 'Offer',
      name: `${item.name} (${p.label})`,
      price: p.price,
      priceCurrency: 'AUD',
      url,
      availability: 'https://schema.org/PreOrder',
    }));
  }
  return [{
    '@type': 'Offer',
    name: item.name,
    price: item.price,
    priceCurrency: 'AUD',
    url,
    availability: 'https://schema.org/PreOrder',
  }];
};

const schemaGraph = (page) => {
  const graph = [salonNode()];
  const crumbs = crumbsFor(page);
  if (crumbs.length) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((c, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: c.name,
        item: site.baseUrl + c.path,
      })),
    });
  }
  if (page.serviceName) {
    const url = site.baseUrl + page.path;
    const offers = (page.offerItems || []).flatMap((item) => offerFromItem(item, url));
    graph.push({
      '@type': 'Service',
      name: page.serviceName,
      description: page.description,
      url,
      provider: { '@id': salonId },
      areaServed: { '@type': 'Place', name: 'Collingwood, Melbourne' },
      ...(offers.length ? { offers } : {}),
    });
  }
  if (page.faqs && page.faqs.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: page.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    });
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
};

const portraitSrcset = (up, photo) => {
  const parts = [`${up}assets/img/${photo}-400.webp 400w`, `${up}assets/img/${photo}-640.webp 640w`];
  if (fileExists(`assets/img/${photo}-800.webp`)) parts.push(`${up}assets/img/${photo}-800.webp 800w`);
  parts.push(`${up}assets/img/${photo}-1000.webp 1000w`);
  return parts.join(', ');
};

const lcpPreload = (page, up) => {
  if (page.path === '') {
    return `<link rel="preload" as="image" href="${site.hero[0].image}-800.webp" imagesrcset="${heroSet(site.hero[0])}" imagesizes="${heroSizes}">`;
  }
  if (page.lcp === 'about') {
    return `<link rel="preload" as="image" href="${up}assets/img/about-treatment-room-640.webp" imagesrcset="${portraitSrcset(up, 'about-treatment-room')}" imagesizes="(min-width: 900px) 38vw, 100vw">`;
  }
  if (page.photo && page.layout === 'wide') {
    return `<link rel="preload" as="image" href="${up}assets/img/${page.photo}-800.webp" imagesrcset="${up}assets/img/${page.photo}-800.webp 800w, ${up}assets/img/${page.photo}-1200.webp 1200w, ${up}assets/img/${page.photo}-1800.webp 1800w" imagesizes="(min-width: 1296px) 1128px, 90vw">`;
  }
  if (page.photo) {
    return `<link rel="preload" as="image" href="${up}assets/img/${page.photo}-640.webp" imagesrcset="${portraitSrcset(up, page.photo)}" imagesizes="(min-width: 900px) 38vw, 100vw">`;
  }
  return '';
};

const head = (page, up) => {
  const url = site.baseUrl + page.path;
  const preload = lcpPreload(page, up);
  return `<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}">
${page.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
<meta name="theme-color" content="#0B0B0B">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Genesis Beauty Lounge">
<meta property="og:locale" content="en_AU">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:image" content="${site.baseUrl}${brand.shareImage}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(brand.shareImageAlt)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${up}${brand.faviconIco}" sizes="48x48">
<link rel="icon" type="image/png" sizes="32x32" href="${up}${brand.favicon32}">
<link rel="icon" type="image/png" sizes="192x192" href="${up}${brand.favicon192}">
<link rel="apple-touch-icon" href="${up}${brand.appleTouchIcon}">
${preload ? preload + '\n' : ''}<link rel="preload" href="${up}assets/fonts/cormorant-garamond-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${up}assets/fonts/jost-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}assets/css/style.css?v=${hash('assets/css/style.css')}">
<script type="application/ld+json">${schemaGraph(page)}</script>`;
};

/* ---------- Home hero: three portraits, the first one in the HTML, the others added by the script ---------- */
const heroSizes = '(min-width: 900px) 54vw, 100vw';
const heroSet = (h) => [800, 1200, 1800].map((w) => `${h.image}-${w}.webp ${w}w`).join(', ');
const heroPreload = () => lcpPreload({ path: '' }, '');
const heroMedia = () => {
  const [first, ...rest] = site.hero;
  const slides = rest.map((h) => ({ src: `${h.image}-800.webp`, srcset: heroSet(h), sizes: heroSizes, alt: h.alt }));
  return `<div class="hero__media" data-slides="${esc(JSON.stringify(slides))}">
  <img src="${first.image}-800.webp" srcset="${heroSet(first)}" sizes="${heroSizes}" width="800" height="533" alt="${esc(first.alt)}" fetchpriority="high" decoding="async">
</div>`;
};

const popup = (up) => {
  const p = site.popup;
  if (!p || !p.enabled) return '';
  return `
<dialog class="popup" id="popup" aria-labelledby="popup-title" data-delay="${p.delaySeconds}" data-days="${p.rememberDays}">
  <div class="popup__in" tabindex="-1">
    <div class="popup__media">
      <img src="${up}${p.image}-480.webp" srcset="${up}${p.image}-480.webp 480w, ${up}${p.image}-800.webp 800w" sizes="(min-width: 700px) 360px, 100vw" width="800" height="1000" alt="${esc(p.imageAlt)}" loading="lazy" decoding="async">
    </div>
    <div class="popup__body">
      <button class="popup__close" type="button" aria-label="Close"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14" fill="none" stroke="currentColor" stroke-width="1.4"/></svg></button>
      <h2 id="popup-title">${esc(p.headline)}</h2>${p.offer ? `\n      <p class="popup__offer">${esc(p.offer)}</p>` : ''}
      <p class="popup__text">${esc(p.text)}</p>
      <form class="form popup__form" method="dialog" data-whatsapp="popup">
        <div class="field">
          <label for="popup-name">Name</label>
          <input type="text" id="popup-name" name="name" autocomplete="name" required>
        </div>
        <button class="btn" type="submit">${esc(p.button)}</button>
      </form>${p.smallPrint ? `\n      <p class="popup__small">${esc(p.smallPrint)}</p>` : ''}
    </div>
  </div>
</dialog>
`;
};

const hasHours = () => !!(site.hours && site.hours.length);
const hoursList = () => (hasHours() ? `<dl class="hours">
${site.hours.map((h) => `  <div><dt>${esc(h.days)}</dt><dd>${esc(h.time)}</dd></div>`).join('\n')}
</dl>` : '');
const hoursBlock = () => (hasHours() ? `<div class="hours-block">\n<p class="label">Opening hours</p>\n${hoursList()}\n</div>` : '');

const cur = (on) => (on ? ' aria-current="page"' : '');
const chevron = '<svg viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
const bookHref = (up, service) => `${up}book/${service ? `?service=${encodeURIComponent(service)}` : ''}`;

const menuLinks = (path, up, pad) => cats.map((c) => {
  const kids = childrenOf(c.slug);
  const current = path === c.slug + '/' || kids.some((s) => path === s.slug + '/');
  const childHtml = kids.length
    ? `\n${pad}  <ul class="nav__kids">\n${kids.map((s) => `${pad}    <li><a href="${up}${s.slug}/"${cur(path === s.slug + '/')}><span>${esc(s.shortName)}</span></a></li>`).join('\n')}\n${pad}  </ul>`
    : '';
  return `${pad}<li><a href="${up}${c.slug}/"${cur(path === c.slug + '/')}><span>${esc(c.name)}</span>${soonTag(c)}</a>${childHtml}</li>`;
}).concat([`${pad}<li><a href="${up}services/"${cur(path === 'services/')}><span>All services and prices</span></a></li>`]).join('\n');

const header = (path, up) => {
  const inServices = path === 'services/' || cats.some((c) => path === c.slug + '/') || services.some((s) => path === s.slug + '/');
  return `<header class="header">
  <div class="wrap header__in">
    <a class="brand" href="${up || './'}">${logo(up)}</a>
    <div class="header__right">
      <nav class="nav" aria-label="Main">
        <ul>
          <li class="nav__item">
            <button class="nav__toggle${inServices ? ' is-current' : ''}" type="button" aria-expanded="false" aria-controls="nav-services">Services${chevron}</button>
            <ul class="nav__sub" id="nav-services">
${menuLinks(path, up, '              ')}
            </ul>
          </li>
          <li><a href="${up}about/"${cur(path === 'about/')}>About</a></li>
        </ul>
      </nav>
      <a class="btn btn--small" href="${up}book/" data-book${cur(path === 'book/')}>Book</a>
      <button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu" aria-label="Open menu"><span></span></button>
    </div>
  </div>
</header>

<nav class="panel" id="menu" aria-label="Menu">
  <ul class="panel__main">
    <li>
      <details${inServices ? ' open' : ''}>
        <summary${inServices ? ' class="is-current"' : ''}>Services${chevron}</summary>
        <ul class="panel__sub">
${menuLinks(path, up, '          ')}
        </ul>
      </details>
    </li>
    <li><a href="${up}about/"${cur(path === 'about/')}>About</a></li>
    <li><a href="${up}book/" data-book${cur(path === 'book/')}>Book</a></li>
  </ul>
  <div class="panel__foot">
    <span class="label">Opening soon</span>
    <address>${ADDRESS_LINES}</address>
  </div>
</nav>`;
};

const bare = (path) => path === 'book/' || path === '404';

const footerServiceOrder = ['hair', 'brows', 'lashes', 'facials', 'massage', 'waxing', 'mens-edit', 'packages', 'nails'];
const footerServiceLabel = (c) => (c.slug === 'nails' ? 'Nail Bar' : c.shortName);
const footerServices = () => footerServiceOrder.map((slug) => cats.find((c) => c.slug === slug)).filter(Boolean);

const footer = (path, up) => {
  const home = up || './';
  return `<footer class="footer">
  <div class="wrap">
    <div class="footer__top">
      <div class="footer__visit">
        <a class="footer__logo" href="${home}">${logo(up, ' loading="lazy" decoding="async"')}</a>
        <span class="label">Opening soon</span>
        <address>${ADDRESS_LINES}</address>
        ${contact()}
        ${hoursList()}
      </div>
      <nav class="footer__col" aria-label="Services">
        <h2>Services</h2>
        <ul>
${footerServices().map((c) => `          <li><a href="${up}${c.slug}/"><span>${esc(footerServiceLabel(c))}</span>${soonTag(c)}</a></li>`).join('\n')}
        </ul>
      </nav>
      <nav class="footer__col" aria-label="Popular treatments">
        <h2>Popular treatments</h2>
        <ul>
${services.map((s) => `          <li><a href="${up}${s.slug}/">${esc(s.shortName)}</a></li>`).join('\n')}
        </ul>
      </nav>
      <nav class="footer__col footer__col--lounge" aria-label="Lounge">
        <h2>Lounge</h2>
        <ul>
          <li><a href="${home}">Home</a></li>
          <li><a href="${up}services/">All services</a></li>
          <li><a href="${up}about/">About</a></li>
          <li><a href="${home}#find-us">Find us</a></li>
          <li><a href="${up}book/" data-book>Book</a></li>
        </ul>
        <a class="btn btn--small" href="${up}book/" data-book>Book</a>
      </nav>
    </div>
    <div class="footer__base">
      <p>&copy; 2027 Genesis Beauty Lounge · Anam Wasim Pty. Ltd · ABN 33 704 651 767</p>
      <p class="footer__base-links">
        <a href="${up}services/">Services</a>
        <a href="${up}book/" data-book>Book</a>
      </p>
    </div>
  </div>
</footer>
${bare(path) ? '' : popup(up)}${bare(path) ? '' : `
<div class="bookbar">
  <p>Opening soon on Smith Street</p>
  <a class="btn" href="${up}book/" data-book>Book now</a>
</div>
`}
<script src="${up}assets/js/main.js?v=${hash('assets/js/main.js')}" defer></script>`;
};

const row = (i) => {
  const small = [
    i.duration ? ` <small>${esc(i.duration)}</small>` : '',
    i.note ? ` <small${i.duration ? ' class="price__note"' : ''}>${esc(i.note)}</small>` : '',
  ].join('');
  const amount = i.prices
    ? `<span class="price__amount price__amount--two">${i.prices.map((p) => `<span class="price__opt"><span class="price__label">${esc(p.label)}</span> <span>${money(p.price)}</span></span>`).join(' ')}</span>`
    : `<span class="price__amount">${money(i.price)}</span>`;
  return `<li class="price"><span class="price__name">${esc(i.name)}${small}</span> ${amount}</li>`;
};
const list = (g) => `<ul class="prices">\n${g.items.map((i) => '  ' + row(i)).join('\n')}\n</ul>`;

const soonCard = (c, tag) => `<div class="note-card">
  <p class="label">${esc(c.name)}</p>
  <${tag}>${esc(c.comingSoon.heading)}</${tag}>
  <p>${esc(c.comingSoon.text)}</p>
</div>`;

const card = (i) => {
  const text = [i.duration ? `<span class="card__time">${esc(i.duration)}</span>` : '', i.description ? esc(i.description) : ''].filter(Boolean).join(' ');
  return `<li class="card">
    <div class="card__top"><h3 class="card__name">${esc(i.name)}</h3> <span class="card__price">${money(i.price)}</span></div>${text ? `\n    <p class="card__text">${text}</p>` : ''}${i.tags && i.tags.length ? `\n    <ul class="tags">${i.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
  </li>`;
};
const cards = (g) => `<ul class="cards">\n${g.items.map((i) => '  ' + card(i)).join('\n')}\n</ul>`;

const visible = (g) => !off(g) || !!g.comingSoon;
const groupTitle = (g) => (off(g) ? g.comingSoon.title : g.title);
const groupBody = (g, tag, layout) => (off(g)
  ? `<div class="note-card note-card--small">\n  <${tag}>${esc(g.comingSoon.heading)}</${tag}>\n  <p>${esc(g.comingSoon.text)}</p>\n</div>`
  : layout === 'cards' ? cards(g) : list(g));
const key = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const icons = {
  water: '<path d="M4.5 13a7.5 7.5 0 0 1 15 0"/><path d="M8 16v2.5M12 15.5v4M16 16v2.5"/>',
  strokes: '<path d="M3 8c3-2 6 2 9 0s6-2 9 0"/><path d="M3 12.5c3-2 6 2 9 0s6-2 9 0"/><path d="M3 17c3-2 6 2 9 0s6-2 9 0"/>',
  stones: '<ellipse cx="12" cy="17.5" rx="7.5" ry="3"/><ellipse cx="12" cy="11.7" rx="5.2" ry="2.5"/><ellipse cx="12" cy="6.8" rx="3.2" ry="1.9"/>',
  shoulders: '<circle cx="12" cy="6.5" r="3"/><path d="M4 20c0-4.8 3.4-7 8-7s8 2.2 8 7"/>',
  leaf: '<path d="M12 21c-5.2-2.6-7.3-7.6-4.6-14 7.4.2 11.4 4.4 9.6 10-.8 2.2-2.6 3.4-5 4z"/><path d="M12 21c-.4-4 .4-7.4 2.4-10"/>',
};
const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">${icons[name] || icons.leaf}</svg>`;
const signature = (c) => (c.signature ? `<section class="group group--menu" aria-labelledby="signature-title">
<h2 id="signature-title">${esc(c.signature.title)}</h2>
<ul class="signature">
${c.signature.items.map((i) => `  <li>
    <span class="signature__icon">${icon(i.icon)}</span>
    <div>
      <h3>${esc(i.name)}${i.soonWhile && !settings[i.soonWhile] ? ' <span class="soon">Coming soon</span>' : ''}</h3>
      <p>${esc(i.description)}</p>
    </div>
    <p class="signature__time">${esc(i.durations)}</p>
  </li>`).join('\n')}
</ul>
</section>
` : '');

const extraGroups = (c) => {
  if (!c.alsoShow) return [];
  const g = categories.find((x) => x.slug === c.alsoShow.category)?.groups.find((x) => x.title === c.alsoShow.group);
  if (!g) throw new Error(`${c.slug}: alsoShow does not match a group`);
  return [g];
};

const guideHtml = (copy, up, bookingName) => {
  if (!copy) return '';
  const sections = (copy.sections || []).map((s) => `<section class="guide__block">
  <h2>${esc(s.heading)}</h2>
  ${s.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('\n  ')}
</section>`).join('\n');
  const faqs = (copy.faqs || []).length ? `<section class="guide__block" id="faq">
  <h2>Questions people ask</h2>
  <dl class="faq">
${copy.faqs.map((f) => `    <div>
      <dt>${esc(f.q)}</dt>
      <dd>${esc(f.a)}</dd>
    </div>`).join('\n')}
  </dl>
</section>` : '';
  const related = (copy.related || []).length ? `<section class="guide__block">
  <h2>Related services</h2>
  <ul class="related">
${copy.related.map((r) => `    <li><a href="${up}${r.href}">${esc(r.label)}</a></li>`).join('\n')}
  </ul>
</section>` : '';
  const book = bookingName ? `<p class="guide__book"><a class="btn" href="${bookHref(up, bookingName)}" data-book>Book this service</a></p>` : '';
  if (!sections && !faqs && !related && !book) return '';
  return `<div class="wrap guide">
${sections}
${faqs}
${related}
${book}
</div>`;
};

const servicesIndex = () => `<nav class="index" aria-label="Service categories">
  <ul>
${cats.map((c) => `    <li><a href="#${c.slug}">${esc(c.shortName)}</a></li>`).join('\n')}
  </ul>
</nav>`;

const servicesMenu = () => cats.map((c) => {
  const other = c.alsoShow && categories.find((x) => x.slug === c.alsoShow.category);
  const kids = childrenOf(c.slug);
  const extraLinks = kids.length
    ? `\n<p class="group__note">More on ${kids.map((s) => `<a href="../${s.slug}/">${esc(s.shortName)}</a>`).join(', ')}.</p>`
    : '';
  const body = isSoon(c)
    ? soonCard(c, 'h3')
    : (c.priceLabel ? `<p class="label prices-label">${esc(c.priceLabel)}</p>\n` : '') +
      c.groups.filter(visible).map((g) => `<section class="sub">\n<h3>${esc(groupTitle(g))}</h3>\n${groupBody(g, 'h4')}\n</section>`).join('\n') +
      (other ? `\n<p class="group__note">${esc(c.alsoShow.servicesNote)} <a href="#${other.slug}">${esc(other.name)}</a>.</p>` : '') +
      extraLinks;
  return `<section class="group" id="${c.slug}" aria-labelledby="g-${c.slug}">
<div class="group__head">
<h2 id="g-${c.slug}">${esc(c.name)}</h2>
<a class="link" href="../${c.slug}/">Open the ${esc(c.name)} page</a>
</div>
<div class="group__body">
${body}
</div>
</section>`;
}).join('\n');

const tiles = () => {
  const n = cats.length;
  const cols = n % 5 === 0 ? 5 : n % 3 === 0 ? 3 : n % 4 === 0 ? 4 : 3;
  return `<div class="tiles tiles--${cols}">
${cats.map((c, k) => {
  const t = `assets/img/${c.tile}`;
  const last = n % 2 === 1 && k === n - 1;
  const sizes = cols === 5 ? '(min-width: 1280px) 210px, (min-width: 1024px) 18vw, 46vw' : `(min-width: 1280px) 390px, (min-width: 1024px) 31vw, ${last ? '92vw' : '46vw'}`;
  const srcset = fileExists(`${t}-360.webp`)
    ? `${t}-360.webp 360w, ${t}-480.webp 480w, ${t}-800.webp 800w`
    : `${t}-480.webp 480w, ${t}-800.webp 800w`;
  const src = fileExists(`${t}-360.webp`) ? `${t}-360.webp` : `${t}-480.webp`;
  return `  <a class="tile${last ? ' tile--last' : ''} reveal" href="${c.slug}/">
    <img src="${src}" srcset="${srcset}" sizes="${sizes}" width="800" height="1000" alt="${esc(c.tileAlt)}" loading="lazy" decoding="async">
    <span class="tile__label">${esc(c.shortName)}${soonTag(c, 'tile__sub')}</span>
  </a>`;
}).join('\n')}
</div>`;
};

const bookingChoices = () => {
  const rows = [];
  for (const c of available) {
    rows.push({ value: c.bookingName || c.name, label: c.bookingName || c.name });
    for (const s of childrenOf(c.slug)) rows.push({ value: s.bookingName, label: s.bookingName });
  }
  return rows;
};
const options = () => `<option value="" selected disabled>Choose a service</option>
${bookingChoices().map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('\n')}`;

const booking = (id) => () => `<div class="soon-card" ${withoutNumber}>
  <p class="soon-card__title">Bookings open soon.</p>
  <p>Visit us at 292 Smith Street, Collingwood VIC 3066, Australia.</p>
</div>
<form class="form" method="dialog" data-whatsapp="booking" ${withNumber}>
  <div class="field">
    <label for="${id}-name">Name</label>
    <input type="text" id="${id}-name" name="name" autocomplete="name" required>
  </div>
  <div class="form__row">
    <div class="field">
      <label for="${id}-service">Service</label>
      <select id="${id}-service" name="service" required>
${options()}
      </select>
    </div>
    <div class="field">
      <label for="${id}-day">Preferred day</label>
      <input type="text" id="${id}-day" name="preferred_day" placeholder="A day or date that suits you" autocomplete="off">
    </div>
  </div>
  <div class="field">
    <label for="${id}-message">Message</label>
    <textarea id="${id}-message" name="message" rows="4"></textarea>
  </div>
  <div class="form__foot">
    <button class="btn" type="submit">Send on WhatsApp</button>
    <a class="btn btn--line"${telHref} data-tel>Call us</a>
    <p>WhatsApp opens with your request ready to send. We reply to confirm a time.</p>
  </div>
</form>`;

const names = () => {
  const n = cats.map((c) => esc(c.name) + (isSoon(c) ? ' (coming soon)' : ''));
  return `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`;
};

const categoryOfferItems = (raw) => {
  if (isSoon(raw)) return [];
  return [...raw.groups.filter((g) => !off(g)), ...extraGroups(raw)].flatMap((g) => g.items);
};

const categoryPage = (raw) => {
  const c = info(raw);
  const copy = catCopy(c.slug);
  const path = c.slug + '/';
  const up = '../';
  const img = `${up}assets/img/${c.photo}`;
  const groups = [...c.groups.filter(visible), ...extraGroups(c)];
  const portrait = `<img src="${img}-640.webp" srcset="${portraitSrcset(up, c.photo)}" sizes="(min-width: 900px) 38vw, 100vw" width="1000" height="1250" alt="${esc(c.photoAlt)}" fetchpriority="high" decoding="async">`;
  const wide = `${up}assets/img/${c.photoWide}`;
  const photo = c.photoWide
    ? `<picture><source media="(max-width: 899px)" srcset="${wide}-640.webp 640w, ${wide}-1200.webp 1200w" sizes="100vw" width="1200" height="800">${portrait}</picture>`
    : portrait;
  const menu = isSoon(raw)
    ? soonCard(raw, 'h2')
    : (c.priceLabel ? `<p class="label prices-label">${esc(c.priceLabel)}</p>\n` : '') +
      signature(c) +
      (c.filters ? `<div class="filters" data-filters hidden>\n  <button type="button" data-filter="all" aria-pressed="true">All</button>\n${groups.map((g) => `  <button type="button" data-filter="${key(g.title)}" aria-pressed="false">${esc(g.title)}</button>`).join('\n')}\n</div>\n` : '') +
      groups.map((g, n) => `<section class="group group--menu" aria-labelledby="m-${n + 1}"${c.filters ? ` data-group="${key(g.title)}"` : ''}>\n<h2 id="m-${n + 1}">${esc(groupTitle(g))}</h2>\n${groupBody(g, 'h3', c.layout)}\n</section>`).join('\n');
  const isWide = c.layout === 'wide';
  const widePhoto = `<figure class="wide wide--page">
        <img src="${img}-800.webp" srcset="${img}-800.webp 800w, ${img}-1200.webp 1200w, ${img}-1800.webp 1800w" sizes="(min-width: 1296px) 1128px, 90vw" width="1800" height="1200" alt="${esc(c.photoAlt)}" fetchpriority="high" decoding="async">
      </figure>`;
  const bookingName = isSoon(raw) ? '' : (c.bookingName || c.name);
  const page = {
    path,
    title: c.title,
    description: c.description,
    kind: 'category',
    name: c.name,
    crumb: c.name,
    photo: c.photo,
    layout: c.layout,
    serviceName: isSoon(raw) ? '' : c.name,
    offerItems: categoryOfferItems(raw),
    faqs: copy.faqs || [],
  };
  return `<!DOCTYPE html>
<html lang="en-AU">
<!-- Written by scripts/build.mjs from data/menu.json and data/content.json. Do not edit this file by hand. -->
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${head(page, up)}
</head>
<body class="has-bookbar">
<a class="skip" href="#main">Skip to content</a>

${header(path, up)}

<main id="main">
  <section class="phero${isWide ? ' phero--plain phero--wide' : ''}">
    <div class="wrap phero__in">
      <div class="phero__text">
        <p class="label crumb"><a href="${up}services/">Services</a><span aria-hidden="true">/</span><span>${esc(c.name)}</span></p>
        <h1>${esc(c.h1)}</h1>
        <p class="lede">${esc(copy.answer || c.intro)}</p>
      </div>
      ${isWide ? widePhoto : `<div class="phero__media"${c.photoPosition ? ` style="--photo-pos: ${esc(c.photoPosition)}"` : ''}>
        ${photo}
      </div>`}
    </div>
  </section>

  <div class="wrap pricelist">
${menu}
  </div>

${guideHtml(copy, up, bookingName)}

  <section class="band section--tight">
    <div class="wrap cta reveal">
      <div>
        <p class="label">Opening soon</p>
        <h2>292 Smith Street, Collingwood</h2>
      </div>
      <a class="btn" href="${bookHref(up, bookingName)}" data-book>Book your first visit</a>
    </div>
  </section>

  <section class="section--tight">
    <div class="wrap more reveal">
      <p class="label">More services</p>
      <ul>
${cats.filter((x) => x.slug !== c.slug).map((x) => `        <li><a href="${up}${x.slug}/">${esc(x.shortName)}${soonTag(x)}</a></li>`).join('\n')}
      </ul>
    </div>
  </section>
</main>

${footer(path, up)}
</body>
</html>
`;
};

const servicePage = (s) => {
  const parent = findCat(s.parent);
  if (!parent) throw new Error(`Service ${s.slug} has unknown parent ${s.parent}`);
  const photoCat = findCat(s.photoFrom) || parent;
  const path = s.slug + '/';
  const up = '../';
  const groups = pricesFrom(s);
  const offerItems = groups.flatMap((g) => g.items);
  const img = `${up}assets/img/${photoCat.photo}`;
  const isWide = photoCat.layout === 'wide';
  const portrait = `<img src="${img}-640.webp" srcset="${portraitSrcset(up, photoCat.photo)}" sizes="(min-width: 900px) 38vw, 100vw" width="1000" height="1250" alt="${esc(photoCat.photoAlt)}" fetchpriority="high" decoding="async">`;
  const widePhoto = `<figure class="wide wide--page">
        <img src="${img}-800.webp" srcset="${img}-800.webp 800w, ${img}-1200.webp 1200w, ${img}-1800.webp 1800w" sizes="(min-width: 1296px) 1128px, 90vw" width="1800" height="1200" alt="${esc(photoCat.photoAlt)}" fetchpriority="high" decoding="async">
      </figure>`;
  const priceHtml = groups.map((g, n) => `<section class="group group--menu" aria-labelledby="m-${n + 1}">
<h2 id="m-${n + 1}">${esc(g.title)}</h2>
${list(g)}
</section>`).join('\n');
  const page = {
    path,
    title: s.title,
    description: s.description,
    kind: 'service',
    name: s.name,
    crumb: s.name,
    parent: s.parent,
    photo: photoCat.photo,
    layout: photoCat.layout,
    serviceName: s.name,
    offerItems,
    faqs: s.faqs || [],
  };
  return `<!DOCTYPE html>
<html lang="en-AU">
<!-- Written by scripts/build.mjs from data/content.json and data/menu.json. Do not edit this file by hand. -->
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${head(page, up)}
</head>
<body class="has-bookbar">
<a class="skip" href="#main">Skip to content</a>

${header(path, up)}

<main id="main">
  <section class="phero${isWide ? ' phero--plain phero--wide' : ''}">
    <div class="wrap phero__in">
      <div class="phero__text">
        <p class="label crumb"><a href="${up}services/">Services</a><span aria-hidden="true">/</span><a href="${up}${parent.slug}/">${esc(parent.name)}</a><span aria-hidden="true">/</span><span>${esc(s.name)}</span></p>
        <h1>${esc(s.h1)}</h1>
        <p class="lede">${esc(s.answer)}</p>
      </div>
      ${isWide ? widePhoto : `<div class="phero__media">
        ${portrait}
      </div>`}
    </div>
  </section>

  <div class="wrap pricelist">
${priceHtml}
  </div>

${guideHtml(s, up, s.bookingName)}

  <section class="band section--tight">
    <div class="wrap cta reveal">
      <div>
        <p class="label">Opening soon</p>
        <h2>292 Smith Street, Collingwood</h2>
      </div>
      <a class="btn" href="${bookHref(up, s.bookingName)}" data-book>Book this service</a>
    </div>
  </section>
</main>

${footer(path, up)}
</body>
</html>
`;
};

const pageMeta = (page) => {
  const faqs = page.path === '' || page.path === 'about/' || page.path === 'book/' || page.path === 'services/'
    ? []
    : [];
  const kind = page.path === '' ? 'home' : page.path === 'services/' ? 'page' : 'page';
  const namesMap = { 'services/': 'Services', 'about/': 'About', 'book/': 'Book' };
  return {
    ...page,
    kind,
    name: namesMap[page.path] || 'Genesis Beauty Lounge',
    crumb: namesMap[page.path],
    lcp: page.path === 'about/' ? 'about' : '',
    faqs,
  };
};

/* ---------- Write ---------- */
const written = [];
const write = (p, text) => {
  mkdirSync(join(ROOT, dirname(p)), { recursive: true });
  if (existsSync(join(ROOT, p)) && read(p) === text) return;
  writeFileSync(join(ROOT, p), text);
  written.push(p);
};

for (const page of Object.values(site.pages)) {
  const file = page.path + 'index.html';
  const up = page.path ? '../' : '';
  const meta = pageMeta(page);
  const parts = {
    head: () => head(meta, up),
    header: () => header(page.path, up),
    footer: () => footer(page.path, up),
    tiles, names, contact,
    'booking-home': booking('home'),
    'booking-book': booking('book'),
    hours: hoursBlock,
    'hours-list': hoursList,
    'hero-media': heroMedia,
    'services-index': servicesIndex,
    'services-menu': servicesMenu,
  };
  let html = read(file).replace(/<!-- build:([\w-]+) -->[\s\S]*?<!-- \/build:\1 -->/g, (m, name) => {
    if (!parts[name]) throw new Error(`${file}: unknown part "${name}"`);
    return `<!-- build:${name} -->\n${parts[name]()}\n<!-- /build:${name} -->`;
  });
  html = html.replace(/ data-when="(number|no-number)"(?: hidden)?/g, (m, w) => ' ' + (w === 'number' ? withNumber : withoutNumber));
  write(file, html);
}
for (const c of cats) write(`${c.slug}/index.html`, categoryPage(c));
for (const s of services) write(`${s.slug}/index.html`, servicePage(s));
for (const c of categories.filter((x) => !cats.includes(x))) {
  if (existsSync(join(ROOT, c.slug, 'index.html'))) { rmSync(join(ROOT, c.slug), { recursive: true }); written.push(`${c.slug}/ (removed)`); }
}

write('404.html', `<!DOCTYPE html>
<html lang="en-AU">
<!-- Written by scripts/build.mjs. Do not edit this file by hand. -->
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${head({ path: '404.html', title: 'Page Not Found | Genesis Beauty Lounge', description: 'This page could not be found. Visit the Genesis Beauty Lounge home page.', noindex: true, kind: 'page', name: 'Page not found', crumb: 'Page not found' }, site.baseUrl)}
</head>
<body class="no-bookbar">
<a class="skip" href="#main">Skip to content</a>

${header('404', site.baseUrl)}

<main id="main">
  <section class="phero phero--plain">
    <div class="wrap phero__in">
      <div class="phero__text">
        <p class="label">Page not found</p>
        <h1>We could not find that page</h1>
        <p class="lede">The address may have changed or been typed differently.</p>
        <div class="actions">
          <a class="btn" href="${site.baseUrl}">Go to the home page</a>
          <a class="link" href="${site.baseUrl}services/">See the services</a>
        </div>
      </div>
    </div>
  </section>
</main>

${footer('404', site.baseUrl)}
</body>
</html>
`);

const paths = [...Object.values(site.pages).map((p) => p.path), ...cats.map((c) => c.slug + '/'), ...services.map((s) => s.slug + '/')];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${site.baseUrl}${p}</loc><lastmod>${LASTMOD}</lastmod></url>`).join('\n')}
</urlset>
`);

write('robots.txt', `User-agent: *
Allow: /

User-agent: Googlebot
Allow: /

User-agent: Bingbot
Allow: /

User-agent: GPTBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

Sitemap: ${site.baseUrl}sitemap.xml
`);

const llmsPrices = () => {
  const lines = [];
  for (const c of cats) {
    lines.push(`## ${c.name}${isSoon(c) ? ' (coming soon)' : ''}`);
    if (isSoon(c)) {
      lines.push(c.comingSoon.text);
      lines.push('');
      continue;
    }
    for (const g of c.groups.filter(visible)) {
      if (off(g)) {
        lines.push(`### ${g.comingSoon.title || g.title}`);
        lines.push(g.comingSoon.text);
        continue;
      }
      lines.push(`### ${g.title}`);
      for (const i of g.items) {
        const extra = [i.duration, i.note].filter(Boolean).join(', ');
        lines.push(`- ${i.name}${extra ? ` (${extra})` : ''}: ${money(i.price)}`);
      }
    }
    lines.push(`Page: ${site.baseUrl}${c.slug}/`);
    lines.push('');
  }
  for (const s of services) {
    lines.push(`## ${s.name}`);
    lines.push(s.answer);
    lines.push(`Page: ${site.baseUrl}${s.slug}/`);
    lines.push('');
  }
  return lines.join('\n');
};

write('llms.txt', `# Genesis Beauty Lounge

Genesis Beauty Lounge is a beauty salon opening soon at 292 Smith Street, Collingwood VIC 3066, Australia.

- Name: Genesis Beauty Lounge
- Address: 292 Smith Street, Collingwood VIC 3066, Australia
- Hours: Monday to Friday 10 am to 7 pm, Saturday 9 am to 6 pm, Sunday 9 am to 3 pm
- Company: Anam Wasim Pty. Ltd, ABN 33 704 651 767
- Status: opening soon. No opening date is published yet.${number ? `\n- Phone and WhatsApp: ${localNumber(number)} (+${number})` : ''}${site.email ? `\n- Email: ${site.email}` : ''}
- Website: ${site.baseUrl}
- Book: ${site.baseUrl}book/
- Coming soon, not bookable: Nail Bar and Japanese Head Spa.

Nearby suburbs often mentioned: Fitzroy, Abbotsford, Clifton Hill, Carlton and Richmond. Tram route 86 runs along Smith Street. Stop 19 Johnston Street and Smith Street is a short walk from 292 Smith Street.

${llmsPrices()}
`);

const countGroup = (g) => g.items.reduce((s, i) => s + (i.prices ? i.prices.length : 1), 0);
const count = (c) => c.groups.reduce((t, g) => t + countGroup(g), 0);
let all = 0, shown = 0;
for (const c of categories) {
  const hidden = off(c) ? count(c) : c.groups.filter(off).reduce((t, g) => t + countGroup(g), 0);
  all += count(c);
  shown += count(c) - hidden;
  console.log(`${String(count(c)).padStart(4)}  ${c.name}${hidden ? ` (${hidden} hidden${cats.includes(c) ? ', coming soon' : ', category not on the site'})` : ''}`);
}
console.log(`${String(all).padStart(4)}  prices in data/menu.json, ${shown} shown on the site`);
console.log(number ? `Phone number: ${localNumber(number)}` : 'Phone number: none yet, the site shows "Bookings open soon"');
console.log(written.length ? `Updated: ${written.join(', ')}` : 'Pages already up to date.');
