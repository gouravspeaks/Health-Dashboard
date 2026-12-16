# Adding the Health RM contest views to Shikhar 2.0

Two RM-wise views, built from the live contest sheets:

| View | What it shows per RM |
|---|---|
| **D+JFM · 4 Mahine mein Dubai** | Partners, active partners, eligible policies, weighted premium basis (₹ L), Dec premium, partners on a slab, slab cash |
| **Dec RM Contest · 2nd NOP** | Fresh partners, NOPs, premium (₹ L), eligible partners, RM payout (₹500 / ₹1,000), ZH |

Data refreshes every 5 minutes.

## Option A — embed the page (no code changes to Shikhar beyond one iframe)

```html
<iframe
  src="https://<health-dashboard-domain>/rm?embed=1&rm={EMPLOYEE_ID}"
  style="width:100%;height:900px;border:0"
  loading="lazy"></iframe>
```

URL parameters:
- `embed=1` hides the InsuranceDekho header so it sits inside Shikhar.
- `rm=<RM employee ID>` shows only that RM's rows (pass the logged-in user's employee ID). Leave it out for managers to see all RMs.
- `tab=nop2` opens on the 2nd NOP view (default is the Dubai view).

## Option B — use the JSON feed and draw it in Shikhar's own UI

`GET <Apps Script /exec URL>?view=rm` → all RMs
`GET <Apps Script /exec URL>?view=rm&rm=<RM employee ID>` → one RM

```json
{
  "updated": "2026-12-16T10:00:00.000Z",
  "dubai": [{"rm_id": "90004214", "rm_name": "Ashutosh Yadav", "partners": 12, "active_partners": 5,
             "eligible_policies": 9, "prem_basis_l": 2.41, "slab_partners": 1, "slab_cash": 1000, "dec_premium": 145230}],
  "nop2":  [{"rm_id": "90008207", "rm_name": "Venkatesh Rao Kadam", "zh": "Vishwanath D", "fresh_partners": 6,
             "nops": 9, "premium_l": 2.1, "eligible_partners": 4, "payout": 1000}]
}
```

CORS is open (Apps Script `ContentService`), so it can be called from the browser or from Shikhar's server.

## Notes
- RM ID for the Dubai view comes from the partner→RM mapping in the Health booking data; partners with no booking since October show under the RM name with a blank ID.
- The feed returns RM-level totals only, no customer data.
