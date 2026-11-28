/*
 * Antidote deck engine. Vanilla JS, no dependencies, works from file://.
 *
 * Keys: ← → Space PgUp PgDn Home End (navigate, reveal fragments first) · F fullscreen · O overview
 *       N speaker notes · D dark/light theme · Esc closes overlays · ?print renders every slide stacked.
 * Hash: #/N (1-based). Clicking [data-goto="<slide-id>"] or [data-goto="session:N"] jumps there.
 * Test API: window.deck = { go(n), goTo(target), next(), prev(), revealAll(), setTheme(name?),
 *                           count (getter), current (getter) }. go() and current are 1-based.
 */
(function () {
  'use strict';

  var W = 1920;
  var H = 1080;
  var THEME_KEY = 'antidoto-deck-theme';
  var root = document.documentElement;
  var stage = document.getElementById('stage');
  var deckEl = document.getElementById('deck');
  var chip = document.getElementById('chip');
  var progressBar = document.querySelector('.progress__bar');
  var counter = document.getElementById('counter');
  var announcer = document.getElementById('announcer');
  var EN = /^en\b/i.test(document.documentElement.lang || '');
  var overview = document.getElementById('overview');
  var overviewGrid = document.getElementById('overview-grid');
  var notesOverlay = document.getElementById('notes');
  var notesTitle = document.getElementById('notes-title');
  var notesBody = document.getElementById('notes-body');

  if (!stage || !deckEl) return;

  var slides = Array.prototype.slice.call(deckEl.querySelectorAll('section.slide'));

  // Title anchoring: keep the <h2> at one fixed spot on every slide (wayfinding) and centre the
  // rest of the in-flow content in the space below it. Slides with an <h1> (cover, hook, closing),
  // `.slide--center` or `.slide--top`, or without a direct-child <h2>, keep their own layout.
  slides.forEach(function (s) {
    if (s.classList.contains('slide--center') || s.classList.contains('slide--top')) return;
    var kids = Array.prototype.slice.call(s.children);
    var title = kids.filter(function (el) { return el.tagName === 'H2'; })[0];
    if (!title) return;
    var body = kids.slice(kids.indexOf(title) + 1).filter(function (el) {
      if (el.tagName === 'ASIDE' || el.classList.contains('float')) return false;
      var cs = window.getComputedStyle(el);
      return cs.position !== 'absolute' && cs.position !== 'fixed' && cs.display !== 'none';
    });
    if (!body.length) return;
    var wrap = document.createElement('div');
    wrap.className = 'slide__body';
    title.parentNode.insertBefore(wrap, body[0]);
    body.forEach(function (el) { wrap.appendChild(el); });
    s.classList.add('has-body');
  });

  var steps = slides.map(function (s) {
    return Array.prototype.slice.call(s.querySelectorAll('[data-step]'));
  });
  var index = -1;
  var overviewBuilt = false;
  var pointerTimer = null;
  var touchStart = null;

  function pad(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function clamp(n) {
    return Math.max(0, Math.min(slides.length - 1, n));
  }

  function isOn(el) {
    return el.classList.contains('is-on');
  }

  /* ---------- scale to fit ---------- */
  function fit() {
    if (root.classList.contains('print-all')) {
      stage.style.removeProperty('--s');
      return;
    }
    var s = Math.min(window.innerWidth / W, window.innerHeight / H);
    stage.style.setProperty('--s', String(s > 0 ? s : 1));
  }

  /* ---------- theme ---------- */
  function effectiveTheme() {
    var explicit = root.getAttribute('data-theme');
    if (explicit === 'dark' || explicit === 'light') return explicit;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function setTheme(name) {
    if (name !== 'dark' && name !== 'light') name = effectiveTheme() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', name);
    try {
      localStorage.setItem(THEME_KEY, name);
    } catch (err) { /* storage blocked: the theme still applies for this view */ }
    return name;
  }

  /* ---------- chrome: chip, progress, counter, announcer, hash ---------- */
  function renderChrome() {
    var s = slides[index];
    var session = s.getAttribute('data-session') || '0';
    var block = s.getAttribute('data-block');
    stage.setAttribute('data-session', session);

    chip.textContent = '';
    if (block) {
      var num = document.createElement('span');
      num.className = 'chip__num';
      num.textContent = block;
      chip.appendChild(num);
    }
    chip.appendChild(document.createTextNode(session === '0' ? (EN ? 'Introduction' : 'Introducción') : (EN ? 'Session ' : 'Sesión ') + session));

    progressBar.style.setProperty('--p', String((index + 1) / slides.length));
    counter.textContent = pad(index + 1) + ' / ' + pad(slides.length);
  }

  function writeHash() {
    var h = '#/' + (index + 1);
    if (location.hash !== h) {
      try {
        history.replaceState(null, '', h);
      } catch (err) { /* sandboxed frames: hash sync is optional */ }
    }
  }

  /* ---------- steps (fragments) ---------- */
  function setSteps(i, mode) {
    steps[i].forEach(function (el) {
      if (mode === 'all') el.classList.add('is-on');
      else el.classList.remove('is-on');
    });
  }

  function revealAll() {
    if (index < 0) return;
    steps[index].forEach(function (el) {
      el.classList.add('is-on');
    });
  }

  /* ---------- navigation ---------- */
  function goIndex(n, opts) {
    opts = opts || {};
    var target = clamp(n);
    if (target === index && !opts.force) {
      if (opts.reveal === 'all') revealAll();
      return;
    }
    if (index >= 0) slides[index].classList.remove('is-current');
    var backwards = index >= 0 && target < index;
    index = target;
    slides[index].classList.add('is-current');
    setSteps(index, backwards || opts.reveal === 'all' ? 'all' : 'none');

    renderChrome();
    writeHash();
    if (announcer.textContent !== (slides[index].getAttribute('data-title') || '')) {
      announcer.textContent = slides[index].getAttribute('data-title') || '';
    }
    if (!notesOverlay.hidden) renderNotes();
    if (!overview.hidden) highlightOverview();
  }

  function next() {
    var pending = steps[index].filter(function (el) {
      return !isOn(el);
    })[0];
    if (pending) {
      pending.classList.add('is-on');
      return;
    }
    goIndex(index + 1);
  }

  function prev() {
    var shown = steps[index].filter(isOn);
    if (shown.length) {
      shown[shown.length - 1].classList.remove('is-on');
      return;
    }
    goIndex(index - 1, { reveal: 'all' });
  }

  function resolveGoto(target) {
    var m = /^session:(\d)$/.exec(target || '');
    var found = -1;
    for (var i = 0; i < slides.length && found < 0; i++) {
      if (m ? slides[i].getAttribute('data-session') === m[1] : slides[i].id === target) found = i;
    }
    if (found >= 0) {
      closeOverlays();
      goIndex(found);
    }
    return found >= 0;
  }

  /* ---------- overlays ---------- */
  function buildOverview() {
    if (overviewBuilt) return;
    overviewBuilt = true;
    slides.forEach(function (s, i) {
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'ov-card';
      card.setAttribute('data-session', s.getAttribute('data-session') || '0');
      card.setAttribute('data-index', String(i));

      var num = document.createElement('span');
      num.className = 'ov-card__num';
      num.textContent = pad(i + 1);
      var title = document.createElement('span');
      title.className = 'ov-card__title';
      title.textContent = s.getAttribute('data-title') || '';

      card.appendChild(num);
      card.appendChild(title);
      overviewGrid.appendChild(card);
    });
  }

  function highlightOverview() {
    var cards = overviewGrid.querySelectorAll('.ov-card');
    Array.prototype.forEach.call(cards, function (card, i) {
      card.setAttribute('aria-current', i === index ? 'true' : 'false');
    });
  }

  function openOverview() {
    closeOverlays();
    buildOverview();
    highlightOverview();
    overview.hidden = false;
    var current = overviewGrid.querySelector('.ov-card[aria-current="true"]');
    if (current) current.focus();
  }

  function renderNotes() {
    var s = slides[index];
    var source = s.querySelector('.notes');
    notesTitle.textContent = (EN ? 'Notes · ' : 'Notas · ') + (s.getAttribute('data-title') || '');
    notesBody.innerHTML = source ? source.innerHTML : '<p>Esta diapositiva no tiene notas.</p>';
  }

  function openNotes() {
    closeOverlays();
    renderNotes();
    notesOverlay.hidden = false;
  }

  function closeOverlays() {
    var wasOpen = !overview.hidden || !notesOverlay.hidden;
    overview.hidden = true;
    notesOverlay.hidden = true;
    return wasOpen;
  }

  function toggleOverview() {
    if (overview.hidden) openOverview();
    else closeOverlays();
  }

  function toggleNotes() {
    if (notesOverlay.hidden) openNotes();
    else closeOverlays();
  }

  function toggleFullscreen() {
    try {
      var p;
      if (!document.fullscreenElement) {
        p = root.requestFullscreen && root.requestFullscreen();
      } else if (document.exitFullscreen) {
        p = document.exitFullscreen();
      }
      if (p && p.catch) p.catch(function () { /* fullscreen refused: ignore */ });
    } catch (err) { /* not supported: ignore */ }
  }

  function runAction(action) {
    if (action === 'prev') prev();
    else if (action === 'next') next();
    else if (action === 'overview') toggleOverview();
    else if (action === 'notes') toggleNotes();
    else if (action === 'theme') setTheme();
  }

  /* ---------- input ---------- */
  stage.addEventListener('click', function (e) {
    var t = e.target;
    if (!(t instanceof Element)) return;

    var goto = t.closest('[data-goto]');
    if (goto) {
      e.preventDefault();
      resolveGoto(goto.getAttribute('data-goto'));
      return;
    }
    var action = t.closest('[data-action]');
    if (action) {
      runAction(action.getAttribute('data-action'));
      return;
    }
    var card = t.closest('.ov-card');
    if (card) {
      closeOverlays();
      goIndex(Number(card.getAttribute('data-index')));
      return;
    }
    if (t.closest('.overlay')) {
      if (t.classList.contains('overlay')) closeOverlays();
      return;
    }
    // presenter click advances, but never while selecting text or using controls
    if (t.closest('a, button, summary, details, input, textarea, select, label, pre, .toolbar')) return;
    if (window.getSelection && String(window.getSelection())) return;
    next();
  });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target;
    if (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName))) return;

    var key = e.key;
    var overviewOpen = !overview.hidden;

    if (key === 'Escape') {
      if (closeOverlays()) e.preventDefault();
      return;
    }
    // the grid owns arrows and space while it is open; notes follow the slides
    if (overviewOpen && !/^[oOdDfF]$/.test(key)) return;

    var interactive = t && t.closest && t.closest('button, a, summary, [role="button"]');
    switch (key) {
      case 'ArrowRight':
      case 'PageDown':
        e.preventDefault();
        next();
        break;
      case 'ArrowLeft':
      case 'PageUp':
        e.preventDefault();
        prev();
        break;
      case ' ':
      case 'Spacebar':
        if (interactive) return; // keep native activation for buttons, summaries and links
        e.preventDefault();
        if (e.shiftKey) prev();
        else next();
        break;
      case 'Home':
        e.preventDefault();
        goIndex(0);
        break;
      case 'End':
        e.preventDefault();
        goIndex(slides.length - 1);
        break;
      case 'f':
      case 'F':
        toggleFullscreen();
        break;
      case 'o':
      case 'O':
        toggleOverview();
        break;
      case 'n':
      case 'N':
        toggleNotes();
        break;
      case 'd':
      case 'D':
        setTheme();
        break;
      default:
        return;
    }
  });

  stage.addEventListener('pointermove', function () {
    stage.classList.add('is-pointer');
    clearTimeout(pointerTimer);
    pointerTimer = setTimeout(function () {
      stage.classList.remove('is-pointer');
    }, 2200);
  });

  // touch: horizontal swipe navigates; a plain tap falls through to the click handler
  stage.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch') touchStart = { x: e.clientX, y: e.clientY };
  });
  stage.addEventListener('pointerup', function (e) {
    if (e.pointerType !== 'touch' || !touchStart) return;
    var dx = e.clientX - touchStart.x;
    var dy = e.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0) next();
      else prev();
    }
  });
  stage.addEventListener('pointercancel', function () {
    touchStart = null;
  });

  window.addEventListener('hashchange', function () {
    var m = /^#\/(\d+)$/.exec(location.hash);
    if (m) goIndex(Number(m[1]) - 1);
  });
  window.addEventListener('resize', fit);
  window.addEventListener('beforeprint', function () {
    root.classList.add('print-all');
    fit();
  });
  window.addEventListener('afterprint', function () {
    if (!/[?&]print\b/.test(location.search)) root.classList.remove('print-all');
    fit();
  });

  /* ---------- public test/presenter API ---------- */
  window.deck = {
    go: function (n) {
      goIndex(Number(n) - 1);
    },
    goTo: resolveGoto,
    next: next,
    prev: prev,
    revealAll: revealAll,
    setTheme: setTheme,
  };
  Object.defineProperties(window.deck, {
    count: {
      enumerable: true,
      get: function () {
        return slides.length;
      },
    },
    current: {
      enumerable: true,
      get: function () {
        return index + 1;
      },
    },
  });

  /* ---------- boot ---------- */
  if (/[?&]print\b/.test(location.search)) root.classList.add('print-all');
  fit();
  if (slides.length) {
    var m = /^#\/(\d+)$/.exec(location.hash);
    goIndex(m ? Number(m[1]) - 1 : 0, { force: true });
  }
})();
