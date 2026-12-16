/* Login (email one-time code), access requests and the data loader for the Health Dashboard. */
(() => {
  const KEY = 'hd_token';
  const store = { get: () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } },
    set: (t) => { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch (e) {} } };
  let me = null;

  function jsonp(url) {
    return new Promise((resolve, reject) => {
      const name = `hdA_${Date.now()}_${Math.floor(Math.random() * 1e6)}`, sc = document.createElement('script');
      const done = () => { delete window[name]; sc.remove(); clearTimeout(tm); };
      const tm = setTimeout(() => { done(); reject(new Error('the server did not answer')); }, 60000);
      window[name] = (d) => { done(); resolve(d); };
      sc.onerror = () => { done(); reject(new Error('the server could not be reached')); };
      sc.src = `${url}${url.includes('?') ? '&' : '?'}callback=${name}`;
      document.head.append(sc);
    });
  }
  function url(params) {
    const q = new URLSearchParams(Object.assign({}, params, {t: Date.now()}));
    return `${window.FEED_URL}?${q.toString()}`;
  }
  async function call(params) {
    const u = url(params);
    try { const r = await fetch(u, {cache: 'no-store'}); if (!r.ok) throw new Error(r.status); return await r.json(); }
    catch (e) { return jsonp(u); }
  }

  // ---------- loader ----------
  let bar, pill, busyN = 0;
  function ensureLoader() {
    if (bar) return;
    bar = document.createElement('div'); bar.className = 'hd-bar';
    pill = document.createElement('div'); pill.className = 'hd-pill'; pill.innerHTML = '<span class="hd-spin"></span><span class="t">Refreshing data…</span>';
    document.body.append(bar, pill);
  }
  function busy(on, label) {
    ensureLoader();
    busyN = Math.max(0, busyN + (on ? 1 : -1));
    if (label) pill.querySelector('.t').textContent = label;
    bar.classList.toggle('on', busyN > 0); pill.classList.toggle('on', busyN > 0);
  }

  // ---------- modal ----------
  let overlay;
  function modal(build) {
    close();
    overlay = document.createElement('div'); overlay.className = 'hd-overlay';
    const box = document.createElement('div'); box.className = 'hd-modal'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    const top = document.createElement('div'); top.className = 'hd-mtop';
    const logo = document.createElement('img'); logo.src = 'logo.png'; logo.alt = 'InsuranceDekho'; logo.className = 'hd-logo';
    top.append(logo); box.append(top); build(box); overlay.append(box);
    document.body.append(overlay); document.body.classList.add('hd-locked');
    const f = box.querySelector('input,textarea,button'); if (f) setTimeout(() => f.focus(), 50);
  }
  function close() { if (overlay) { overlay.remove(); overlay = null; } document.body.classList.remove('hd-locked'); }
  const h = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props || {}); kids.forEach((k) => e.append(k)); return e; };

  function loginModal(onDone, presetEmail) {
    modal((box) => {
      const msg = h('div', {className: 'hd-msg'});
      const email = h('input', {type: 'email', placeholder: 'name@insurancedekho.com', value: presetEmail || '', autocomplete: 'email'});
      const btn = h('button', {className: 'hd-btn', textContent: 'Send login code'});
      const form = h('form', {}, email, msg, btn);
      form.onsubmit = async (ev) => {
        ev.preventDefault(); msg.textContent = '';
        const em = email.value.trim().toLowerCase();
        if (!/@insurancedekho\.com$/.test(em)) { msg.textContent = 'Use your @insurancedekho.com email.'; return; }
        btn.disabled = true; btn.textContent = 'Sending…';
        try {
          const r = await call({action: 'otp', email: em});
          if (r.error) throw new Error(r.message || r.error);
          codeModal(em, onDone);
        } catch (e) { msg.textContent = e.message; btn.disabled = false; btn.textContent = 'Send login code'; }
      };
      box.append(h('h3', {textContent: 'Health Dashboard'}), h('p', {textContent: 'Log in with your InsuranceDekho email. We will send you a 6-digit code.'}), form);
    });
  }
  function codeModal(em, onDone) {
    modal((box) => {
      const msg = h('div', {className: 'hd-msg'});
      const code = h('input', {className: 'code', inputMode: 'numeric', maxLength: 6, placeholder: '••••••', autocomplete: 'one-time-code'});
      const btn = h('button', {className: 'hd-btn', textContent: 'Log in'});
      const form = h('form', {}, code, msg, btn);
      form.onsubmit = async (ev) => {
        ev.preventDefault(); msg.textContent = '';
        if (!/^\d{6}$/.test(code.value.trim())) { msg.textContent = 'Enter the 6-digit code from your email.'; return; }
        btn.disabled = true; btn.textContent = 'Checking…';
        try {
          const r = await call({action: 'verify', email: em, code: code.value.trim()});
          if (r.error) throw new Error(r.message || r.error);
          store.set(r.token); me = r; route(onDone);
        } catch (e) { msg.textContent = e.message; btn.disabled = false; btn.textContent = 'Log in'; }
      };
      const back = h('button', {className: 'hd-link', type: 'button', textContent: 'Use a different email'}); back.onclick = () => loginModal(onDone, em);
      box.append(h('h3', {textContent: 'Check your email'}), h('p', {textContent: `We sent a 6-digit code to ${em}. It expires in 10 minutes.`}), form, back);
    });
  }
  function requestModal(onDone) {
    modal((box) => {
      const msg = h('div', {className: 'hd-msg'});
      box.append(h('span', {className: 'hd-badge', textContent: me.email}));
      if (me.requested) {
        box.append(h('h3', {textContent: 'Request pending'}), h('p', {textContent: 'Your access request has been sent to the admin. You will be able to see the dashboard once it is approved.'}));
        const re = h('button', {className: 'hd-btn', textContent: 'Check again'});
        re.onclick = async () => { re.disabled = true; await refreshMe(); route(onDone); };
        box.append(re);
      } else {
        const reason = h('textarea', {rows: 2, placeholder: 'Why do you need access? (optional)'});
        const btn = h('button', {className: 'hd-btn', textContent: 'Request for access'});
        btn.onclick = async () => {
          btn.disabled = true; btn.textContent = 'Sending request…';
          try {
            const r = await call({action: 'request', token: store.get(), reason: reason.value});
            if (r.error) throw new Error(r.message || r.error);
            me.requested = true; requestModal(onDone);
          } catch (e) { msg.textContent = e.message; btn.disabled = false; btn.textContent = 'Request for access'; }
        };
        box.append(h('h3', {textContent: 'You need access'}), h('p', {textContent: 'This dashboard is open to a limited list. Ask the admin for access and you will be notified once it is approved.'}), reason, msg, btn);
      }
      const out = h('button', {className: 'hd-link', type: 'button', textContent: 'Log out / use another email'}); out.onclick = () => logout();
      box.append(out);
    });
  }
  function loadingModal() {
    modal((box) => { box.append(h('div', {className: 'hd-spin big'}), h('h3', {textContent: 'Signing you in…'}), h('p', {textContent: 'Checking your access.'})); });
  }

  async function refreshMe() {
    const t = store.get(); if (!t) { me = null; return; }
    try { const r = await call({action: 'me', token: t}); me = r && r.ok ? r : null; if (!me) store.set(''); }
    catch (e) { me = null; throw e; }
  }

  function userChip() {
    const row = document.querySelector('.updrow'); if (!row || !me) return;
    let chip = row.querySelector('.hd-user');
    if (!chip) { chip = h('span', {className: 'hd-user'}); row.append(chip); }
    chip.replaceChildren(h('span', {textContent: me.email}), Object.assign(h('button', {type: 'button', textContent: 'Log out'}), {onclick: () => logout()}));
  }

  function route(onReady) {
    if (!me) return loginModal(onReady);
    if (!me.allowed) return requestModal(onReady);
    close(); userChip(); onReady && onReady();
  }

  function logout() { store.set(''); me = null; const c = document.querySelector('.hd-user'); if (c) c.remove(); loginModal(started); }

  let started = null;
  window.HDAuth = {
    token: () => store.get(),
    url, call, jsonp, busy,
    async ensure(onReady) {
      started = onReady;
      if (!store.get()) return loginModal(onReady);
      loadingModal();
      try { await refreshMe(); } catch (e) { close(); return route(onReady); }
      route(onReady);
    },
    // pages call this when the data feed answers with an error
    handle(d) {
      if (!d || !d.error) return false;
      if (d.error === 'unauthorized') { store.set(''); me = null; loginModal(started); return true; }
      if (d.error === 'forbidden') { me = Object.assign(me || {}, {email: d.email, allowed: false, requested: d.requested}); requestModal(started); return true; }
      return false;
    },
  };
})();
