/* Genesis Beauty Lounge. One small script for every page. */
(function () {
  'use strict';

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
  if (pop && typeof pop.showModal === 'function') {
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

  /* Booking request form (Formspree) */
  var forms = doc.querySelectorAll('form[data-request]');
  Array.prototype.forEach.call(forms, function (form) {
    var status = form.querySelector('.form__status');
    var button = form.querySelector('button[type="submit"]');
    function say(text, isError) {
      status.textContent = text;
      status.classList.toggle('is-error', !!isError);
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var action = form.getAttribute('action') || '';
      if (action.indexOf('FORMSPREE_ID') !== -1) {
        say('This is a preview. The form is not connected yet, so nothing was sent.', true);
        return;
      }
      button.disabled = true;
      say('Sending your request.');
      fetch(action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
        .then(function (res) {
          if (!res.ok) throw new Error('Request failed');
          form.reset();
          if (form.hasAttribute('data-thanks')) form.classList.add('is-sent');
          say(form.getAttribute('data-thanks') || 'Thank you. Your request has been sent. We will be in touch to confirm a time.');
        })
        .catch(function () {
          say('Sorry, your request could not be sent. Please try again in a moment.', true);
        })
        .then(function () { button.disabled = false; });
    });
  });
})();
