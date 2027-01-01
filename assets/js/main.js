/* Genesis Beauty Lounge. One small script for every page. */
(function () {
  'use strict';

  /* ------------------------------------------------------------------
     BUSINESS MOBILE NUMBER. Change it here, in this one place.
     International format, digits only, no + and no spaces.
     For example, 0400 000 000 is written '61400000000'.
     While it is empty the site shows "Bookings open soon" in place of
     the form. After changing it, run:  node scripts/build.mjs
     ------------------------------------------------------------------ */
  var WHATSAPP_NUMBER = '61478887162';

  /* ------------------------------------------------------------------
     BOOKING LINK. Change it here, in this one place.
     Leave it empty and every "Book" button opens the Book page.
     Paste the address of an online booking system between the quotes
     (for example 'https://example.com/your-salon') and every "Book"
     button on the site will open that instead.
     ------------------------------------------------------------------ */
  var BOOKING_URL = '';

  var doc = document;
  var root = doc.documentElement;

  /* Booking buttons */
  if (BOOKING_URL) {
    var bookLinks = doc.querySelectorAll('a[data-book]');
    for (var i = 0; i < bookLinks.length; i++) {
      bookLinks[i].setAttribute('href', BOOKING_URL);
      bookLinks[i].setAttribute('target', '_blank');
      bookLinks[i].setAttribute('rel', 'noopener');
    }
  }

  /* Phone number: 61400000000 is shown as 0400 000 000 */
  var number = WHATSAPP_NUMBER.replace(/\D/g, '');
  function localNumber(n) {
    if (n.indexOf('61') !== 0) return '+' + n;
    var l = '0' + n.slice(2);
    return l.charAt(1) === '4'
      ? l.replace(/^(\d{4})(\d{3})(\d+)$/, '$1 $2 $3')
      : l.replace(/^(\d{2})(\d{4})(\d+)$/, '$1 $2 $3');
  }
  function each(selector, fn) { Array.prototype.forEach.call(doc.querySelectorAll(selector), fn); }
  each('[data-when="number"]', function (el) { el.hidden = !number; });
  each('[data-when="no-number"]', function (el) { el.hidden = !!number; });
  if (number) {
    each('a[data-tel]', function (el) { el.href = 'tel:+' + number; });
    each('[data-tel-text]', function (el) { el.textContent = localNumber(number); });
    each('script[type="application/ld+json"]', function (el) {
      try {
        var data = JSON.parse(el.textContent);
        var salon = data['@graph'] ? data['@graph'].filter(function (n) { return n['@type'] === 'BeautySalon'; })[0] : data;
        if (salon) salon.telephone = '+' + number;
        el.textContent = JSON.stringify(data);
      } catch (e) { /* the built page already carries the number */ }
    });
  }

  /* Phone and tablet menu */
  var menuBtn = doc.querySelector('.menu-btn');
  var panel = doc.getElementById('menu');
  function setMenu(open) {
    root.classList.toggle('nav-open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  if (menuBtn && panel) {
    menuBtn.addEventListener('click', function () {
      setMenu(!root.classList.contains('nav-open'));
    });
    panel.addEventListener('click', function (e) {
      if (e.target.closest('a')) setMenu(false);
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth >= 1024 && root.classList.contains('nav-open')) setMenu(false);
    });
  }

  /* Desktop services list: opens on hover, click, tap, Enter or Space */
  var item = doc.querySelector('.nav__item');
  var toggle = item && item.querySelector('.nav__toggle');
  function setSub(open) {
    item.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  if (toggle) {
    toggle.addEventListener('click', function () {
      setSub(!item.classList.contains('is-open'));
    });
    doc.addEventListener('click', function (e) {
      if (!item.contains(e.target)) setSub(false);
    });
    item.addEventListener('focusout', function (e) {
      if (e.relatedTarget && !item.contains(e.relatedTarget)) setSub(false);
    });
  }

  doc.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    /* preventScroll: returning focus must not nudge the page under the sticky header */
    if (root.classList.contains('nav-open')) { setMenu(false); menuBtn.focus({ preventScroll: true }); }
    if (item && item.classList.contains('is-open')) { setSub(false); toggle.focus({ preventScroll: true }); }
  });

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Home hero: the first portrait is in the page. Once everything has loaded, the other
     portraits are added and fade slowly from one to the next. Not for reduced motion. */
  var hero = doc.querySelector('.hero__media[data-slides]');
  if (hero && !reduce) {
    window.addEventListener('load', function () {
      try {
        var slides = JSON.parse(hero.getAttribute('data-slides'));
        var left = slides.length;
        slides.forEach(function (sl) {
          var img = new Image();
          img.alt = sl.alt;
          img.decoding = 'async';
          img.onload = function () { if (--left === 0) hero.classList.add('is-fading'); };
          img.sizes = sl.sizes;
          img.srcset = sl.srcset;
          img.src = sl.src;
          hero.appendChild(img);
        });
      } catch (e) { /* the first portrait stays on its own */ }
    });
  }

  /* Pop up. Shown once, a few seconds after the first page a visitor opens, then not again
     for the number of days set in data/site.json. If the browser will not let us remember,
     it is not shown at all, so it can never come back on every page. */
  var pop = doc.getElementById('popup');
  if (pop && number && typeof pop.showModal === 'function') {
    var POP_KEY = 'gbl-opening-popup';
    var popDays = parseFloat(pop.getAttribute('data-days')) || 7;
    var popDelay = (parseFloat(pop.getAttribute('data-delay')) || 4) * 1000;
    var popBack = null;
    var popSeen = function () {
      try {
        var t = parseInt(window.localStorage.getItem(POP_KEY), 10);
        return !!t && Date.now() - t < popDays * 864e5;
      } catch (e) { return true; }
    };
    var popRemember = function () {
      try { window.localStorage.setItem(POP_KEY, String(Date.now())); return true; } catch (e) { return false; }
    };
    var popOpen = function () {
      if (pop.open) return;
      if (root.classList.contains('nav-open')) { window.setTimeout(popOpen, 1500); return; }
      if (!popRemember()) return;
      popBack = doc.activeElement;
      try { pop.showModal(); } catch (e) { return; }
      root.classList.add('popup-open');
      /* Start on the panel itself, so no button is ringed before the visitor uses the keyboard */
      var panel = pop.querySelector('.popup__in');
      if (panel) panel.focus({ preventScroll: true });
    };
    pop.addEventListener('click', function (e) {
      if (e.target === pop || e.target.closest('.popup__close')) pop.close();
    });
    pop.addEventListener('close', function () {
      root.classList.remove('popup-open');
      if (popBack && popBack.focus && popBack !== doc.body) popBack.focus({ preventScroll: true });
    });
    if (!popSeen()) window.setTimeout(popOpen, popDelay);
  }

  /* Gentle rise for sections below the first screen.
     Only what starts below the fold is hidden, and it is shown as soon as
     the page has scrolled far enough, even on a very fast scroll. */
  var waiting = [];
  function viewH() { return window.innerHeight || root.clientHeight; }
  function showReady() {
    var vh = viewH();
    waiting = waiting.filter(function (el) {
      if (el.getBoundingClientRect().top < vh * 0.9) { el.classList.remove('wait'); return false; }
      return true;
    });
    if (!waiting.length) {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    }
  }
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () { ticking = false; showReady(); });
  }
  if (!reduce) {
    var reveals = doc.querySelectorAll('.reveal');
    for (var r = 0; r < reveals.length; r++) {
      if (reveals[r].getBoundingClientRect().top > viewH() * 0.9) {
        reveals[r].classList.add('wait');
        waiting.push(reveals[r]);
      }
    }
    if (waiting.length) {
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll);
      window.addEventListener('beforeprint', function () {
        waiting.forEach(function (el) { el.classList.remove('wait'); });
        waiting = [];
      });
    }
  }

  /* Package filters. The buttons only show and hide whole sections. Every package is in the
     page, and without this script the buttons stay hidden and everything is shown. */
  var filters = doc.querySelector('[data-filters]');
  if (filters) {
    var filterButtons = filters.querySelectorAll('button[data-filter]');
    var filterGroups = doc.querySelectorAll('[data-group]');
    filters.hidden = false;
    filters.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-filter]');
      if (!btn) return;
      var want = btn.getAttribute('data-filter');
      Array.prototype.forEach.call(filterButtons, function (b) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      Array.prototype.forEach.call(filterGroups, function (g) {
        g.hidden = want !== 'all' && g.getAttribute('data-group') !== want;
        g.classList.remove('wait');
      });
    });
  }

  /* Prefill the booking service from ?service= on the Book page. */
  (function prefillService() {
    var want = '';
    try { want = new URLSearchParams(window.location.search).get('service') || ''; } catch (e) { return; }
    if (!want) return;
    each('select[name="service"]', function (sel) {
      var match = Array.prototype.find.call(sel.options, function (opt) { return opt.value === want; });
      if (!match) {
        match = doc.createElement('option');
        match.value = want;
        match.textContent = want;
        sel.appendChild(match);
      }
      sel.value = want;
    });
  })();

  /* Booking form and pop up: WhatsApp opens with the message already written.
     Nothing is sent or stored anywhere else. */
  function openWhatsApp(text) {
    var url = 'https://wa.me/' + number + '?text=' + encodeURIComponent(text);
    var win = window.open(url, '_blank');
    if (win) win.opener = null;
    else window.location.href = url;
  }
  each('form[data-whatsapp]', function (form) {
    function value(name) {
      var field = form.elements[name];
      return field ? field.value.trim() : '';
    }
    var name = form.elements.name;
    name.addEventListener('input', function () { name.setCustomValidity(''); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!number) return;
      if (!value('name')) {
        name.setCustomValidity('Please enter your name.');
        name.reportValidity();
        return;
      }
      if (form.getAttribute('data-whatsapp') === 'popup') {
        openWhatsApp('Hi Genesis Beauty Lounge, please let me know when you open. My name is ' + value('name') + '.');
        if (pop && pop.open) pop.close();
        return;
      }
      var lines = ['Hi Genesis Beauty Lounge, I would like to book.'];
      [['Name', 'name'], ['Service', 'service'], ['Preferred day', 'preferred_day'], ['Message', 'message']].forEach(function (f) {
        if (value(f[1])) lines.push(f[0] + ': ' + value(f[1]));
      });
      openWhatsApp(lines.join('\n'));
    });
  });
})();
