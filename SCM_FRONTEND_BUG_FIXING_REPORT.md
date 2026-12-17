# SCM Module – Frontend Bug Fixing & Regression Testing Report

- **Project:** `/Users/apple/Desktop/ev_admin_panel/ev_admin_panel`
- **Date:** 2026-12-15
- **Backend Files Modified:** **ZERO**

---

## 1. Bugs Identified & Root Causes

| # | Module / File | Root Cause | Severity |
|---|---|---|---|
| 1 | [MaterialReports.jsx](file:///Users/apple/Desktop/ev_admin_panel/ev_admin_panel/src/pages/Admin/MaterialReports.jsx#L139-L238) | `isWithinDateRange` was declared as a plain function in render scope and used inside 3 `useMemo` hooks (`filteredMaterialIns`, `filteredMaterialOuts`, `filteredStocks`), causing 3 `react-hooks/exhaustive-deps` warnings. | Low |
| 2 | [ScmDashboard.jsx](file:///Users/apple/Desktop/ev_admin_panel/ev_admin_panel/src/pages/Admin/dashboards/ScmDashboard.jsx#L84-L85) | Read `localStorage.getItem("userRole")` directly when deciding between `orderService.adminGetAllOrders()` and `orderService.scmGetOrders()`. Stale `localStorage` values could trigger `403` on `/api/orders/admin/all`. | Medium |
| 3 | [PurchaseOrders.jsx](file:///Users/apple/Desktop/ev_admin_panel/ev_admin_panel/src/pages/Admin/PurchaseOrders.jsx#L43-L48) | Read `localStorage.getItem("userRole")` directly instead of `getAuthenticatedUserRole()` (`jwtUtils.js`) when resolving `currentRole` and `canManagePO`. | Medium |

---

## 2. Files Modified
- **Frontend Source Files (3):**
  1. `src/pages/Admin/MaterialReports.jsx`
  2. `src/pages/Admin/dashboards/ScmDashboard.jsx`
  3. `src/pages/Admin/PurchaseOrders.jsx`
- **Regression Test Files (3):**
  1. `tests/unit/scm/ScmDashboard.test.js`
  2. `tests/unit/scm/VendorsAndPOs.test.js`
  3. `tests/unit/scm/MaterialReportsAndModals.test.js`
- **Backend Files Modified:** **ZERO**

---

## 3. Fix Implementation Details
1. **`MaterialReports.jsx`:** Wrapped `isWithinDateRange` in `useCallback(..., [startDate, endDate])` and updated dependency arrays for `filteredMaterialIns`, `filteredMaterialOuts`, and `filteredStocks` `useMemo` hooks.
2. **`ScmDashboard.jsx`:** Imported `getAuthenticatedUserRole` and `isAdminRole` from `../../../utils/jwtUtils` and replaced direct `localStorage.getItem("userRole")` reads so `ADMIN` calls `orderService.adminGetAllOrders()` and `SCM_ADMIN` calls `orderService.scmGetOrders()`.
3. **`PurchaseOrders.jsx`:** Imported `getAuthenticatedUserRole` from `../../utils/jwtUtils` and replaced `localStorage.getItem("userRole")` in `currentRole` `useMemo` while preserving `propUserRole` override and `ADMIN`/`SCM_ADMIN` permissions.

---

## 4. Verification Results

| Check | Result | Details |
|---|---|---|
| **ESLint (All 11 SCM Files)** | **PASS** | `0` errors, `0` warnings (down from `3` warnings in `MaterialReports.jsx`) |
| **SCM & Full Unit Test Suite (`tests/unit/**/*.test.js`)** | **PASS** | `241 / 241` passed across `84` suites (`0` failed, `0` skipped; `+3` new SCM regression tests) |
| **Production Build (`npm run build`)** | **PASS** | `vite build` succeeded in `12.25s` (`3080` modules transformed) |
| **Backend Modification Status** | **UNCHANGED** | **0** backend files modified |

---

## 5. Remaining Issues
- Live authenticated browser testing of `ADMIN` vs `SCM_ADMIN` dashboards in Chrome remains pending live credentials/browser automation.
