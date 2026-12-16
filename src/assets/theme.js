/* Gia&Nor theme script: image fade-in, language switch that keeps position, request form. */
(function () {
  'use strict';
  /* Images fade in once loaded (restrained, like the reference). */
  document.querySelectorAll('.media__img').forEach(function (img) {
    if (img.complete) img.classList.add('is-loaded');
    else img.addEventListener('load', function () { img.classList.add('is-loaded'); }, { once: true });
  });

  /* Header: transparent over the opening images, solid white after. */
  var header = document.querySelector('[data-header]');
  var hero = document.querySelector('.pair--hero');
  function updateHeader() {
    if (!header) return;
    var limit = hero ? hero.offsetHeight - header.offsetHeight : -1;
    header.classList.toggle('is-solid', window.scrollY >= limit);
  }
  window.addEventListener('scroll', updateHeader, { passive: true });
  window.addEventListener('resize', updateHeader);
  updateHeader();

  /* Menu overlay */
  var toggle = document.querySelector('[data-menu-toggle]');
  var menu = document.querySelector('[data-menu]');
  function setMenu(open) {
    if (!toggle || !menu) return;
    toggle.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('is-open', open);
    document.documentElement.classList.toggle('menu-open', open);
    toggle.querySelector('[data-label-open]').hidden = open;
    toggle.querySelector('[data-label-close]').hidden = !open;
    document.documentElement.style.overflow = open ? 'hidden' : '';
    if (open) { var first = menu.querySelector('a'); if (first) first.focus({ preventScroll: true }); }
  }
  if (toggle && menu) {
    toggle.addEventListener('click', function () { setMenu(toggle.getAttribute('aria-expanded') !== 'true'); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a') && !e.target.closest('[data-lang-link]')) setMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setMenu(false); toggle.focus(); } });
  }

  /* Language switch keeps the visitor in the same part of the page. */
  function currentAnchor() {
    var anchors = document.querySelectorAll('[data-anchor]');
    var line = window.innerHeight * 0.35;
    var id = '';
    anchors.forEach(function (el) { if (el.getBoundingClientRect().top <= line) id = el.id; });
    return id && id !== 'top' ? id : '';
  }
  document.addEventListener('click', function (e) {
    var link = e.target.closest('[data-lang-link]');
    if (!link || link.getAttribute('aria-current') === 'true') return;
    var id = currentAnchor();
    if (!id) return;
    e.preventDefault();
    window.location.href = link.href.split('#')[0] + '#' + id;
  });

  /* Request form: client-side validation with localized messages, then a POST to /api/request.
     The confirmation is only shown when the server says the request was delivered. */
  var form = document.querySelector('[data-request-form]');
  if (!form) return;
  var fields = form.querySelector('[data-form-fields]');
  var success = form.querySelector('[data-form-success]');
  var summary = form.querySelector('[data-form-summary]');
  var btn = form.querySelector('[data-submit]');
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function setError(el, errEl, msg) {
    if (!errEl) return;
    errEl.textContent = msg || '';
    errEl.hidden = !msg;
    if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
  }
  function showSummary(msg) {
    if (!summary) return;
    summary.textContent = msg || '';
    summary.hidden = !msg;
  }
  function checkField(input) {
    var errEl = document.getElementById(input.id + '-error');
    var v = input.value.trim();
    var msg = '';
    if (input.required && !v) msg = input.dataset.msgRequired;
    else if (input.type === 'email' && v && !EMAIL.test(v)) msg = input.dataset.msgEmail;
    setError(input, errEl, msg);
    return !msg;
  }
  function checkGroup(fs) {
    var checked = fs.querySelector('input:checked');
    var errEl = fs.querySelector('.field__error');
    setError(fs, errEl, checked ? '' : fs.dataset.msgRequired);
    return !!checked;
  }
  form.querySelectorAll('input[required]:not([type="radio"])').forEach(function (input) {
    input.addEventListener('blur', function () { if (input.value.trim() || input.getAttribute('aria-invalid')) checkField(input); });
    input.addEventListener('input', function () { if (input.getAttribute('aria-invalid')) checkField(input); });
  });
  form.querySelectorAll('[data-required-group]').forEach(function (fs) {
    fs.addEventListener('change', function () { checkGroup(fs); });
  });
  var phoneInput = form.querySelector('#RequestForm-phone');
  if (phoneInput) phoneInput.addEventListener('input', function () {
    if (phoneInput.value.trim()) setError(phoneInput, document.getElementById('RequestForm-phone-error'), '');
  });

  function setSending(on) {
    if (!btn) return;
    if (on) { btn.dataset.label = btn.textContent; btn.textContent = btn.dataset.labelSending; }
    else if (btn.dataset.label) btn.textContent = btn.dataset.label;
    btn.disabled = on;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (btn && btn.disabled) return;
    var ok = true, firstBad = null;
    form.querySelectorAll('input[required]:not([type="radio"])').forEach(function (input) {
      if (!checkField(input)) { ok = false; firstBad = firstBad || input; }
    });
    form.querySelectorAll('[data-required-group]').forEach(function (fs) {
      if (!checkGroup(fs)) { ok = false; firstBad = firstBad || fs.querySelector('input'); }
    });
    var via = form.querySelector('input[name="via"]:checked');
    if (phoneInput) {
      var needs = via && via.hasAttribute('data-needs-phone') && !phoneInput.value.trim();
      setError(phoneInput, document.getElementById('RequestForm-phone-error'), needs ? phoneInput.dataset.msgPhone : '');
      if (needs) { ok = false; firstBad = firstBad || phoneInput; }
    }
    if (!ok) {
      showSummary(summary && summary.dataset.msgInvalid);
      if (firstBad) firstBad.focus();
      return;
    }
    showSummary('');
    var data = {};
    new FormData(form).forEach(function (v, k) { data[k] = typeof v === 'string' ? v : ''; });
    setSending(true);
    fetch(form.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(data)
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (json) {
      if (!json || json.ok !== true) throw new Error('not ok');
      if (fields) fields.hidden = true;
      if (success) { success.hidden = false; success.focus({ preventScroll: false }); }
    }).catch(function () {
      setSending(false);
      showSummary(summary && summary.dataset.msgServer);
      if (summary) summary.focus();
      if (window.turnstile) { try { window.turnstile.reset(); } catch (err) { /* ignore */ } }
    });
  });
})();
