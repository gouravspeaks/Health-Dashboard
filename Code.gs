/**
 * Health Dashboard feed — paste into Extensions > Apps Script of
 * "Health Business Dashboard - Live", then Deploy > New deployment > Web app
 * (Execute as: Me, Who has access: Anyone). Copy the /exec URL into config.js.
 * Returns summary numbers only (no partner-level rows).
 */
const SRC = {
  booster: '1G03CuO0hQtFme9q-zGwLDU3IQ2PNNb9s7hCw4O2rix4',
  dubai: '1kO9mmobI6cXhv81i5So57Z8rO-r8GJbNsMEFTT_ZHQQ',
  nop2: '1Kij3vBKbLuFTvFmsuBM527UlOi_ce1HDAtZgAMYWqnw',
};
const CACHE_SECONDS = 300;

function doGet(e) {
  const cache = CacheService.getScriptCache();
  let body = cache.get('feed');
  if (!body) {
    body = JSON.stringify(buildFeed_());
    try { cache.put('feed', body, CACHE_SECONDS); } catch (err) {}
  }
  // JSONP: the website loads this as a <script>, which works across domains
  // (and with "Anyone within insurancedekho.com" for signed-in viewers).
  const cb = e && e.parameter && e.parameter.callback;
  if (cb && /^[A-Za-z_$][\w$]*$/.test(cb)) {
    return ContentService.createTextOutput(cb + '(' + body + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
}

function buildFeed_() {
  const ss = SpreadsheetApp.getActive();
  const num = (v) => (typeof v === 'number' ? v : (v === '' || v == null ? null : Number(String(v).replace(/[^0-9.\-]/g, '')) || null));
  const safe = (fn) => { try { return fn(); } catch (e) { return null; } };

  const m = ss.getSheetByName('Monthly').getRange('A1:N4').getValues();
  const keys = ['month_key', 'month', 'fp_nop', 'fp_premium', 'fp_active_partners', 'fp_active_rms', 'renewal_nop', 'renewal_premium', 'overall_nop', 'overall_premium', 'overall_active_partners', 'overall_active_rms', 'fp_return_partners', 'fp_new_partners'];
  const monthly = m.slice(1).filter((r) => r[0]).map((r) => {
    const o = {};
    keys.forEach((k, i) => { o[k] = i < 2 ? String(r[i]) : num(r[i]); });
    return o;
  });

  const sk = ss.getSheetByName('Dashboard').getRange('B15:B18').getValues().map((r) => num(r[0]));

  const booster = safe(() => {
    const d = SpreadsheetApp.openById(SRC.booster);
    const dash = d.getSheetByName('Dashboard').getRange('A5:H26').getValues();
    const q = dash.find((r) => /^Qualified partners/.test(String(r[0])));
    const ret = (re) => { const r = dash.find((x) => re.test(String(x[0]))); return r ? num(r[7]) : null; };
    const vli = d.getSheetByName('VLI Dec26').getRange('D2:D6000').getValues().filter((r) => Number(r[0]) > 0).length;
    return {qualified: q ? num(q[1]) : null, vli, ret_fp: ret(/^Fresh \+ Port$/), ret_overall: ret(/^Overall \(/)};
  }) || {};
  const dubai = safe(() => SpreadsheetApp.openById(SRC.dubai).getSheetByName('Partner Tracker').getRange('K5:K3000').getValues().filter((r) => Number(r[0]) > 0).length);
  const nop2 = safe(() => SpreadsheetApp.openById(SRC.nop2).getSheetByName('Summary').getRange('F3:F5000').getValues().filter((r) => Number(r[0]) === 1).length);

  // Retention cells may be text like "10.6%" or a fraction like 0.106
  const pct = (v) => (v == null ? null : v > 1 ? v / 100 : v);

  return {
    updated: new Date().toISOString(),
    monthly,
    current: Object.assign({}, monthly[monthly.length - 1] || {}, {
      shikhar_list: sk[0], shikhar_active: sk[1], shikhar_nop: sk[2], shikhar_premium: sk[3],
      q_booster: booster.qualified ?? null, q_vli: booster.vli ?? null, q_dubai: dubai, q_nop2: nop2,
      ret_fp: pct(booster.ret_fp), ret_overall: pct(booster.ret_overall),
    }),
  };
}

/** Run once from the editor to check the feed and approve permissions. */
function testFeed() { Logger.log(JSON.stringify(buildFeed_(), null, 2)); }
