(() => {
  const qs = new URLSearchParams(location.search);
  if (qs.get('embed') === '1') document.body.classList.add('embed');
  const RM = (qs.get('rm') || '').trim();
  const inr = (v) => `₹${Math.round(v || 0).toLocaleString('en-IN')}`;
  const L = (v) => `${(v || 0).toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})} L`;
  const int = (v) => Math.round(v || 0).toLocaleString('en-IN');

  const COLS = {
    dubai: [['rm_name', 'RM', null, 'l'], ['rm_id', 'RM ID', null, 'l'], ['partners', 'Partners', int], ['active_partners', 'Active', int], ['eligible_policies', 'Eligible policies', int],
      ['prem_basis_l', 'Premium basis', L], ['dec_premium', 'Dec premium', inr], ['slab_partners', 'Slab partners', int, 'pos'], ['slab_cash', 'Slab cash', inr, 'pos']],
    nop2: [['rm_name', 'RM', null, 'l'], ['rm_id', 'RM ID', null, 'l'], ['zh', 'ZH', null, 'l'], ['fresh_partners', 'Fresh partners', int], ['nops', 'NOPs', int],
      ['premium_l', 'Premium', L], ['eligible_partners', 'Eligible partners', int, 'pos'], ['payout', 'RM payout', inr, 'pos']],
  };
  const SUMS = {
    dubai: [['RMs', (r) => r.length, int], ['Partners', (r) => sum(r, 'partners'), int], ['Slab partners', (r) => sum(r, 'slab_partners'), int], ['Slab cash', (r) => sum(r, 'slab_cash'), inr]],
    nop2: [['RMs', (r) => r.length, int], ['Eligible partners', (r) => sum(r, 'eligible_partners'), int], ['RMs earning payout', (r) => r.filter((x) => x.payout > 0).length, int], ['RM payout', (r) => sum(r, 'payout'), inr]],
  };
  const sum = (r, k) => r.reduce((a, x) => a + (+x[k] || 0), 0);
  const state = {data: null, tab: qs.get('tab') === 'nop2' ? 'nop2' : 'dubai', sort: {dubai: ['prem_basis_l', -1], nop2: ['eligible_partners', -1]}, q: ''};

  function el(t, c, txt) { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }

  function draw() {
    if (!state.data) return;
    ['dubai', 'nop2'].forEach((k) => {
      document.querySelector(`[data-panel="${k}"]`).hidden = k !== state.tab;
      document.querySelector(`[data-tab="${k}"]`).classList.toggle('on', k === state.tab);
    });
    const k = state.tab, cols = COLS[k];
    let rows = (state.data[k] || []).slice();
    const q = state.q.toLowerCase();
    if (q) rows = rows.filter((r) => `${r.rm_name} ${r.rm_id} ${r.zh || ''}`.toLowerCase().includes(q));
    const [sk, sd] = state.sort[k];
    rows.sort((a, b) => { const x = a[sk], y = b[sk]; return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) * sd; });

    const sg = document.getElementById(`sum-${k}`); sg.replaceChildren();
    SUMS[k].forEach(([lbl, f, fmt]) => { const c = el('div', 'card c-primary'); c.append(el('span', 'lbl', lbl), el('span', 'num', fmt(f(rows)))); sg.append(c); });

    const t = document.getElementById(`t-${k}`); t.replaceChildren();
    const thead = el('thead'), hr = el('tr');
    cols.forEach(([f, label, , cls]) => {
      const th = el('th', cls === 'l' ? 'l' : '', label);
      if (f === sk) th.append(el('span', 'ar', sd > 0 ? '▲' : '▼'));
      th.onclick = () => { state.sort[k] = [f, f === sk ? -sd : -1]; draw(); };
      hr.append(th);
    });
    thead.append(hr);
    const tb = el('tbody');
    if (!rows.length) { const tr = el('tr'); const td = el('td', 'l', RM ? `No rows for RM ID ${RM}.` : 'No rows.'); td.colSpan = cols.length; tr.append(td); tb.append(tr); }
    rows.forEach((r) => { const tr = el('tr'); cols.forEach(([f, , fmt, cls]) => tr.append(el('td', cls || '', fmt ? fmt(r[f]) : (r[f] || '—')))); tb.append(tr); });
    const tf = el('tfoot'), fr = el('tr');
    cols.forEach(([f, , fmt], i) => fr.append(el('td', i === 0 ? 'l' : '', i === 0 ? 'Total' : (fmt && !/rm_id|zh/.test(f) ? fmt(sum(rows, f)) : ''))));
    tf.append(fr);
    t.append(thead, tb, tf);
  }

  function jsonp(url) {
    return new Promise((resolve, reject) => {
      const name = `rmFeed_${Date.now()}`, sc = document.createElement('script');
      const done = () => { delete window[name]; sc.remove(); clearTimeout(tm); };
      const tm = setTimeout(() => { done(); reject(new Error('the feed did not answer')); }, 30000);
      window[name] = (d) => { done(); resolve(d); };
      sc.onerror = () => { done(); reject(new Error('the feed could not be reached')); };
      sc.src = `${url}&callback=${name}`;
      document.head.append(sc);
    });
  }

  async function load() {
    const err = document.getElementById('err');
    HDAuth.busy(true, 'Updating RM view…');
    try {
      const params = {view: 'rm', token: HDAuth.token()}; if (RM) params.rm = RM;
      const d = await HDAuth.call(params);
      if (HDAuth.handle(d)) return;
      if (!d || !d.dubai) throw new Error((d && d.message) || 'the feed has no RM view yet. Update Code.gs in Apps Script and deploy a new version.');
      state.data = d; err.hidden = true;
      document.getElementById('updated').textContent = `Updated ${new Date(d.updated).toLocaleString('en-IN', {dateStyle: 'medium', timeStyle: 'short'})}${RM ? ` · RM ${RM}` : ''}`;
      draw(); HDAuth.stale(d);
    } catch (e) { err.hidden = false; err.textContent = `Couldn't load RM view: ${e.message}`; }
    finally { HDAuth.busy(false); }
  }

  document.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { state.tab = b.dataset.tab; draw(); });
  document.getElementById('q').oninput = (e) => { state.q = e.target.value; draw(); };
  HDAuth.ensure(() => { load(); if (!window.__hdTimer) window.__hdTimer = setInterval(() => { if (HDAuth.signedIn()) load(); }, 5 * 60 * 1000); });
})();
