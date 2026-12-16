/**
 * Health Dashboard feed — paste into Extensions > Apps Script of
 * "Health Business Dashboard - Live", then Deploy > New deployment > Web app
 * (Execute as: Me, Who has access: Anyone). Copy the /exec URL into config.js.
 * Login: email one-time code (@insurancedekho.com only). Data is returned only to
 * emails listed in the "Access" tab (Active = Y). Others can request access, which
 * is logged in "Access Requests" and mailed to the admin.
 */
const SRC = {
  booster: '1G03CuO0hQtFme9q-zGwLDU3IQ2PNNb9s7hCw4O2rix4',
  dubai: '1kO9mmobI6cXhv81i5So57Z8rO-r8GJbNsMEFTT_ZHQQ',
  nop2: '1Kij3vBKbLuFTvFmsuBM527UlOi_ce1HDAtZgAMYWqnw',
};
const CACHE_SECONDS = 300;

const ALLOWED_DOMAIN = 'insurancedekho.com';
const ADMIN_EMAIL = 'gourav.gharai@insurancedekho.com';
const TOKEN_DAYS = 7;

function out_(obj, cb) {
  const body = typeof obj === 'string' ? obj : JSON.stringify(obj);
  if (cb && /^[A-Za-z_$][\w$]*$/.test(cb)) {
    return ContentService.createTextOutput(cb + '(' + body + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  const cb = p.callback;
  try {
    // ---- login / access actions ----
    if (p.action === 'otp') return out_(sendOtp_(p.email), cb);
    if (p.action === 'verify') return out_(verifyOtp_(p.email, p.code), cb);
    if (p.action === 'me') { const u = whoAmI_(p.token); return out_(u ? Object.assign({ok: true}, u) : {error: 'unauthorized'}, cb); }
    if (p.action === 'request') return out_(requestAccess_(p.token, p.reason), cb);

    // ---- data: only for whitelisted, logged-in users ----
    const u = whoAmI_(p.token);
    if (!u) return out_({error: 'unauthorized'}, cb);
    if (!u.allowed) return out_({error: 'forbidden', email: u.email, requested: u.requested}, cb);

    const view = p.view === 'rm' ? 'rm' : p.view === 'detail' ? 'detail' : 'feed';
    const cache = CacheService.getScriptCache();
    let body = p.nocache ? null : cacheGet_(cache, view);
    if (!body) {
      const built = view === 'rm' ? buildRmFeed_() : view === 'detail' ? buildDetailFeed_() : buildFeed_();
      body = JSON.stringify(lastGood_(view, built));
      cachePut_(cache, view, body);
    }
    if (view === 'rm' && p.rm) {
      const o = JSON.parse(body), id = String(p.rm).trim();
      o.dubai = o.dubai.filter((r) => r.rm_id === id); o.nop2 = o.nop2.filter((r) => r.rm_id === id);
      body = JSON.stringify(o);
    }
    return out_(body, cb);
  } catch (err) {
    return out_({error: 'server', message: String(err && err.message || err)}, cb);
  }
}

/* ---------------- Cache (chunked, CacheService caps each value at 100 KB) ---------------- */

function cachePut_(cache, key, body) {
  try {
    const size = 90000, parts = {}, n = Math.ceil(body.length / size);
    for (let i = 0; i < n; i++) parts[key + '_' + i] = body.slice(i * size, (i + 1) * size);
    parts[key + '_n'] = String(n);
    cache.putAll(parts, CACHE_SECONDS);
  } catch (err) {}
}

function cacheGet_(cache, key) {
  try {
    const n = Number(cache.get(key + '_n') || 0); if (!n) return null;
    const keys = []; for (let i = 0; i < n; i++) keys.push(key + '_' + i);
    const got = cache.getAll(keys); let out = '';
    for (const k of keys) { if (got[k] == null) return null; out += got[k]; }
    return out;
  } catch (err) { return null; }
}

/* ---------------- Last good numbers (when the Live sheet goes dark) ---------------- */

/** The Live sheet's Booking tab sometimes empties while it refreshes. Then the feed serves the last good copy, marked stale. */
function sourceHealthy_() {
  const sh = SpreadsheetApp.getActive().getSheetByName('Data');
  const n = sh.getRange('A2:A').getValues().filter((r) => r[0] !== '' && r[0] != null).length;
  return n >= 1000;
}

function lastGood_(view, built) {
  const props = PropertiesService.getScriptProperties();
  const key = 'LASTGOOD_' + view;
  if (sourceHealthy_()) {
    try {
      const txt = JSON.stringify(built);
      let id = props.getProperty(key);
      let file = null;
      try { file = id ? DriveApp.getFileById(id) : null; } catch (e) { file = null; }
      if (file && !file.isTrashed()) file.setContent(txt);
      else { file = DriveApp.createFile('Health Dashboard cache - ' + view + '.json', txt, 'application/json'); props.setProperty(key, file.getId()); }
    } catch (e) {}
    return built;
  }
  try {
    const id = props.getProperty(key);
    if (id) {
      const saved = JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString());
      saved.stale = true; saved.stale_reason = 'The Live sheet is refreshing. Showing the last good numbers.';
      return saved;
    }
  } catch (e) {}
  built.stale = true; built.stale_reason = 'The Live sheet is refreshing and no saved copy exists yet.';
  return built;
}

/* ---------------- Login (email one-time code) ---------------- */

function cleanEmail_(email) {
  const em = String(email || '').trim().toLowerCase();
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+$/.test(em)) return null;
  if (em.split('@')[1] !== ALLOWED_DOMAIN) return null;
  return em;
}

function sendOtp_(email) {
  const em = cleanEmail_(email);
  if (!em) return {error: 'domain', message: 'Use your @' + ALLOWED_DOMAIN + ' email.'};
  const cache = CacheService.getScriptCache();
  const tries = Number(cache.get('otpn:' + em) || 0);
  if (tries >= 5) return {error: 'limit', message: 'Too many codes requested. Try again in 15 minutes.'};
  const code = String(Math.floor(100000 + Math.random() * 900000));
  cache.put('otp:' + em, code, 600);
  cache.put('otpn:' + em, String(tries + 1), 900);
  MailApp.sendEmail({
    to: em, name: 'Health Dashboard',
    subject: 'Your Health Dashboard login code: ' + code,
    htmlBody: '<div style="font-family:Arial,sans-serif;color:#333846"><p>Your login code for the Health Dashboard is</p>' +
      '<p style="font-size:28px;font-weight:700;letter-spacing:6px;color:#F34653">' + code + '</p>' +
      '<p style="color:#6F727C;font-size:12px">It expires in 10 minutes. If you did not try to log in, ignore this mail.</p></div>',
  });
  return {ok: true};
}

function verifyOtp_(email, code) {
  const em = cleanEmail_(email);
  if (!em) return {error: 'domain', message: 'Use your @' + ALLOWED_DOMAIN + ' email.'};
  const cache = CacheService.getScriptCache();
  const want = cache.get('otp:' + em);
  if (!want) return {error: 'code', message: 'That code has expired. Request a new one.'};
  if (String(code || '').trim() !== want) {
    const bad = Number(cache.get('otpbad:' + em) || 0) + 1;
    if (bad >= 5) { cache.remove('otp:' + em); cache.remove('otpbad:' + em); return {error: 'code', message: 'Too many wrong tries. Request a new code.'}; }
    cache.put('otpbad:' + em, String(bad), 600);
    return {error: 'code', message: `That code is wrong. ${5 - bad} tries left.`};
  }
  cache.remove('otpbad:' + em);
  cache.remove('otp:' + em);
  const token = makeToken_(em);
  const u = whoAmI_(token);
  return Object.assign({ok: true, token}, u);
}

function secret_() {
  const props = PropertiesService.getScriptProperties();
  let s = props.getProperty('AUTH_SECRET');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('AUTH_SECRET', s); }
  return s;
}

function sign_(text) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(text, secret_())).replace(/=+$/, '');
}

function makeToken_(em) {
  const exp = Date.now() + TOKEN_DAYS * 86400000;
  const payload = Utilities.base64EncodeWebSafe(em + '|' + exp).replace(/=+$/, '');
  return payload + '.' + sign_(payload);
}

function whoAmI_(token) {
  if (!token || String(token).indexOf('.') < 0) return null;
  const [payload, sig] = String(token).split('.');
  if (sign_(payload) !== sig) return null;
  let raw;
  try { raw = Utilities.newBlob(Utilities.base64DecodeWebSafe(payload + '==='.slice((payload.length + 3) % 4))).getDataAsString(); } catch (e) { return null; }
  const [em, exp] = raw.split('|');
  if (!em || Number(exp) < Date.now()) return null;
  const acl = accessList_();
  const row = acl[em];
  return {email: em, allowed: !!(row && row.active), role: row ? row.role : '', requested: pendingRequest_(em)};
}

function accessList_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('acl');
  if (hit) return JSON.parse(hit);
  const v = SpreadsheetApp.getActive().getSheetByName('Access').getRange('A2:C200').getValues();
  const acl = {};
  v.forEach((r) => { const em = String(r[0]).trim().toLowerCase(); if (em) acl[em] = {role: String(r[1] || 'Viewer').trim(), active: String(r[2] || 'Y').trim().toUpperCase() !== 'N'}; });
  cache.put('acl', JSON.stringify(acl), 60);
  return acl;
}

function pendingRequest_(em) {
  const sh = SpreadsheetApp.getActive().getSheetByName('Access Requests');
  if (sh.getLastRow() < 2) return false;
  return sh.getRange(2, 2, sh.getLastRow() - 1, 2).getValues().some((r) => String(r[0]).toLowerCase() === em && String(r[1]) === 'Pending');
}

function requestAccess_(token, reason) {
  const u = whoAmI_(token);
  if (!u) return {error: 'unauthorized'};
  if (u.allowed) return {ok: true, allowed: true};
  if (u.requested) return {ok: true, requested: true};
  const sh = SpreadsheetApp.getActive().getSheetByName('Access Requests');
  sh.appendRow([new Date(), u.email, 'Pending', String(reason || '').slice(0, 300), '']);
  const sheetUrl = SpreadsheetApp.getActive().getUrl() + '#gid=' + sh.getSheetId();
  MailApp.sendEmail({
    to: ADMIN_EMAIL, name: 'Health Dashboard',
    subject: 'Health Dashboard: access request from ' + u.email,
    htmlBody: '<div style="font-family:Arial,sans-serif;color:#333846"><p><b>' + u.email + '</b> has asked for access to the Health Dashboard.</p>' +
      (reason ? '<p>Reason: ' + String(reason).slice(0, 300) + '</p>' : '') +
      '<p>To approve, add the email to the <b>Access</b> tab (Active = Y) and mark the request Approved. <a href="' + sheetUrl + '">Open the requests</a>.</p></div>',
  });
  return {ok: true, requested: true};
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
  // 2nd NOP is an RM contest: count RMs with a payout (Rs 500 / Rs 1,000) in the RM table (Summary G:K, column J)
  const nop2 = safe(() => { const seen = {}; return SpreadsheetApp.openById(SRC.nop2).getSheetByName('Summary').getRange('G3:J5000').getValues().filter((r) => { const id = String(r[0]).trim(); if (!id || seen[id]) return false; seen[id] = 1; return num(r[3]) > 0; }).length; });

  // Retention cells may be text like "10.6%" or a fraction like 0.106
  const pct = (v) => (v == null ? null : v > 1 ? v / 100 : v);

  return {
    updated: new Date().toISOString(),
    monthly,
    current: Object.assign({}, monthly[monthly.length - 1] || {}, {
      shikhar_list: sk[0], shikhar_active: sk[1], shikhar_nop: sk[2], shikhar_premium: sk[3],
      q_booster: booster.qualified ?? null, q_vli: booster.vli ?? null, q_dubai: dubai, q_nop2_rms: nop2,
      ret_fp: pct(booster.ret_fp), ret_overall: pct(booster.ret_overall),
    }),
  };
}

/** Run once from the editor to check the feed and approve permissions. */
function testFeed() { Logger.log(JSON.stringify(buildFeed_(), null, 2)); }

/**
 * RM-wise views for the Shikhar dashboard:
 *  - dubai: 4 Mahine mein Dubai (D+JFM partner contest), one row per RM
 *  - nop2:  Dec RM Contest (2nd NOP), one row per RM
 * Call with ?view=rm (all RMs) or ?view=rm&rm=<RM employee ID> (one RM).
 */
function buildRmFeed_() {
  const ss = SpreadsheetApp.getActive();
  const n = (v) => (typeof v === 'number' ? v : Number(String(v).replace(/[^0-9.\-]/g, '')) || 0);

  // partner -> RM ID from the Live sheet bookings (Data tab of this sheet)
  const data = ss.getSheetByName('Data').getRange('A2:F').getValues();
  const rmOf = {};
  data.forEach((r) => { if (r[0] && r[5]) rmOf[String(r[0]).trim()] = String(r[5]).trim(); });

  // Dubai Partner Tracker: B partner, C name, D RM name, E eligible policies, H weighted prem basis (L), K slab cash, N actual prem Dec
  const pt = SpreadsheetApp.openById(SRC.dubai).getSheetByName('Partner Tracker').getRange('B5:N3000').getValues().filter((r) => r[0]);
  const dub = {};
  pt.forEach((r) => {
    const partner = String(r[0]).trim(), rmName = String(r[2]).trim();
    const id = rmOf[partner] || '';
    const k = id || 'name:' + rmName;
    const o = dub[k] || (dub[k] = {rm_id: id, rm_name: rmName, partners: 0, active_partners: 0, eligible_policies: 0, prem_basis_l: 0, slab_partners: 0, slab_cash: 0, dec_premium: 0});
    o.partners += 1;
    if (n(r[3]) > 0) o.active_partners += 1;
    o.eligible_policies += n(r[3]);
    o.prem_basis_l += n(r[6]);
    if (n(r[9]) > 0) { o.slab_partners += 1; o.slab_cash += n(r[9]); }
    o.dec_premium += n(r[12]);
  });
  const dubai = Object.values(dub).map((o) => Object.assign(o, {prem_basis_l: Math.round(o.prem_basis_l * 100) / 100})).sort((a, b) => b.prem_basis_l - a.prem_basis_l);

  // 2nd NOP Summary: RM table in G:K (RM ID, RM Name, Eligible Partners, Rs 500/1000, ZH); partner rows in A:F
  const sm = SpreadsheetApp.openById(SRC.nop2).getSheetByName('Summary').getRange('A3:K5000').getValues();
  const parts = {};
  sm.forEach((r) => {
    if (!r[0] || !r[3]) return;
    const id = String(r[3]).trim();
    const o = parts[id] || (parts[id] = {partners: 0, nops: 0, premium_l: 0});
    o.partners += 1; o.nops += n(r[1]); o.premium_l += n(r[2]);
  });
  const seenRm = {};
  const nop2 = sm.filter((r) => { const id = String(r[6]).trim(); if (!id || seenRm[id]) return false; seenRm[id] = 1; return true; }).map((r) => {
    const id = String(r[6]).trim(), x = parts[id] || {partners: 0, nops: 0, premium_l: 0};
    return {rm_id: id, rm_name: String(r[7]).trim(), zh: String(r[10]).trim(), fresh_partners: x.partners, nops: x.nops, premium_l: Math.round(x.premium_l * 100) / 100, eligible_partners: n(r[8]), payout: n(r[9])};
  }).sort((a, b) => b.eligible_partners - a.eligible_partners || b.premium_l - a.premium_l);

  return {updated: new Date().toISOString(), dubai, nop2};
}

function testRmFeed() { const o = buildRmFeed_(); Logger.log(JSON.stringify({dubai: o.dubai.slice(0, 3), nop2: o.nop2.slice(0, 3), counts: [o.dubai.length, o.nop2.length]}, null, 2)); }

/**
 * Contest detail (summary-level only, no partner rows). ?view=detail
 */
function buildDetailFeed_() {
  const n = (v) => (typeof v === 'number' ? v : Number(String(v).replace(/[^0-9.\-]/g, '')) || 0);
  const safe = (fn) => { try { return fn(); } catch (e) { return null; } };
  const rm = safe(buildRmFeed_) || {dubai: [], nop2: []};

  const booster = safe(() => {
    const d = SpreadsheetApp.openById(SRC.booster).getSheetByName('Dashboard').getRange('A1:I120').getDisplayValues();
    const find = (re) => d.findIndex((r) => re.test(r[0]));
    const block = (start) => {
      let w = d[start].length; while (w > 1 && d[start][w - 1] === '') w--;
      const out = []; for (let i = start; i < d.length && d[i][0]; i++) out.push(d[i].slice(0, w)); return out;
    };
    const summary = d.slice(4, 17).filter((r) => r[0] && r[1]).map((r) => [r[0].trim(), r[1]]);
    const pi = find(/^Priority$/), ii = find(/^Insurer$/);
    // qualified partners' detail from the Calc tab (contest fresh policies, 10-31 Dec)
    const calc = SpreadsheetApp.openById(SRC.booster).getSheetByName('Calc').getRange('A2:AP').getValues();
    const bp = {};
    calc.forEach((r) => {
      if (!r[0] || n(r[32]) !== 1) return; // AG: contest fresh
      const k = String(r[0]).trim();
      const o = bp[k] || (bp[k] = {partner: k, priority: String(r[41] || '').trim(), nop: 0, premium: 0, first_year: 0, multi_year: 0, payin: 0, grid_payout: 0, extra: 0, total_payout: 0, insurers: {}});
      o.nop++; o.premium += n(r[6]); o.first_year += n(r[27]);
      if (n(r[7]) > 1) o.multi_year++;
      o.payin += n(r[28]); o.grid_payout += n(r[38]) ; o.extra += n(r[37]); o.total_payout += n(r[39]);
      o.insurers[String(r[13] || r[1])] = 1;
    });
    const partners = Object.values(bp).map((o) => Object.assign(o, {insurers: Object.keys(o.insurers).join(', ')})).sort((a, b) => b.premium - a.premium);
    return {summary, priority: pi >= 0 ? block(pi) : [], insurers: ii >= 0 ? block(ii) : [], partners};
  });

  const vli = safe(() => {
    const v = SpreadsheetApp.openById(SRC.booster).getSheetByName('VLI Dec26').getRange('A2:D6000').getValues().filter((r) => r[0]);
    const g = {};
    v.forEach((r) => { const rate = Math.round(n(r[2]) * (n(r[2]) <= 1 ? 100 : 1)); const k = rate || 0; const o = g[k] || (g[k] = {rate: k, partners: 0, premium: 0, amount: 0}); o.partners++; o.premium += n(r[1]); o.amount += n(r[3]); });
    return Object.values(g).sort((a, b) => b.rate - a.rate);
  });

  const dubai = safe(() => {
    const pt = SpreadsheetApp.openById(SRC.dubai).getSheetByName('Partner Tracker').getRange('B5:T3000').getValues().filter((r) => r[0]);
    const g = {};
    pt.forEach((r) => { const offer = String(r[8] || '').trim(); const k = offer && offer !== '—' ? offer : 'No slab yet'; const o = g[k] || (g[k] = {offer: k, slab_l: n(r[7]), partners: 0, cash: 0}); o.partners++; o.cash += n(r[9]); });
    // partner -> zone from the Health bookings (Data tab: A partner, J zone)
    const zoneOf = {};
    SpreadsheetApp.getActive().getSheetByName('Data').getRange('A2:J').getValues().forEach((r) => { if (r[0] && r[9]) zoneOf[String(r[0]).trim()] = String(r[9]).trim(); });
    const qualified = pt.filter((r) => n(r[9]) > 0).map((r) => ({partner: String(r[0]).trim(), name: String(r[1]).trim(), rm: String(r[2]).trim(), zone: zoneOf[String(r[0]).trim()] || 'Unmapped',
      prem_basis_l: Math.round(n(r[6]) * 100) / 100, slab_l: n(r[7]), offer: String(r[8]).trim(), cash: n(r[9]), dec_premium: n(r[12]), months_active: n(r[16])}))
      .sort((a, b) => b.prem_basis_l - a.prem_basis_l);
    const zg = {};
    pt.forEach((r) => {
      const z = zoneOf[String(r[0]).trim()] || 'Unmapped';
      const o = zg[z] || (zg[z] = {zone: z, partners: 0, qualified: 0, cash: 0, qualified_basis_l: 0, qualified_dec_premium: 0, all_basis_l: 0});
      o.partners++; o.all_basis_l += n(r[6]);
      if (n(r[9]) > 0) { o.qualified++; o.cash += n(r[9]); o.qualified_basis_l += n(r[6]); o.qualified_dec_premium += n(r[12]); }
    });
    const zones = Object.values(zg).map((o) => Object.assign(o, {qualified_basis_l: Math.round(o.qualified_basis_l * 100) / 100, all_basis_l: Math.round(o.all_basis_l * 100) / 100})).sort((a, b) => b.qualified - a.qualified || b.qualified_basis_l - a.qualified_basis_l);
    const months = {};
    pt.forEach((r) => { const m = n(r[16]); months[m] = (months[m] || 0) + 1; });
    return {slabs: Object.values(g).sort((a, b) => b.slab_l - a.slab_l), active_months: months, qualified, zones, partners: pt.length,
      loyalty: pt.reduce((a, r) => a + n(r[17]), 0), total_reward: pt.reduce((a, r) => a + n(r[18]), 0)};
  });

  return {updated: new Date().toISOString(), booster, vli, dubai, rm_dubai: rm.dubai, rm_nop2: rm.nop2};
}
