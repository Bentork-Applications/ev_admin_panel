# Sales CRM Panel – Final Regression Audit & Remaining Sign-Off

- **Project:** `/Users/apple/Desktop/ev_admin_panel/ev_admin_panel`
- **Live Frontend:** `https://admin.bentork.in`
- **API Base URL:** `https://dev.bentork.in/api`
- **Audit Date:** 2026-12-14
- **Source Files Modified During Audit:** **ZERO**

---

## 1. Status Summary (PASS / FAIL / BLOCKED)

| Check | Status | Details / Evidence |
|---|---|---|
| **Git Status & Diff (`git status -s && git diff --stat`)** | **PASS** | `7 files changed, 109 insertions(+), 38 deletions(-)` (`OpportunityDetailDrawer.jsx`, `CreateSalesOrderModal.jsx`, `crmService.js`, `staffService.js`, `jwtUtils.js`, `crmService.test.js`, `jwtUtils.test.js`) + markdown reports; **0 backend files** |
| **Unit Test Suite (`tests/unit/**/*.test.js`)** | **PASS** | `238 / 238` passed across `84` suites (`0` failed, `0` skipped) |
| **ESLint (Sales CRM & Modified Scope)** | **PASS** | `0` errors, `0` warnings |
| **Production Build (`npm run build`)** | **PASS** | `vite build` succeeded cleanly in `11.43s` (`3080` modules) |
| **S3 / CloudFront SPA Deep-Link Fallback (`https://admin.bentork.in/login`)** | **FAIL (Infra)** | Returns `HTTP/2 404` (`x-amz-error-code: NoSuchKey`, `x-amz-error-detail-key: login`, `server: AmazonS3`, `x-cache: Error from cloudfront`). CloudFront Custom Error Response (`403/404 → /index.html` with `HTTP 200`) is missing. |
| **ADMIN & SALES_ADMIN Live Permissions** | **BLOCKED** | Credentials not provided in this session |
| **15-Module Live Browser & Workflow QA** | **BLOCKED** | Credentials & browser automation (`chrome_devtools` MCP, Playwright, Puppeteer, port `9222`) unavailable |

---

## 2. Manual QA Checklist — All 15 Sales CRM Modules (Pending Live Credentials)

1. **Sales Dashboard:** Verify KPI cards, Lead Source Donut & Revenue Trend charts render on Desktop (`1440×900`), Tablet (`768×1024`), and Mobile (`375×812`) with no `width(-1)` console warnings; verify tab switching & refresh.
2. **Leads:** Verify Create Lead (Company → Contact dropdown), Edit (`PUT /crm/leads/{id}`), Delete (`DELETE /crm/leads/{id}`), duplicate `409` banner, Bulk Assign (`GET /crm/staff`), Lost Request & Admin Lost Review (`PENDING`/`APPROVED`/`REVOKED`), search, and pagination.
3. **Companies & Contacts:** Verify Company CRUD, Contact Create/Edit/Delete, and Company 360 drawer.
4. **Activities:** Verify Log Activity, Snooze/Reschedule (`PUT /crm/activities/{id}/reschedule`), past-date validation, and Complete Activity.
5. **Requirements:** Verify Requirement creation, Lead/Opportunity linking, and persistence after refresh.
6. **Opportunities:** Verify Kanban drag/stage updates, Edit/Delete (Delete disabled when `WON` or `linkedOrderId != null`), Won → Order Tracking (`linkedOrderId` + validation), and absence of Weighted Value.
7. **Quotations:** Verify Create, Edit (`DRAFT`/`SENT`), Delete (disabled when `ACCEPTED`), Rejected tab, search/filter, and Convert to Order.
8. **Orders & Payments:** Verify Create Order (`10-digit`/`91`/`+91` phone), Record Payment (`POST /crm/orders/{id}/payments`), and Payment History (`GET /crm/orders/{id}/payments`) after refresh.
9. **Campaigns:** Verify Campaign creation, audience linking, and status updates.
10. **Audience Builder:** Verify filter criteria, preview, and saved segments.
11. **IndiaMART:** Verify `POST /crm/indiamart/sync` and `GET /crm/indiamart/leads` rendering.
12. **Reports:** Verify conversion & pipeline report totals match backend data.
13. **Settings:** Verify `settingKey`/`settingValue` mapping and API error/empty states.
14. **Sequential Follow-up Hub:** Verify Excel import, Rounds 1–5 scheduling/progression, and refresh persistence.
15. **Call Logs & Follow-up History:** Verify **Find Contact** (`8686011001` / `sj020420@gmail.com` Lead-linked, `+91`/case-insensitive email matching) and call logging without duplicate contacts.

---

## 3. Role-Based & Workflow Sign-Off Matrix (`BLOCKED`)
- **ADMIN:** Login/logout, JWT `authorities: ["ADMIN"]`, `/api/admin/alladmin`, `/api/admin/staff-count`, `/api/admin/notifications/my`, Lost Review Approve/Revoke, self-demotion guard in `staffedit.jsx`.
- **SALES_ADMIN:** Login/logout, JWT `authorities: ["SALES_ADMIN"]`, `/api/crm/staff` (`200`), zero `403` calls to `/api/admin/alladmin`, Admin-only pages & Approve/Revoke hidden.
- **Core Workflows:** Lead → Opportunity → Quotation → Order → Payment; Lead Lost → Pending Lost Review → Admin Approve/Revoke; Sequential Follow-up Rounds 1–5.

---

## 4. Final Production Readiness Status
- **Codebase & Automated Verification:** **PASS** (`238/238` unit tests, `0` ESLint errors/warnings, `npm run build` `11.43s`, `git diff --stat` verified clean with **0** backend changes).
- **Overall Production Sign-Off:** **NOT READY FOR FINAL SIGN-OFF** until:
  1. **CloudFront / S3 SPA Fallback** is configured (`403`/`404` → `/index.html` returning `HTTP 200`) so `/login` and `/dashboard/crm/*` deep links do not return `404 NoSuchKey`.
  2. **Live Authenticated QA** is completed across the 15-module checklist above with `ADMIN` and `SALES_ADMIN` accounts.
