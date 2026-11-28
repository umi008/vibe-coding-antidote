/*
 * Quiz engine for quiz-sesion-N.html. Vanilla JS, no dependencies, works from file://.
 * Questions come from <script type="application/json" id="quiz-data">. Options are shuffled on every render
 * (page load and "Reintentar"), so the position of the correct answer is never a clue. Feedback appears only after
 * "Comprobar". The best score is per viewer and optional: localStorage is read and written inside try/catch, and the
 * page keeps a best score in memory when storage is blocked.
 */
(function () {
  'use strict';

  var LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
  var SVG_NS = 'http://www.w3.org/2000/svg';

  var dataEl = document.getElementById('quiz-data');
  var mainEl = document.getElementById('quiz');
  var listEl = document.getElementById('q-list');
  var finishBtn = document.getElementById('q-finish');
  var retryBtn = document.getElementById('q-retry');
  var progressText = document.getElementById('q-progress-text');
  var progressHint = document.getElementById('q-progress-hint');
  var bar = document.getElementById('q-bar');
  var resultEl = document.getElementById('q-result');
  var sealEl = document.getElementById('q-seal');
  var msgEl = document.getElementById('q-msg');
  var missedEl = document.getElementById('q-missed');
  var bestEl = document.getElementById('q-best');

  var data = readData();
  if (!data) {
    showError();
    return;
  }

  var total = data.questions.length;
  var storageKey = 'antidoto-quiz-best-s' + data.session;
  var memoryBest = null;
  var state = null;

  // ---------- data ----------

  function readData() {
    if (!dataEl) return null;
    try {
      var parsed = JSON.parse(dataEl.textContent);
      if (!parsed || !Array.isArray(parsed.questions) || parsed.questions.length === 0) return null;
      return parsed.questions.every(isValidQuestion) ? parsed : null;
    } catch (err) {
      return null;
    }
  }

  function isValidQuestion(q) {
    if (!q || typeof q.prompt !== 'string' || !Array.isArray(q.options) || q.options.length < 2) return false;
    var correct = q.options.filter(function (o) { return o && o.correct === true; }).length;
    return correct === 1 && typeof q.explanation === 'string' && q.explanation.length > 0;
  }

  function showError() {
    var notice = el('p', { class: 'q-notice', role: 'alert' }, 'No se pudo cargar el quiz: revisa el bloque quiz-data de esta página.');
    if (listEl) listEl.appendChild(notice);
  }

  // ---------- helpers ----------

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) { node.setAttribute(key, attrs[key]); });
    }
    appendAll(node, children);
    return node;
  }

  function appendAll(node, children) {
    if (children === undefined || children === null) return;
    (Array.isArray(children) ? children : [children]).forEach(function (child) {
      if (child === undefined || child === null) return;
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    });
  }

  function icon(id) {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'ico');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', '#' + id);
    svg.appendChild(use);
    return svg;
  }

  function shuffle(list) {
    for (var i = list.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  }

  function cardAt(qi) {
    return listEl.querySelector('[data-q="' + qi + '"]');
  }

  function correctIndexOf(q) {
    for (var i = 0; i < q.options.length; i++) {
      if (q.options[i].correct === true) return i;
    }
    return -1;
  }

  function joinSpanish(items) {
    if (items.length <= 1) return items.join('');
    return items.slice(0, -1).join(', ') + ' y ' + items[items.length - 1];
  }

  // ---------- state ----------

  function newState() {
    return {
      // orders[qi] lists the source indexes in the order they are shown; reshuffled on every render.
      orders: data.questions.map(function (q) {
        return shuffle(q.options.map(function (_, idx) { return idx; }));
      }),
      answers: data.questions.map(function () {
        return { picked: null, checked: false, right: false };
      }),
      checkedCount: 0,
      hits: 0
    };
  }

  // ---------- rendering ----------

  function render() {
    listEl.textContent = '';
    data.questions.forEach(function (q, qi) {
      listEl.appendChild(buildCard(q, qi));
    });
    resultEl.hidden = true;
    updateProgress();
  }

  function buildCard(q, qi) {
    var n = qi + 1;
    var hintId = 'q' + n + '-hint';
    var fieldset = el('fieldset', { class: 'q-card', 'data-q': String(qi) });

    var meta = el('span', { class: 'q-meta' }, [el('span', { class: 'capsule' }, 'Bloque ' + q.block)]);
    if (q.isNew) meta.appendChild(el('span', { class: 'sticker sticker--pill c-sun q-new' }, 'Bloque nuevo'));
    var legend = el('legend', null, [
      meta,
      el('span', { class: 'q-prompt' }, [
        el('span', { class: 'sr-only' }, 'Pregunta ' + n + ' de ' + total + ': '),
        q.prompt
      ])
    ]);

    var opts = el('div', { class: 'q-opts' });
    state.orders[qi].forEach(function (srcIdx, pos) {
      var input = el('input', {
        type: 'radio',
        name: 'q' + n,
        value: String(srcIdx),
        class: 'sr-only',
        'aria-describedby': hintId
      });
      input.addEventListener('change', function () { onPick(qi, srcIdx); });
      opts.appendChild(el('label', { class: 'opt', 'data-src': String(srcIdx) }, [
        input,
        el('span', { class: 'opt__letter', 'aria-hidden': 'true' }, LETTERS[pos]),
        el('span', { class: 'opt__text' }, q.options[srcIdx].text.trim())
      ]));
    });

    var hint = el('p', { class: 'q-hint', id: hintId }, 'Elige una respuesta para comprobarla.');
    var check = el('button', { type: 'button', class: 'q-btn q-btn--check', disabled: '' }, 'Comprobar');
    check.addEventListener('click', function () { onCheck(qi); });
    var actions = el('div', { class: 'q-actions' }, [hint, check]);
    var feedback = el('div', { class: 'q-feedback', role: 'status', tabindex: '-1', hidden: '' });

    fieldset.appendChild(legend);
    fieldset.appendChild(opts);
    fieldset.appendChild(actions);
    fieldset.appendChild(feedback);
    return fieldset;
  }

  function updateProgress() {
    var done = state.checkedCount;
    progressText.textContent = 'Comprobadas ' + done + ' de ' + total + ' · ' + state.hits +
      (state.hits === 1 ? ' acierto' : ' aciertos');
    bar.style.setProperty('--p', String(done / total));
    bar.setAttribute('aria-valuenow', String(done));
    bar.setAttribute('aria-valuetext', done + ' de ' + total);
    finishBtn.disabled = done !== total;
    progressHint.textContent = done === total
      ? 'Listo. Ya puedes ver tu resultado.'
      : 'Comprueba las ' + total + ' para ver tu resultado.';
  }

  // ---------- answering ----------

  function onPick(qi, srcIdx) {
    var st = state.answers[qi];
    if (st.checked) return;
    st.picked = srcIdx;
    var card = cardAt(qi);
    card.querySelector('.q-btn--check').disabled = false;
    card.querySelector('.q-hint').textContent = 'Lista. Ahora comprueba tu respuesta.';
  }

  function onCheck(qi) {
    var st = state.answers[qi];
    if (st.checked || st.picked === null) return;
    var q = data.questions[qi];
    var correctIdx = correctIndexOf(q);
    var card = cardAt(qi);

    st.checked = true;
    st.right = q.options[st.picked].correct === true;
    state.checkedCount += 1;
    if (st.right) state.hits += 1;

    card.querySelectorAll('label.opt').forEach(function (label) {
      var src = Number(label.getAttribute('data-src'));
      label.querySelector('input').disabled = true;
      label.classList.add('is-locked');
      if (src === correctIdx) {
        label.classList.add('is-correct');
        label.appendChild(el('span', { class: 'opt__tag' }, [icon('i-check'), src === st.picked ? 'Tu acierto' : 'Correcta']));
      } else if (src === st.picked) {
        label.classList.add('is-wrong');
        label.appendChild(el('span', { class: 'opt__tag' }, [icon('i-cross'), 'Tu elección']));
      }
    });

    var feedback = card.querySelector('.q-feedback');
    feedback.className = 'q-feedback ' + (st.right ? 'is-ok' : 'is-no');
    feedback.textContent = '';
    appendAll(feedback, [
      el('span', { class: 'q-feedback__icon', 'aria-hidden': 'true' }, [icon(st.right ? 'i-check' : 'i-cross')]),
      el('p', { class: 'q-verdict' }, st.right ? 'Correcto' : 'Incorrecto'),
      st.right ? null : el('p', { class: 'q-answer' }, 'Respuesta correcta: «' + q.options[correctIdx].text.trim() + '»'),
      el('p', { class: 'q-why' }, q.explanation)
    ]);
    feedback.hidden = false;

    card.querySelector('.q-btn--check').hidden = true;
    card.querySelector('.q-hint').hidden = true;
    updateProgress();
    feedback.focus();
  }

  // ---------- result ----------

  function showResult() {
    var hits = state.hits;
    var ratio = hits / total;
    sealEl.textContent = hits + '/' + total;
    msgEl.textContent = resultMessage(hits, ratio);

    var blocks = [];
    state.answers.forEach(function (st, qi) {
      var block = data.questions[qi].block;
      if (!st.right && blocks.indexOf(block) === -1) blocks.push(block);
    });
    missedEl.textContent = blocks.length
      ? 'Repasa los bloques ' + joinSpanish(blocks) + " antes de la siguiente sesión."
      : 'Ni un fallo: pasaste todo.';

    var best = recordBest(hits);
    bestEl.hidden = false;
    bestEl.textContent = 'Tu mejor marca: ' + best + ' de ' + total + '.';

    resultEl.hidden = false;
    resultEl.focus();
  }

  function resultMessage(hits, ratio) {
    if (hits === total) return 'Sesión perfecta. Ahora aplícalo en tu próximo cambio.';
    if (ratio >= 0.75) return 'Muy bien. Repasa lo que fallaste y sigue.';
    if (ratio >= 0.5) return 'Vas bien. Un repaso de los bloques fallidos y listo.';
    return 'Nada grave: para eso es el repaso. Vuelve a los bloques y reintenta.';
  }

  function readStoredBest() {
    try {
      var raw = window.localStorage.getItem(storageKey);
      var value = raw ? JSON.parse(raw) : null;
      return value && typeof value.hits === 'number' && value.total === total ? value.hits : null;
    } catch (err) {
      return null;
    }
  }

  function writeStoredBest(hits) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({ hits: hits, total: total }));
    } catch (err) {
      /* storage blocked: the in-memory best still works for this page view */
    }
  }

  function recordBest(hits) {
    var stored = readStoredBest();
    var best = Math.max(hits, memoryBest === null ? -1 : memoryBest, stored === null ? -1 : stored);
    memoryBest = best;
    if (stored === null || hits > stored) writeStoredBest(best);
    return best;
  }

  // ---------- actions ----------

  finishBtn.addEventListener('click', function () {
    if (state.checkedCount === total) showResult();
  });

  retryBtn.addEventListener('click', function () {
    state = newState();
    render();
    mainEl.focus();
  });

  state = newState();
  render();
})();
