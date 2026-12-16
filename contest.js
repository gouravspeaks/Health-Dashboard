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
      kpis: (d) => (d.booster ? d.booster.summary : []).filter(([l]) => !/contest list/i.test(l)).map(([l, v]) => [l.replace(/\s*\(.*\)$/, ''), v]),
      tables: (d) => d.booster ? [
        (() => {
          const BASE = {P0: 429, P1: 576, P2: 267, P3: 27412};
          (d.booster.priority || []).slice(1).forEach((r) => { if (/^P\d$/.test(r[0])) BASE[r[0]] = +String(r[1]).replace(/[^0-9]/g, '') || BASE[r[0]]; });
          const parts = d.booster.partners || [];
          const rows = Object.keys(BASE).map((p) => {
            const q = parts.filter((x) => x.priority === p);
            return {priority: p, base: BASE[p], qualified: q.length, rate: BASE[p] ? q.length / BASE[p] : 0, nop: sum(q, 'nop'), premium: sum(q, 'premium')};
          });
          const pct = (v) => { const x = (v || 0) * 100; return `${x > 0 && x < 0.1 ? x.toFixed(3) : x.toFixed(2)}%`; };
          return {title: 'Qualifiers by priority base', total: true, totalOverride: {rate: (r) => pct(sum(r, 'qualified') / (sum(r, 'base') || 1))},
            cols: [['priority', 'Priority', null, 'l'], ['base', 'Partners (base)', int], ['qualified', 'Qualified', int, 'pos'], ['rate', 'Qualification rate', pct], ['nop', 'NOP', int], ['premium', 'Net premium', inr]],
            rows};
        })(),
        {title: 'Qualified partners', placeholder: 'Search partner, priority or insurer', search: true, total: true, sort: ['premium', -1],
          cols: [['partner', 'Partner', null, 'l'], ['priority', 'Priority', null, 'l'], ['nop', 'NOP', int], ['multi_year', 'Multi-year NOP', int], ['premium', 'Net premium', inr], ['first_year', '1st-year premium', inr], ['extra', 'Extra 4%', inr, 'pos'], ['total_payout', 'Total payout', inr], ['insurers', 'Insurers', null, 'l wrap']],
          rows: d.booster.partners || []},
        {title: 'Qualified partners\' business by insurer · 10–31 Dec', raw: d.booster.insurers},
      ] : [],
    },
    vli: {
      title: 'December VLIs', who: 'Partner', tagline: 'Volume-linked incentive on December fresh premium · 3% to 15%', poster: null,
      rules: ['Slab is set by each partner\'s total fresh (non-PA) first-year net premium booked 1–31 Dec 2026.', 'Only policies where the grid rate is above 0% count.', 'VLI is paid at the slab rate on that fresh premium, over and above base payout.', 'Slabs: ₹25K 3%, ₹50K 5%, ₹1L 7%, ₹1.5L 8%, ₹2L 10%, ₹2.5L 12%, ₹3L+ 15%.'],
      kpis: (d) => { const r = (d.vli || []).filter((x) => x.rate > 0); return [['Partners qualified', int(sum(r, 'partners'))], ['Their Dec fresh premium', inr(sum(r, 'premium'))], ['VLI amount', inr(sum(r, 'amount'))]]; },
      tables: (d) => [{title: 'Qualified partners by VLI slab', cols: [['rate', 'VLI slab', (v) => `${v}%`, 'l'], ['partners', 'Partners', int], ['premium', 'Dec fresh premium', inr], ['amount', 'VLI amount', inr, 'pos']], rows: (d.vli || []).filter((x) => x.rate > 0), total: true}],
    },
    dubai: {
      title: '4 Mahine mein Dubai', who: 'Partner', tagline: 'D+JFM partner contest · payment 1 Dec\'26–31 Mar\'27 · booking till 10 Apr\'27', poster: 'img/dubai_full.jpg',
      rules: ['Over and above the existing VLI.', 'New premium carries 100% weightage and Port premium 50% for slab calculation.', 'New SI ≥ ₹10L and Port SI ≥ ₹15L only. Renewal, PA, PSU and cancelled policies are excluded.', 'Multi-year: full premium for Niva, Star, Magma, Care, HDFC, Aditya Birla, Bajaj, SBI and Cigna; first-year premium for others.', 'Slabs are cumulative over the 4 months; one reward per partner, for the highest slab reached.', 'Loyalty bonus: active (≥ ₹30K actual premium) in 4 months ₹10,000, 3 months ₹5,000, 2 months ₹2,000.'],
      kpis: (d) => { const x = d.dubai || {slabs: []}; const won = x.slabs.filter((s) => s.offer !== 'No slab yet'); return [['Partners qualified', int(sum(won, 'partners'))], ['Slab cash so far', inr(sum(won, 'cash'))], ['RMs with a qualifier', int((d.rm_dubai || []).filter((r) => r.slab_partners > 0).length)]]; },
      tables: (d) => [
        {title: 'Qualified partners by slab', cols: [['offer', 'Slab offer', null, 'l'], ['slab_l', 'Slab (₹ L)', (v) => `${v} L`], ['partners', 'Partners', int], ['cash', 'Slab cash', inr, 'pos']], rows: (d.dubai || {slabs: []}).slabs.filter((x) => x.offer !== 'No slab yet'), total: true},
        {title: 'Zone-wise qualifiers', total: true, sort: ['qualified', -1],
          cols: [['zone', 'Zone', null, 'l'], ['qualified', 'Qualified partners', int, 'pos'], ['qualified_basis_l', 'Qualifiers\' business (basis)', L], ['qualified_dec_premium', 'Qualifiers\' Dec premium', inr], ['cash', 'Slab cash', inr, 'pos'], ['partners', 'Partners in tracker', int]],
          rows: (d.dubai || {}).zones || []},
        {title: 'Qualified partners', placeholder: 'Search partner, name, RM or zone', search: true, total: true, sort: ['prem_basis_l', -1],
          cols: [['partner', 'Partner', null, 'l'], ['name', 'Name', null, 'l'], ['rm', 'RM', null, 'l'], ['zone', 'Zone', null, 'l'], ['prem_basis_l', 'Business (basis)', L], ['dec_premium', 'Dec premium', inr], ['offer', 'Slab offer', null, 'l'], ['cash', 'Slab cash', inr, 'pos'], ['months_active', 'Months active', int]],
          rows: (d.dubai || {}).qualified || []},
        {title: 'RMs of qualified partners', placeholder: 'Search RM name or ID', cols: [['rm_name', 'RM', null, 'l'], ['rm_id', 'RM ID', null, 'l'], ['slab_partners', 'Qualified partners', int, 'pos'], ['slab_cash', 'Slab cash', inr, 'pos']], rows: (d.rm_dubai || []).filter((r) => r.slab_partners > 0), total: true, sort: ['slab_cash', -1], search: true},
      ],
    },
    nop2: {
      title: '2nd NOP · RM Health Contest', who: 'RM', tagline: 'Partner Jodo, Reward Pao · Har Active Partner Par Pakka Inaam!', poster: 'img/rm_full.jpg',
      rules: ['Only Health Retail, New and Port (fresh) policies count.', 'A partner counts as activated with ₹30,000 or more business in the month.', '2 activated partners in the month: ₹500. 3 or more: ₹1,000.', 'Payment 1–31 Dec 2026; booking 1 Dec 2026 – 10 Jan 2027.', 'Agency RMs only (East & Central, RON, West, South, North).', 'Reward paid in the incentive cycle after removing cancelled policies.'],
      kpis: (d) => { const q = (d.rm_nop2 || []).filter((x) => x.payout > 0); return [['RMs qualified', int(q.length)], ['RMs at ₹1,000', int(q.filter((x) => x.payout >= 1000).length)], ['RMs at ₹500', int(q.filter((x) => x.payout > 0 && x.payout < 1000).length)], ['Total RM payout', inr(sum(q, 'payout'))]]; },
      tables: (d) => [{title: 'ZH-wise', total: true, sort: ['rms_qualified', -1],
          cols: [['zh', 'ZH', null, 'l'], ['rms', 'RMs in contest', int], ['rms_qualified', 'RMs qualified', int, 'pos'], ['rms_1000', 'At ₹1,000', int], ['rms_500', 'At ₹500', int], ['activated', 'Activated partners', int], ['payout', 'RM payout', inr, 'pos']],
          rows: Object.values((d.rm_nop2 || []).reduce((g, r) => { const k = r.zh || 'Unmapped'; const o = g[k] || (g[k] = {zh: k, rms: 0, rms_qualified: 0, rms_1000: 0, rms_500: 0, activated: 0, payout: 0}); o.rms++; if (r.payout > 0) { o.rms_qualified++; o.activated += r.eligible_partners; o.payout += r.payout; if (r.payout >= 1000) o.rms_1000++; else o.rms_500++; } return g; }, {}))},
        {title: 'Qualified RMs', placeholder: 'Search RM, ID or ZH', cols: [['rm_name', 'RM', null, 'l'], ['rm_id', 'RM ID', null, 'l'], ['zh', 'ZH', null, 'l'], ['eligible_partners', 'Activated partners', int, 'pos'], ['payout', 'RM payout', inr, 'pos']], rows: (d.rm_nop2 || []).filter((x) => x.payout > 0), total: true, sort: ['payout', -1], search: true}],
    },
  };
  const cfg = CFG[C] || CFG.booster;

  // static parts
  document.title = `${cfg.title} · Health Dashboard`;
  document.getElementById('title').textContent = cfg.title;
  document.getElementById('crumb-cur').textContent = cfg.title;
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
    if (spec.search) { const inp = el('input'); inp.type = 'search'; inp.id = 'q'; inp.placeholder = spec.placeholder || 'Search'; inp.style.margin = '0 0 10px'; inp.oninput = () => { q = inp.value.toLowerCase(); draw(); }; box.append(inp); }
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
      if (q) rows = rows.filter((r) => Object.values(r).filter((v) => typeof v === 'string').join(' ').toLowerCase().includes(q));
      if (sort) { const [k, dir] = sort; rows.sort((a, b) => { const x = a[k], y = b[k]; return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) * dir; }); }
      const th = el('thead'), hr = el('tr');
      spec.cols.forEach(([f, label, , cls]) => { const h = el('th', (cls || '').includes('l') ? 'l' : '', label); if (sort && sort[0] === f) h.append(el('span', 'ar', sort[1] > 0 ? '▲' : '▼')); h.onclick = () => { sort = [f, sort && sort[0] === f ? -sort[1] : -1]; draw(); }; hr.append(h); });
      th.append(hr);
      const tb = el('tbody');
      if (!rows.length) { const tr = el('tr'); const td = el('td', 'l', 'No rows yet.'); td.colSpan = spec.cols.length; tr.append(td); tb.append(tr); }
      rows.forEach((r) => { const tr = el('tr'); spec.cols.forEach(([f, , fmt, cls]) => tr.append(el('td', cls || '', fmt ? fmt(r[f]) : (r[f] || '—')))); tb.append(tr); });
      t.append(th, tb);
      if (spec.total) { const tf = el('tfoot'), fr = el('tr'); spec.cols.forEach(([f, , fmt, cls], i) => fr.append(el('td', i === 0 ? 'l' : '', i === 0 ? 'Total' : spec.totalOverride && spec.totalOverride[f] ? spec.totalOverride[f](rows) : (fmt && !(cls || '').includes('l') && !/rate|slab_l|rm_id|months_active/.test(f) ? fmt(sum(rows, f)) : '')))); tf.append(fr); t.append(tf); }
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
    HDAuth.busy(true, force ? 'Refreshing data…' : 'Loading contest details…');
    try {
      const params = {view: 'detail', token: HDAuth.token()}; if (force) params.nocache = 1;
      const d = await HDAuth.call(params);
      if (HDAuth.handle(d)) return;
      if (!d || !('rm_nop2' in d)) throw new Error((d && d.message) || 'the feed has no contest details yet. Update Code.gs in Apps Script and deploy a new version.');
      render(d); HDAuth.stale(d); err.hidden = true;
    } catch (e) { err.hidden = false; err.textContent = `Couldn't load contest details: ${e.message}`; document.getElementById('updated').textContent = ''; }
    finally { HDAuth.busy(false); }
  }
  const btn = document.getElementById('refresh');
  btn.onclick = async () => { btn.disabled = true; btn.textContent = 'Refreshing…'; await load(true); btn.disabled = false; btn.textContent = '↻ Refresh data'; };
  HDAuth.ensure(() => { load(); if (!window.__hdTimer) window.__hdTimer = setInterval(() => { if (HDAuth.signedIn()) load(); }, 5 * 60 * 1000); });
})();
