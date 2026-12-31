#!/usr/bin/env node
/* Genesis Beauty Lounge: page generator. No packages to install.
   Run it from anywhere after changing data/menu.json, data/site.json or the phone number
   at the top of assets/js/main.js:

     node scripts/build.mjs

   It writes every price into the pages as plain HTML. Nothing is loaded in the browser.
   - Home, Services, About and Book: only the parts between <!-- build:... --> and
     <!-- /build:... --> are replaced. Everything else in those files is edited by hand.
   - The category pages, 404.html, sitemap.xml and robots.txt are written in full. Do not edit them by hand. */
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const { settings, categories } = JSON.parse(read('data/menu.json'));
const site = JSON.parse(read('data/site.json'));
const brand = site.brand;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const hash = (p) => createHash('md5').update(readFileSync(join(ROOT, p))).digest('hex').slice(0, 8);
const money = (n) => '$' + n;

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

/* Width and height of each logo file, read from the file so a new logo is never stretched */
const size = (file) => { const png = readFileSync(join(ROOT, file)); return [png.readUInt32BE(16), png.readUInt32BE(20)]; };

/* ---------- Shared parts ---------- */
/* The header uses the wide logo (emblem beside the name). The footer uses the stacked logo
   (emblem above the name) when data/site.json lists one, otherwise the wide logo again. */
const picture = (up, webp1, webp2, png, attrs) => {
  const [w, h] = size(png);
  return `<picture><source type="image/webp" srcset="${up}${webp1} 1x, ${up}${webp2} 2x"><img src="${up}${png}" width="${w}" height="${h}" alt="Genesis Beauty Lounge"${attrs}></picture>`;
};
const logo = (up, attrs = '') => picture(up, brand.logoWebp1x, brand.logoWebp2x, brand.logoPng, attrs);
const logoStacked = (up, attrs = '') => (brand.logoStackedPng
  ? picture(up, brand.logoStackedWebp1x, brand.logoStackedWebp2x, brand.logoStackedPng, attrs)
  : logo(up, attrs));

const schema = () => JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'BeautySalon',
  name: 'Genesis Beauty Lounge',
  url: site.baseUrl,
  image: site.baseUrl + brand.shareImage,
  ...(number ? { telephone: '+' + number } : {}),
  address: { '@type': 'PostalAddress', streetAddress: '292 Smith Street', addressLocality: 'Collingwood', addressRegion: 'VIC', postalCode: '3066', addressCountry: 'AU' },
  ...(site.hours && site.hours.length ? { openingHoursSpecification: site.hours.map((h) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: h.schemaDays, opens: h.opens, closes: h.closes })) } : {}),
  hasOfferCatalog: {
    '@type': 'OfferCatalog',
    name: 'Services',
    itemListElement: available.map((c) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: c.name, url: `${site.baseUrl}${c.slug}/` } })),
  },
}).replace(/</g, '\\u003c');

const head = (page, up) => {
  const url = site.baseUrl + page.path;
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
${page.path === '' ? heroPreload() + '\n' : ''}<link rel="preload" href="${up}assets/fonts/cormorant-garamond-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${up}assets/fonts/jost-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}assets/css/style.css?v=${hash('assets/css/style.css')}">
<script type="application/ld+json">${schema()}</script>`;
};

/* ---------- Home hero: three portraits, the first one in the HTML, the others added by the script ---------- */
const heroSizes = '(min-width: 900px) 54vw, 100vw';
const heroSet = (h) => [800, 1200, 1800].map((w) => `${h.image}-${w}.webp ${w}w`).join(', ');
const heroPreload = () => `<link rel="preload" as="image" href="${site.hero[0].image}-1200.webp" imagesrcset="${heroSet(site.hero[0])}" imagesizes="${heroSizes}">`;
const heroMedia = () => {
  const [first, ...rest] = site.hero;
  const slides = rest.map((h) => ({ src: `${h.image}-1200.webp`, srcset: heroSet(h), sizes: heroSizes, alt: h.alt }));
  return `<div class="hero__media" data-slides="${esc(JSON.stringify(slides))}">
  <img src="${first.image}-1200.webp" srcset="${heroSet(first)}" sizes="${heroSizes}" width="${first.width || 1800}" height="${first.height || 1200}" alt="${esc(first.alt)}" fetchpriority="high" decoding="async">
</div>`;
};

/* ---------- Pop up (every page except Book). Its words and timing are in data/site.json.
   main.js opens it only when there is a phone number ---------- */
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

/* Opening hours, from "hours" in data/site.json. Leave the list empty and they are not shown. */
const hasHours = () => !!(site.hours && site.hours.length);
const hoursList = () => (hasHours() ? `<dl class="hours">
${site.hours.map((h) => `  <div><dt>${esc(h.days)}</dt><dd>${esc(h.time)}</dd></div>`).join('\n')}
</dl>` : '');
const hoursBlock = () => (hasHours() ? `<div class="hours-block">\n<p class="label">Opening hours</p>\n${hoursList()}\n</div>` : '');

const cur = (on) => (on ? ' aria-current="page"' : '');
const chevron = '<svg viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';

const header = (path, up) => {
  const inServices = path === 'services/' || cats.some((c) => path === c.slug + '/');
  const links = (pad) => [
    ...cats.map((c) => `${pad}<li><a href="${up}${c.slug}/"${cur(path === c.slug + '/')}><span>${esc(c.name)}</span>${soonTag(c)}</a></li>`),
    `${pad}<li><a href="${up}services/"${cur(path === 'services/')}><span>All services and prices</span></a></li>`,
  ].join('\n');
  return `<header class="header">
  <div class="wrap header__in">
    <a class="brand" href="${up || './'}">${logo(up)}</a>
    <div class="header__right">
      <nav class="nav" aria-label="Main">
        <ul>
          <li class="nav__item">
            <button class="nav__toggle${inServices ? ' is-current' : ''}" type="button" aria-expanded="false" aria-controls="nav-services">Services${chevron}</button>
            <ul class="nav__sub" id="nav-services">
${links('              ')}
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
${links('          ')}
        </ul>
      </details>
    </li>
    <li><a href="${up}about/"${cur(path === 'about/')}>About</a></li>
    <li><a href="${up}book/" data-book${cur(path === 'book/')}>Book</a></li>
  </ul>
  <div class="panel__foot">
    <span class="label">Opening soon</span>
    <address>292 Smith Street<br>Collingwood VIC 3066</address>
  </div>
</nav>`;
};

/* Pages with no pop up and no booking bar */
const bare = (path) => path === 'book/' || path === '404';

const footer = (path, up) => {
  const home = up || './';
  return `<footer class="footer">
  <div class="wrap">
    <div class="footer__top">
      <div class="footer__brand">
        <a href="${home}">${logoStacked(up, ' loading="lazy" decoding="async"')}</a>
        <span class="label">Opening soon</span>
        <address>292 Smith Street<br>Collingwood VIC 3066</address>
        ${phone()}
        ${hoursList()}
      </div>
      <div class="footer__cols">
        <nav aria-label="Services">
          <h2>Services</h2>
          <ul>
${cats.map((c) => `            <li><a href="${up}${c.slug}/"><span>${esc(c.name)}${soonTag(c)}</span></a></li>`).join('\n')}
          </ul>
        </nav>
        <nav aria-label="Pages">
          <h2>Lounge</h2>
          <ul>
            <li><a href="${home}">Home</a></li>
            <li><a href="${up}services/">All services</a></li>
            <li><a href="${up}about/">About</a></li>
            <li><a href="${home}#find-us">Find us</a></li>
            <li><a href="${up}book/" data-book>Book</a></li>
          </ul>
        </nav>
      </div>
    </div>
    <div class="footer__base">
      <p>&copy; Genesis Beauty Lounge. Images are for atmosphere only.</p>
      <p>Website by <a href="https://nextdigitalevel.com">Next Digital Level</a></p>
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

/* ---------- Price lists ---------- */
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

/* Package cards: name and price, then the duration and description, then small tags */
const card = (i) => {
  const text = [i.duration ? `<span class="card__time">${esc(i.duration)}</span>` : '', i.description ? esc(i.description) : ''].filter(Boolean).join(' ');
  return `<li class="card">
    <div class="card__top"><h3 class="card__name">${esc(i.name)}</h3> <span class="card__price">${money(i.price)}</span></div>${text ? `\n    <p class="card__text">${text}</p>` : ''}${i.tags && i.tags.length ? `\n    <ul class="tags">${i.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
  </li>`;
};
const cards = (g) => `<ul class="cards">\n${g.items.map((i) => '  ' + card(i)).join('\n')}\n</ul>`;

/* One group: its heading and price list, or its Coming soon card while its setting is off.
   A group whose setting is off and that has no "comingSoon" words is left out altogether. */
const visible = (g) => !off(g) || !!g.comingSoon;
const groupTitle = (g) => (off(g) ? g.comingSoon.title : g.title);
const groupBody = (g, tag, layout) => (off(g)
  ? `<div class="note-card note-card--small">\n  <${tag}>${esc(g.comingSoon.heading)}</${tag}>\n  <p>${esc(g.comingSoon.text)}</p>\n</div>`
  : layout === 'cards' ? cards(g) : list(g));
const key = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* Thin line icons for the signature services, one consistent set */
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

/* Services page: every category once, with its groups */
const servicesIndex = () => `<nav class="index" aria-label="Service categories">
  <ul>
${cats.map((c) => `    <li><a href="#${c.slug}">${esc(c.shortName)}</a></li>`).join('\n')}
  </ul>
</nav>`;

const servicesMenu = () => cats.map((c) => {
  const other = c.alsoShow && categories.find((x) => x.slug === c.alsoShow.category);
  const body = isSoon(c)
    ? soonCard(c, 'h3')
    : (c.priceLabel ? `<p class="label prices-label">${esc(c.priceLabel)}</p>\n` : '') +
      c.groups.filter(visible).map((g) => `<section class="sub">\n<h3>${esc(groupTitle(g))}</h3>\n${groupBody(g, 'h4')}\n</section>`).join('\n') +
      (other ? `\n<p class="group__note">${esc(c.alsoShow.servicesNote)} <a href="#${other.slug}">${esc(other.name)}</a>.</p>` : '');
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

/* Home page tiles */
/* The grid picks its desktop columns from the number of tiles so no space is left empty:
   five per row when the count divides by five, else three or four. On phones and tablets
   it is two per row, and with an odd count the last tile runs the full width. */
const tiles = () => {
  const n = cats.length;
  const cols = n % 5 === 0 ? 5 : n % 3 === 0 ? 3 : n % 4 === 0 ? 4 : 3;
  return `<div class="tiles tiles--${cols}">
${cats.map((c, k) => {
  const t = `assets/img/${c.tile}`;
  const last = n % 2 === 1 && k === n - 1;
  const sizes = cols === 5 ? '(min-width: 1280px) 210px, (min-width: 1024px) 18vw, 46vw' : `(min-width: 1280px) 390px, (min-width: 1024px) 31vw, ${last ? '92vw' : '46vw'}`;
  return `  <a class="tile${last ? ' tile--last' : ''} reveal" href="${c.slug}/">
    <img src="${t}-480.webp" srcset="${t}-480.webp 480w, ${t}-800.webp 800w" sizes="${sizes}" width="800" height="1000" alt="${esc(c.tileAlt)}" loading="lazy" decoding="async">
    <span class="tile__label">${esc(c.shortName)}${soonTag(c, 'tile__sub')}</span>
  </a>`;
}).join('\n')}
</div>`;
};

/* Booking form: only the categories that can be booked. "bookingName" replaces the name in the list. */
const options = () => `<option value="" selected disabled>Choose a service</option>
${available.map((c) => `<option value="${esc(c.bookingName || c.name)}">${esc(c.bookingName || c.name)}</option>`).join('\n')}`;

/* Booking: the form, which opens WhatsApp, or a short notice while there is no number */
const booking = (id) => () => `<div class="soon-card" ${withoutNumber}>
  <p class="soon-card__title">Bookings open soon.</p>
  <p>Visit us at 292 Smith Street, Collingwood VIC 3066.</p>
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

/* ---------- Category pages ---------- */
const categoryPage = (raw) => {
  const c = info(raw);
  const path = c.slug + '/';
  const up = '../';
  const img = `${up}assets/img/${c.photo}`;
  const groups = [...c.groups.filter(visible), ...extraGroups(c)];
  /* The photo. "photoWide" is a landscape crop of the same photo for phones and tablets. */
  const portrait = `<img src="${img}-640.webp" srcset="${img}-400.webp 400w, ${img}-640.webp 640w, ${img}-1000.webp 1000w" sizes="(min-width: 900px) 38vw, 100vw" width="1000" height="1250" alt="${esc(c.photoAlt)}" fetchpriority="high" decoding="async">`;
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
  /* "layout": "wide" puts one landscape photo under the heading in place of the portrait at the side */
  const isWide = c.layout === 'wide';
  const widePhoto = `<figure class="wide wide--page">
        <img src="${img}-1200.webp" srcset="${img}-800.webp 800w, ${img}-1200.webp 1200w, ${img}-1800.webp 1800w" sizes="(min-width: 1296px) 1128px, 90vw" width="1800" height="1200" alt="${esc(c.photoAlt)}" fetchpriority="high" decoding="async">
      </figure>`;
  return `<!DOCTYPE html>
<html lang="en-AU">
<!-- Written by scripts/build.mjs from data/menu.json. Do not edit this file by hand. -->
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${head({ path, title: c.title, description: c.description }, up)}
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
        <p class="lede">${esc(c.intro)}</p>
      </div>
      ${isWide ? widePhoto : `<div class="phero__media"${c.photoPosition ? ` style="--photo-pos: ${esc(c.photoPosition)}"` : ''}>
        ${photo}
      </div>`}
    </div>
  </section>

  <div class="wrap pricelist">
${menu}
  </div>

  <section class="band section--tight">
    <div class="wrap cta reveal">
      <div>
        <p class="label">Opening soon</p>
        <h2>292 Smith Street, Collingwood</h2>
      </div>
      <a class="btn" href="${up}book/" data-book>Book your first visit</a>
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
  const parts = {
    head: () => head(page, up),
    header: () => header(page.path, up),
    footer: () => footer(page.path, up),
    tiles, names, phone,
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
  /* Hand written lines that depend on the number: keep their hidden attribute right */
  html = html.replace(/ data-when="(number|no-number)"(?: hidden)?/g, (m, w) => ' ' + (w === 'number' ? withNumber : withoutNumber));
  write(file, html);
}
for (const c of cats) write(`${c.slug}/index.html`, categoryPage(c));
for (const c of categories.filter((x) => !cats.includes(x))) {
  if (existsSync(join(ROOT, c.slug, 'index.html'))) { rmSync(join(ROOT, c.slug), { recursive: true }); written.push(`${c.slug}/ (removed)`); }
}

/* 404 page. GitHub Pages serves it at any address, so its links and files use the full domain. */
write('404.html', `<!DOCTYPE html>
<html lang="en-AU">
<!-- Written by scripts/build.mjs. Do not edit this file by hand. -->
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${head({ path: '404.html', title: 'Page Not Found | Genesis Beauty Lounge', description: 'This page could not be found. Visit the Genesis Beauty Lounge home page.', noindex: true }, site.baseUrl)}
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

const paths = [...Object.values(site.pages).map((p) => p.path), ...cats.map((c) => c.slug + '/')];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${site.baseUrl}${p}</loc></url>`).join('\n')}
</urlset>
`);

write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site.baseUrl}sitemap.xml\n`);

/* ---------- Count ---------- */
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
