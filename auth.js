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
  const LINES = [
    'Noodling on the data…', 'Asking the grid nicely…', 'Almost there, chai break over…', 'Squeezing the last rupee…',
    'Doing the lakh-to-crore maths…', 'Bribing the spreadsheet with samosas…', 'Teaching decimals some manners…',
    'Convincing Excel it\'s not a Monday…', 'Counting policies, not sheep…', 'Shaking the premium tree…',
    'Herding partners into rows…', 'Negotiating with a stubborn VLOOKUP…', 'Ironing out the wrinkles in the data…',
    'Bas do minute, numbers aa rahe hain…', 'Waking up the RMs (and the servers)…', 'Polishing the trophies for qualifiers…',
    'Underwriting your patience…', 'Running the numbers. They run fast…', 'Checking who\'s packing for Dubai…', 'Hold tight, the zeros are lining up…',
  ];
  let bar, load, busyN = 0, ticker = null, shownAt = 0;
  function ensureLoader() {
    if (bar) return;
    bar = document.createElement('div'); bar.className = 'hd-bar';
    load = document.createElement('div'); load.className = 'hd-load'; load.setAttribute('role', 'status'); load.setAttribute('aria-live', 'polite');
    load.innerHTML = '<div class="hd-load-card"><div class="hd-orbit"><span></span><span></span><span></span></div><div class="hd-load-t"></div><div class="hd-load-s"></div></div>';
    document.body.append(bar, load);
  }
  function setLine() {
    const t = load.querySelector('.hd-load-t');
    t.classList.remove('in'); void t.offsetWidth;
    t.textContent = LINES[Math.floor(Math.random() * LINES.length)]; t.classList.add('in');
  }
  function busy(on, label) {
    ensureLoader();
    busyN = Math.max(0, busyN + (on ? 1 : -1));
    const active = busyN > 0;
    if (on && label) load.querySelector('.hd-load-s').textContent = label;
    if (active && !ticker) { shownAt = Date.now(); setLine(); ticker = setInterval(setLine, 3000); }
    const hide = () => { bar.classList.remove('on'); load.classList.remove('on'); document.body.classList.remove('hd-loading'); clearInterval(ticker); ticker = null; };
    if (active) { bar.classList.add('on'); load.classList.add('on'); document.body.classList.add('hd-loading'); }
    else { const wait = Math.max(0, 1200 - (Date.now() - shownAt)); setTimeout(() => { if (busyN === 0) hide(); }, wait); }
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
    const brand = document.querySelector('.top .brand'); if (!brand || !me) return;
    let acc = brand.querySelector('.hd-account');
    if (!acc) { acc = h('div', {className: 'hd-account'}); brand.append(acc); }
    const name = me.email.split('@')[0].replace(/[._]+/g, ' ').replace(/\d+/g, '').trim();
    const initials = name.split(' ').filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join('') || 'U';
    const pretty = name.replace(/\b\w/g, (m) => m.toUpperCase());
    const btn = h('button', {type: 'button', className: 'hd-acc-btn', ariaHasPopup: 'true'},
      h('span', {className: 'hd-av', textContent: initials}),
      h('span', {className: 'hd-acc-name', textContent: pretty}),
      h('span', {className: 'hd-caret', textContent: '▾'}));
    const menu = h('div', {className: 'hd-menu', hidden: true},
      h('div', {className: 'hd-menu-head'}, h('span', {className: 'hd-av big', textContent: initials}), h('div', {}, h('div', {className: 'hd-mn', textContent: pretty}), h('div', {className: 'hd-me', textContent: me.email}))),
      h('div', {className: 'hd-menu-role', textContent: (me.role || 'Viewer') + ' access'}),
      Object.assign(h('button', {type: 'button', className: 'hd-menu-out', textContent: 'Log out'}), {onclick: () => logout()}));
    btn.onclick = (ev) => { ev.stopPropagation(); menu.hidden = !menu.hidden; };
    document.addEventListener('click', (ev) => { if (!acc.contains(ev.target)) menu.hidden = true; });
    acc.replaceChildren(btn, menu);
  }

  function route(onReady) {
    if (!me) return loginModal(onReady);
    if (!me.allowed) return requestModal(onReady);
    close(); userChip(); onReady && onReady();
  }

  function logout() { store.set(''); me = null; const c = document.querySelector('.hd-account'); if (c) c.remove(); loginModal(started); }

  let started = null;
  window.HDAuth = {
    token: () => store.get(),
    signedIn: () => !!(me && me.allowed && store.get()) && !overlay,
    url, call, jsonp, busy,
    async ensure(onReady) {
      started = onReady;
      if (!store.get()) return loginModal(onReady);
      busy(true, 'Welcome back!');
      try { await refreshMe(); } catch (e) { busy(false); return route(onReady); }
      busy(false);
      route(onReady);
    },
    stale(d) {
      let b = document.getElementById('hd-stale');
      if (!d || !d.stale) { if (b) b.remove(); return; }
      if (!b) { b = document.createElement('p'); b.id = 'hd-stale'; b.className = 'hd-stale'; const main = document.querySelector('main'); main && main.prepend(b); }
      b.textContent = `⚠ ${d.stale_reason || 'Showing the last good numbers.'} Saved at ${new Date(d.updated).toLocaleString('en-IN', {dateStyle: 'medium', timeStyle: 'short'})}.`;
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
