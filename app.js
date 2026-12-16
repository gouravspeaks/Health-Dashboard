(() => {
  if (window.Chart) { Chart.defaults.font.family = 'Poppins, sans-serif'; Chart.defaults.color = '#6F727C'; }
  const lakh = (v) => (v == null ? '—' : `₹${(v / 1e5).toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})} L`);
  const int = (v) => (v == null ? '—' : Math.round(v).toLocaleString('en-IN'));
  const pct = (v) => (v == null ? '—' : `${(v * 100).toFixed(1)}%`);
  const fmt = {lakh, pct};

  const charts = [
    ['fp_nop', 'F+P NOP', int, '#F34653'], ['fp_premium', 'F+P premium (₹ L)', lakh, '#F34653'], ['fp_active_partners', 'F+P active partners', int, '#F34653'],
    ['overall_nop', 'Overall NOP', int, '#333846'], ['overall_premium', 'Overall premium (₹ L)', lakh, '#333846'], ['overall_active_partners', 'Overall active partners', int, '#333846'],
    ['fp_new_partners', 'New partners active (F+P)', int, '#007FFF'], ['fp_return_partners', 'Return partners active (F+P)', int, '#003D7B'],
  ];

  function render(d) {
    const c = d.current || {};
    document.getElementById('month').textContent = c.month || '—';
    document.getElementById('updated').textContent = `Updated ${new Date(d.updated).toLocaleString('en-IN', {dateStyle: 'medium', timeStyle: 'short'})}`;
    document.querySelectorAll('[data-k]').forEach((el) => {
      const f = fmt[el.dataset.f] || int;
      el.textContent = f(c[el.dataset.k]);
    });
    const host = document.getElementById('charts');
    host.replaceChildren();
    const rows = d.monthly || [];
    if (!window.Chart) { host.textContent = 'Charts could not load (Chart.js blocked).'; return; }
    charts.forEach(([k, title, f, color]) => {
      const box = document.createElement('div'); box.className = 'chart';
      const h = document.createElement('h3'); h.textContent = title; box.appendChild(h);
      const wrap = document.createElement('div'); wrap.className = 'box';
      const cv = document.createElement('canvas'); wrap.appendChild(cv); box.appendChild(wrap); host.appendChild(box);
      const isLakh = f === lakh;
      new Chart(cv, {
        type: 'bar',
        data: {labels: rows.map((r) => r.month), datasets: [{data: rows.map((r) => (r[k] == null ? null : isLakh ? r[k] / 1e5 : r[k])), backgroundColor: rows.map((_, i) => (i === rows.length - 1 ? color : color + '99')), borderRadius: 6, maxBarThickness: 64}]},
        options: {
          responsive: true, maintainAspectRatio: false, layout: {padding: {top: 20}},
          plugins: {legend: {display: false}, tooltip: {callbacks: {label: (ctx) => (ctx.raw == null ? 'Not available' : isLakh ? lakh(ctx.raw * 1e5) : int(ctx.raw))}}},
          scales: {y: {beginAtZero: true, grid: {color: '#ECEDF0'}, ticks: {callback: (v) => (isLakh ? v.toLocaleString('en-IN') : int(v))}}, x: {grid: {display: false}}},
          animation: {onComplete: function () {
            const ch = this, ctx = ch.ctx; ctx.save(); ctx.font = '600 11px Poppins, sans-serif'; ctx.fillStyle = '#333846'; ctx.textAlign = 'center';
            ch.getDatasetMeta(0).data.forEach((bar, i) => { const v = ch.data.datasets[0].data[i]; ctx.fillText(v == null ? 'n/a' : isLakh ? v.toLocaleString('en-IN', {maximumFractionDigits: 0}) + ' L' : int(v), bar.x, (v == null ? bar.base : bar.y) - 6); });
            ctx.restore();
          }},
        },
      });
    });
  }

  const feedUrl = (force) => `${window.FEED_URL}${force ? `?nocache=1&t=${Date.now()}` : ''}`;

  function jsonp(url) {
    return new Promise((resolve, reject) => {
      const name = `hdFeed_${Date.now()}`;
      const sc = document.createElement('script');
      const done = () => { delete window[name]; sc.remove(); clearTimeout(t); };
      const t = setTimeout(() => { done(); reject(new Error('the feed did not answer. In Apps Script, set Who has access to Anyone and deploy a new version, or sign in to your insurancedekho.com Google account in this browser.')); }, 30000);
      window[name] = (data) => { done(); resolve(data); };
      sc.onerror = () => { done(); reject(new Error('the feed could not be reached. Check the Apps Script deployment (Anyone access, latest version with the updated Code.gs).')); };
      sc.src = `${url}${url.includes('?') ? '&' : '?'}callback=${name}&t=${Date.now()}`;
      document.head.appendChild(sc);
    });
  }

  async function load(force) {
    const err = document.getElementById('err');
    if (!window.FEED_URL || /PASTE_/.test(window.FEED_URL)) { err.hidden = false; err.textContent = 'Feed URL not set: add the Apps Script /exec URL in config.js.'; document.getElementById('updated').textContent = ''; return; }
    try {
      let data;
      try {
        const res = await fetch(feedUrl(force), {cache: 'no-store', redirect: 'follow'});
        if (!res.ok) throw new Error(`Feed returned ${res.status}`);
        data = await res.json();
      } catch (first) {
        console.warn('fetch failed, trying JSONP', first);
        data = await jsonp(feedUrl(force));
      }
      if (!data || !data.current) throw new Error('the feed answered but had no numbers. Run testFeed in Apps Script to see the error.');
      if (data.current && data.current.q_nop2_rms === undefined) {
        // older script version: count qualified RMs from the RM view instead
        try {
          const rmUrl = `${window.FEED_URL}?view=rm&t=${Date.now()}`;
          let rm;
          try { const r = await fetch(rmUrl, {cache: 'no-store'}); rm = await r.json(); } catch (e2) { rm = await jsonp(rmUrl); }
          data.current.q_nop2_rms = rm && rm.nop2 ? rm.nop2.filter((x) => x.payout > 0).length : null;
        } catch (e3) { data.current.q_nop2_rms = null; }
      }
      render(data);
      err.hidden = true;
    } catch (e) {
      err.hidden = false; err.textContent = `Couldn't load numbers: ${e.message}`;
      document.getElementById('updated').textContent = '';
    }
  }
  const btn = document.getElementById('refresh');
  if (btn) btn.onclick = async () => { btn.disabled = true; btn.textContent = 'Refreshing…'; await load(true); btn.disabled = false; btn.textContent = '↻ Refresh data'; };
  load();
  setInterval(() => load(), 5 * 60 * 1000);
})();
