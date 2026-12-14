# FilterFunnel SaaS — End-to-End Lifetime Plan Buyer Journey Audit Report

**Date of Execution:** 2026-12-09  
**Environment:** Local Development (`http://localhost:5173/` Vite SPA + `http://localhost/qfunnel2/` PHP 8 / MariaDB `qfunnel2_db`)  
**Browser Engine:** Headless Google Chrome (`playwright-core`)  
**Test Persona:** New SaaS Buyer (`lifetime.buyer.1796840584472@example.com`, Workspace: `Rahul Growth 1796840584472`) + Super Admin (`superadmin@qfunnel.local`)  
**Overall Core Assignment Verdict:** **PASS (All 6 Post-Fix End-to-End Steps Passed — `0` Console Errors, `0` HTTP Errors)**  

> **Update:** All 4 recommended checkout UX & pricing display improvements from the initial audit have now been applied cleanly (preserving existing registration & trial logic) and **re-verified live** via `run_buyer_journey_v2.mjs` (**6/6 steps PASS**).

---

## 1. Executive Summary

We executed a full end-to-end client purchase journey starting as an anonymous visitor on the Homepage (`/#pricing`), continuing through Registration, Email OTP Verification, Billing Upgrade Selection, Manual QR Payment Submission, Super Admin Approval, and post-approval Workspace Plan & Quota verification.

### What Works Properly (Verified Live)
- **Homepage Lifetime Deal Discovery:** Glossy `Lifetime Deals` tab filters cleanly, centers the `Lifetime Pro Deal` card, displays `₹4,999`, live countdown timer (`1d : 23h : 44m : 59s`), and `"Special Offer Price"` callout with zero console or HTTP errors.
- **Account Registration & Email OTP Verification:** Buyer account creation, workspace provisioning, 6-digit OTP generation (`email_verifications`), and OTP verification completed cleanly.
- **Manual Payment Hold (No Auto-Upgrade Bypass):** Submitting payment confirmation (`UTR-LIFE-1796840584472`) created a `pending` row in `plan_upgrade_requests` (`amount = 4999.00`, `billing_interval = lifetime`) while keeping the buyer on their existing `starter` (`trial`) subscription until Super Admin confirmation.
- **Super Admin Approval & Plan Assignment:** Clicking **Approve & Upgrade** in `/admin/platform/customers` -> **Payment Approvals**:
  - Updated `plan_upgrade_requests.status` to `approved`.
  - Activated `tenant_subscriptions` on `lifetime-pro-deal` with `status = 'active'`, `provider = 'manual_custom'`, `ends_at = '2099-12-31 23:59:59'`.
  - Generated paid invoice `INV-2026-0019-3992` (`INR 4,999`, `paid`, `billing_interval = 'lifetime'`, `period_end = '2099-12-31'`).
- **Post-Approval Buyer Workspace:** Buyer's Billing page, Invoice list, Manual Payment Request history, and Sidebar immediately reflected **Lifetime Pro Deal (`Active` • `Lifetime Access • Never Expires`)**, unlocked **Unlimited Funnels (`0 / ∞`)**, **Unlimited Monthly Leads (`0 / ∞`)**, **Webhooks / White-Label / Formula Engine**, and locked lower-tier cards (`Free`, `Starter`, `Standard`, `Pro`) with **Downgrade Not Available**.

---

## 2. Step-by-Step Journey Matrix

| Step | Stage | Action & Observed Result | Status |
|:---:|---|---|---|
| 1 | **Homepage Pricing (`/#pricing`)** | Clicked glossy `Lifetime Deals` tab. Centered `Lifetime Pro Deal` card rendered `₹4,999` with active countdown timer (`1d : 23h : 44m : 59s`) and `Special Offer Price`. | **PASS** |
| 2 | **Homepage CTA (`Get Lifetime Access`)** | Clicked CTA button; routed to `/register` (`href="/register"`). *(See Gap #2: selected plan intent is not preserved in URL).* | **PASS (With UX Gap)** |
| 3 | **Workspace Registration (`/register`)** | Registered `Rahul Verma` / `Rahul Growth ...`; DB assigned initial `starter` 14-day `trial` subscription (`ends_at: +14 days`) and dispatched 6-digit OTP. | **PASS (With Policy Note)** |
| 4 | **Email OTP Verification (`/verify-email`)** | Entered 6-digit OTP (`298624`), verified email, and redirected to `/admin/dashboard`. | **PASS** |
| 5 | **Onboarding & Billing Checkout (`/admin/billing`)** | Dismissed auto-opened Onboarding Tour modal, switched to `Lifetime Deals` tab, clicked `Get Lifetime Access • ₹4,999`, inspected QR image + payable summary, submitted UTR `UTR-LIFE-1796840584472`. Card switched to `Pending Verification` and top banner appeared with `Cancel Request`. | **PASS (With UX Gap)** |
| 6 | **Super Admin Approval (`/admin/platform/customers`)** | Opened `Payment Approvals` tab, reviewed `Lifetime Pro Deal • INR 4,999 (lifetime)` + UTR, clicked `Approve & Upgrade` and confirmed SweetAlert modal. | **PASS** |
| 7 | **Buyer Plan & Quota Activation** | Reloaded buyer `/admin/billing`: `Lifetime Pro Deal` active (`Lifetime Access • Never Expires`), Funnels `0 / ∞`, Monthly Leads `0 / ∞`, Invoice `#INV-2026-0019-3992` (`PAID`), request marked `Approved`, and `/admin/funnels` `Create Funnel` enabled. | **PASS** |

**Runtime Errors Observed During Journey:**  
- **Console Errors:** `0` (excluding expected unauthenticated initial `401` on `/api/auth/me` before login)  
- **HTTP API `>= 400` Errors:** `0`  
- **Database Cleanup:** Synthetic test user, tenant, subscription, invoice, audit logs, and upgrade request deleted cleanly after verification.

---

## 3. SaaS Buyer Journey Improvements Applied & Verified

Following the initial audit, the identified SaaS checkout & UX gaps were resolved without modifying core registration/trial behavior (`AuthService::register()`):

1. **Checkout Modal Offer Price Sync (`FIXED & VERIFIED`):**
   - **File:** [BillingPage.tsx](file:///c:/xampp/htdocs/qfunnel2/frontend/src/modules/billing/BillingPage.tsx#L1206-L1257)
   - Updated the automated gateway button, UPI QR Step 1 label, and Bank Transfer Step 1 label to use `getEffectivePlanPriceClient(checkoutPlan)` so discounted offer prices match the header payable total and backend charge.
2. **Homepage CTA Plan Intent Preservation (`FIXED & VERIFIED`):**
   - **Files:** [HomePage.tsx](file:///c:/xampp/htdocs/qfunnel2/frontend/src/modules/home/HomePage.tsx), [RegisterPage.tsx](file:///c:/xampp/htdocs/qfunnel2/frontend/src/modules/auth/RegisterPage.tsx), [LoginPage.tsx](file:///c:/xampp/htdocs/qfunnel2/frontend/src/modules/auth/LoginPage.tsx), [EmailVerificationPage.tsx](file:///c:/xampp/htdocs/qfunnel2/frontend/src/modules/auth/EmailVerificationPage.tsx), [BillingPage.tsx](file:///c:/xampp/htdocs/qfunnel2/frontend/src/modules/billing/BillingPage.tsx)
   - Clicking **Get Lifetime Access** (or any paid plan CTA) on Homepage preserves `?plan=<slug>` across Sign Up / Sign In -> Email OTP verification -> automatically lands on `/admin/billing`, switches to the plan's billing tab, and auto-opens the Checkout Modal.
3. **Onboarding Tour Suppression on Billing Checkout (`FIXED & VERIFIED`):**
   - **File:** [AdminLayout.tsx](file:///c:/xampp/htdocs/qfunnel2/frontend/src/layouts/AdminLayout.tsx#L40-L45)
   - Suppressed auto-starting `OnboardingTourModal` while on `/admin/billing` so buyers can complete checkout unobstructed; verified the tour still triggers normally when navigating to `/admin/dashboard`.
4. **Centered Billing Plan Grid & Unclipped Sidebar Badge (`FIXED & VERIFIED`):**
   - **Files:** [BillingPage.tsx](file:///c:/xampp/htdocs/qfunnel2/frontend/src/modules/billing/BillingPage.tsx), [AdminLayout.tsx](file:///c:/xampp/htdocs/qfunnel2/frontend/src/layouts/AdminLayout.tsx)
   - Updated `/admin/billing` 5+ plan grid to use centered flex wrapping (row 2 `Lifetime Pro Deal` centered cleanly) and fixed sidebar widget wrapping so **`Lifetime Pro Deal`** displays in full without truncation.
   - *(Preserved intentionally)*: `AuthService::register()` continues assigning the existing 14-day `starter` trial (`₹749`) so existing trial & billing-cron flows remain untouched.

---

## 4. Database Verification Evidence (Captured During Test)

- **Registration (`AuthService::register`):**
  - `users`: Created user ID `330` (`email_verified_at: NULL` until OTP check)
  - `tenant_subscriptions`: Assigned `starter` (`trial`, `ends_at: +14 days`)
- **Manual Checkout Submission (`BillingPage` -> `submitManualUpgradeRequest`):**
  - `plan_upgrade_requests`: Created ID `6`, `plan_id = 11`, `billing_interval = 'lifetime'`, `amount = 4999.00`, `status = 'pending'`, `transaction_reference = 'UTR-LIFE-1796840584472'`
  - Active plan stayed `starter` (`trial`) — **strictly prevented premature auto-upgrade**.
- **Super Admin Approval (`approveManualUpgradeRequest`):**
  - `plan_upgrade_requests`: `status = 'approved'`
  - `tenant_subscriptions`: New active row for `tenant_id = 32`, `plan = lifetime-pro-deal`, `status = 'active'`, `provider = 'manual_custom'`, `ends_at = '2099-12-31 23:59:59'`
  - `tenant_invoices`: Created `#INV-2026-0019-3992` (`4999.00`, `paid`, `billing_interval = 'lifetime'`, `period_end = '2099-12-31'`)
