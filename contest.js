(() => {
  const C = new URLSearchParams(location.search).get('c') || 'booster';
  const inr = (v) => `₹${Math.round(v || 0).toLocaleString('en-IN')}`;
  const int = (v) => Math.round(v || 0).toLocaleString('en-IN');
  const L = (v) => `${(+v || 0).toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})} L`;
  const sum = (r, k) => r.reduce((a, x) => a + (+x[k] || 0), 0);
  const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };

  const VLI_SLABS = [['≥ ₹3,00,000', '15%'], ['≥ ₹2,50,000', '12%'], ['≥ ₹2,00,000', '10%'], ['≥ ₹1,50,000', '8%'], ['≥ ₹1,00,000', '7%'], ['≥ ₹50,000', '5%'], ['≥ ₹25,000', '3%']];

  const CFG = {
    booster: {
      title: '4% Booster Contest', who: 'Partner', tagline: 'Health Partner Contest · 4% extra over grid · 10–31 Dec 2026', poster: 'img/booster_full.jpg',
      rules: ['4% extra over the payout grid, on top of base payout and VLI.', 'New (fresh) business only: Port, PA and Renewal are excluded.', 'Multi-year policies: only first-year premium counts.', 'Booking period 10–31 Dec 2026; a partner qualifies with at least one fresh policy booked.', 'Where the grid pays 0%, no 4% is paid.', 'For selected partners only (28,684 on the list). Payout after FLP.'],
      kpis: (d) => (d.booster ? d.booster.summary : []).map(([l, v]) => [l, v]),
      tables: (d) => d.booster ? [
        {title: 'Priority partners · Dec\'26 Fresh + Port business', raw: d.booster.priority},
        {title: 'By insurer · qualified partners, 10–31 Dec', raw: d.booster.insurers},
      ] : [],
    },
    vli: {
      title: 'December VLIs', who: 'Partner', tagline: 'Volume-linked incentive on December fresh premium · 3% to 15%', poster: null,
      rules: ['Slab is set by each partner\'s total fresh (non-PA) first-year net premium booked 1–31 Dec 2026.', 'Only policies where the grid rate is above 0% count.', 'VLI is paid at the slab rate on that fresh premium, over and above base payout.', 'Slabs: ₹25K 3%, ₹50K 5%, ₹1L 7%, ₹1.5L 8%, ₹2L 10%, ₹2.5L 12%, ₹3L+ 15%.'],
      kpis: (d) => { const r = (d.vli || []).filter((x) => x.rate > 0); return [['Partners qualified', int(sum(r, 'partners'))], ['VLI premium (qualified)', inr(sum(r, 'premium'))], ['VLI amount', inr(sum(r, 'amount'))], ['Partners below ₹25K', int(sum((d.vli || []).filter((x) => !x.rate), 'partners'))]]; },
      tables: (d) => [{title: 'Partners by VLI slab', cols: [['rate', 'VLI slab', (v) => (v ? `${v}%` : 'Below ₹25K'), 'l'], ['partners', 'Partners', int], ['premium', 'Dec fresh premium', inr], ['amount', 'VLI amount', inr, 'pos']], rows: d.vli || [], total: true}],
    },
    dubai: {
      title: '4 Mahine mein Dubai', who: 'Partner', tagline: 'D+JFM partner contest · payment 1 Dec\'26–31 Mar\'27 · booking till 10 Apr\'27', poster: 'img/dubai_full.jpg',
      rules: ['Over and above the existing VLI.', 'New premium carries 100% weightage and Port premium 50% for slab calculation.', 'New SI ≥ ₹10L and Port SI ≥ ₹15L only. Renewal, PA, PSU and cancelled policies are excluded.', 'Multi-year: full premium for Niva, Star, Magma, Care, HDFC, Aditya Birla, Bajaj, SBI and Cigna; first-year premium for others.', 'Slabs are cumulative over the 4 months; one reward per partner, for the highest slab reached.', 'Loyalty bonus: active (≥ ₹30K actual premium) in 4 months ₹10,000, 3 months ₹5,000, 2 months ₹2,000.'],
      kpis: (d) => { const x = d.dubai || {slabs: []}; const won = x.slabs.filter((s) => s.offer !== 'No slab yet'); return [['Partners in tracker', int(x.partners)], ['Partners on a slab', int(sum(won, 'partners'))], ['Slab cash so far', inr(sum(won, 'cash'))], ['Loyalty bonus so far', inr(x.loyalty)]]; },
      tables: (d) => [
        {title: 'Partners by slab reached', cols: [['offer', 'Slab offer', null, 'l'], ['slab_l', 'Slab (₹ L)', (v) => (v ? `${v} L` : '—')], ['partners', 'Partners', int], ['cash', 'Slab cash', inr, 'pos']], rows: (d.dubai || {slabs: []}).slabs, total: true},
        {title: 'RM-wise', cols: [['rm_name', 'RM', null, 'l'], ['rm_id', 'RM ID', null, 'l'], ['partners', 'Partners', int], ['active_partners', 'Active', int], ['eligible_policies', 'Eligible policies', int], ['prem_basis_l', 'Premium basis', L], ['slab_partners', 'Slab partners', int, 'pos'], ['slab_cash', 'Slab cash', inr, 'pos']], rows: d.rm_dubai || [], total: true, sort: ['prem_basis_l', -1], search: true},
      ],
    },
    nop2: {
      title: '2nd NOP · RM Health Contest', who: 'RM', tagline: 'Partner Jodo, Reward Pao · Har Active Partner Par Pakka Inaam!', poster: 'img/rm_full.jpg',
      rules: ['Only Health Retail, New and Port (fresh) policies count.', 'A partner counts as activated with ₹30,000 or more business in the month.', '2 activated partners in the month: ₹500. 3 or more: ₹1,000.', 'Payment 1–31 Dec 2026; booking 1 Dec 2026 – 10 Jan 2027.', 'Agency RMs only (East & Central, RON, West, South, North).', 'Reward paid in the incentive cycle after removing cancelled policies.'],
      kpis: (d) => { const r = d.rm_nop2 || []; const q = r.filter((x) => x.payout > 0); return [['RMs in contest', int(r.length)], ['RMs qualified', int(q.length)], ['RMs at ₹1,000', int(q.filter((x) => x.payout >= 1000).length)], ['Total RM payout', inr(sum(q, 'payout'))]]; },
      tables: (d) => [{title: 'RM-wise', cols: [['rm_name', 'RM', null, 'l'], ['rm_id', 'RM ID', null, 'l'], ['zh', 'ZH', null, 'l'], ['fresh_partners', 'Fresh partners', int], ['nops', 'NOPs', int], ['premium_l', 'Premium', L], ['eligible_partners', 'Activated partners', int, 'pos'], ['payout', 'RM payout', inr, 'pos']], rows: d.rm_nop2 || [], total: true, sort: ['eligible_partners', -1], search: true}],
    },
  };
  const cfg = CFG[C] || CFG.booster;

  // static parts
  document.title = `${cfg.title} · Health Dashboard`;
  document.getElementById('title').textContent = cfg.title;
  const who = document.getElementById('who'); who.textContent = cfg.who; who.classList.add(cfg.who === 'RM' ? 'who-r' : 'who-p');
  document.getElementById('tagline').textContent = cfg.tagline;
  const poster = document.getElementById('poster');
  if (cfg.poster) { const img = el('img'); img.src = cfg.poster; img.alt = cfg.title; poster.append(img); }
  else {
    const v = el('div', 'vli-poster'); v.append(el('div', 't1', 'December'), el('div', 't2', 'VLIs'));
    const t = el('table'); const hr = el('tr'); hr.append(el('th', '', 'Dec fresh premium'), el('th', '', 'VLI')); t.append(hr);
    VLI_SLABS.forEach(([a, b]) => { const tr = el('tr'); tr.append(el('td', '', a), el('td', '', b)); t.append(tr); });
    v.append(t); poster.append(v);
  }
  const rl = document.getElementById('rules'); cfg.rules.forEach((r) => rl.append(el('li', '', r)));

  function table(spec) {
    const box = el('div', 'tblock'); box.append(el('h2', '', spec.title));
    let q = '';
    if (spec.search) { const inp = el('input'); inp.type = 'search'; inp.id = 'q'; inp.placeholder = 'Search RM name or ID'; inp.style.margin = '0 0 10px'; inp.oninput = () => { q = inp.value.toLowerCase(); draw(); }; box.append(inp); }
    const tw = el('div', 'tw'); const t = el('table'); tw.append(t); box.append(tw);
    if (spec.raw) { // pre-formatted rows from the sheet: first row is header
      const [head, ...rows] = spec.raw; if (!head) return box;
      const th = el('thead'); const tr = el('tr'); head.forEach((h, i) => tr.append(el('th', `nosort ${i ? '' : 'l'}`, h))); th.append(tr);
      const tb = el('tbody'); rows.forEach((r) => { const row = el('tr'); r.forEach((v, i) => row.append(el('td', i ? '' : 'l', v))); tb.append(row); });
      t.append(th, tb); return box;
    }
    let sort = spec.sort || null;
    function draw() {
      t.replaceChildren();
      let rows = spec.rows.slice();
      if (q) rows = rows.filter((r) => `${r.rm_name || ''} ${r.rm_id || ''} ${r.zh || ''}`.toLowerCase().includes(q));
      if (sort) { const [k, dir] = sort; rows.sort((a, b) => { const x = a[k], y = b[k]; return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) * dir; }); }
      const th = el('thead'), hr = el('tr');
      spec.cols.forEach(([f, label, , cls]) => { const h = el('th', cls === 'l' ? 'l' : '', label); if (sort && sort[0] === f) h.append(el('span', 'ar', sort[1] > 0 ? '▲' : '▼')); h.onclick = () => { sort = [f, sort && sort[0] === f ? -sort[1] : -1]; draw(); }; hr.append(h); });
      th.append(hr);
      const tb = el('tbody');
      if (!rows.length) { const tr = el('tr'); const td = el('td', 'l', 'No rows yet.'); td.colSpan = spec.cols.length; tr.append(td); tb.append(tr); }
      rows.forEach((r) => { const tr = el('tr'); spec.cols.forEach(([f, , fmt, cls]) => tr.append(el('td', cls || '', fmt ? fmt(r[f]) : (r[f] || '—')))); tb.append(tr); });
      t.append(th, tb);
      if (spec.total) { const tf = el('tfoot'), fr = el('tr'); spec.cols.forEach(([f, , fmt, cls], i) => fr.append(el('td', i === 0 ? 'l' : '', i === 0 ? 'Total' : (fmt && cls !== 'l' && !/rate|slab_l|rm_id/.test(f) ? fmt(sum(rows, f)) : '')))); tf.append(fr); t.append(tf); }
    }
    draw();
    return box;
  }

  function render(d) {
    document.getElementById('updated').textContent = `Updated ${new Date(d.updated).toLocaleString('en-IN', {dateStyle: 'medium', timeStyle: 'short'})}`;
    const k = document.getElementById('kpis'); k.replaceChildren();
    cfg.kpis(d).forEach(([l, v]) => { const c = el('div', 'card c-primary'); c.append(el('span', 'lbl', l), el('span', 'num', v)); k.append(c); });
    const tb = document.getElementById('tables'); tb.replaceChildren();
    cfg.tables(d).forEach((s) => tb.append(table(s)));
  }

  function jsonp(url) {
    return new Promise((resolve, reject) => {
      const name = `cFeed_${Date.now()}`, sc = document.createElement('script');
      const done = () => { delete window[name]; sc.remove(); clearTimeout(tm); };
      const tm = setTimeout(() => { done(); reject(new Error('the feed did not answer')); }, 60000);
      window[name] = (x) => { done(); resolve(x); };
      sc.onerror = () => { done(); reject(new Error('the feed could not be reached')); };
      sc.src = `${url}&callback=${name}`; document.head.append(sc);
    });
  }

  async function load(force) {
    const err = document.getElementById('err');
    const url = `${window.FEED_URL}?view=detail${force ? '&nocache=1' : ''}&t=${Date.now()}`;
    try {
      let d;
      try { const r = await fetch(url, {cache: 'no-store'}); if (!r.ok) throw new Error(r.status); d = await r.json(); } catch (e) { d = await jsonp(url); }
      if (!d || !('rm_nop2' in d)) throw new Error('the feed has no contest details yet. Update Code.gs in Apps Script and deploy a new version.');
      render(d); err.hidden = true;
    } catch (e) { err.hidden = false; err.textContent = `Couldn't load contest details: ${e.message}`; document.getElementById('updated').textContent = ''; }
  }
  const btn = document.getElementById('refresh');
  btn.onclick = async () => { btn.disabled = true; btn.textContent = 'Refreshing…'; await load(true); btn.disabled = false; btn.textContent = '↻ Refresh data'; };
  load();
})();
