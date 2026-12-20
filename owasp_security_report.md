# FilterFunnel (QFunnel2) — OWASP Top 10 & End-to-End Flow Security Audit Report

- **Target Workspace:** `c:\xampp\htdocs\qfunnel2`
- **Assessment Date:** 2026-12-20
- **Methodology:** Non-destructive Static Code Audit + Dependency Audit (`npm audit`) + Read-Only HTTP Header/Access-Control Verification (Zero code changes, zero destructive payloads).
- **Overall Status:** Strong core foundations (PDO prepared statements with emulated prepares disabled, CSRF middleware on authenticated SPA mutations, bcrypt password hashing, SHA-256 session tokens, custom math parser without `eval()`, `.htaccess` directory blocking). However, **several Critical/High logic and security flaws** were identified that should be remediated before/during production hardening.

---

## Executive Summary of Key Findings

| ID | OWASP Category | Severity | Finding Title | Primary Location |
| :--- | :--- | :--- | :--- | :--- |
| **F-01** | A04 / A07 | **Critical** | **Shared `login_attempts` Table Causes Cross-IP Login Lockout DoS** | `app/Services/RateLimiterService.php`, `app/Services/AuthService.php` |
| **F-02** | A04 / A01 | **High** | **Missing Tenant / Plan Metadata Binding in Cashfree, Razorpay & PayPal Verification** | `CashfreeService.php`, `RazorpayService.php`, `PayPalService.php` |
| **F-03** | A01 | **High** | **Missing `realpath()` Traversal Guard in Static `uploads/` & `assets/` Dispatcher** | `public/index.php` (L146–L202) |
| **F-04** | A10 | **High** | **SSRF IPv6 / DNS-Rebinding TOCTOU & Conditional TLS Verification on Webhooks** | `app/Services/WebhookService.php` (L81–L84, L163–L179) |
| **F-05** | A03 | **High** | **Stored XSS Surface via Inline SVG Uploads + Unsanitized `dangerouslySetInnerHTML` & `href`** | `ApiSpaController.php`, `public/index.php`, `QuizRunnerPage.tsx`, `DynamicLegalPage.tsx` |
| **F-06** | A06 | **High** | **Known Vulnerabilities in `react-router` / `react-router-dom@6.28.0`** | `frontend/package.json` |
| **F-07** | A03 | **Medium** | **Missing CSV Formula Injection Sanitization in Analytics Summary Export** | `app/Services/AnalyticsService.php` (L1106–L1158) |
| **F-08** | A01 / A05 | **Medium** | **Hardcoded Fallback Cron Secrets in Public Cron Endpoint** | `app/Controllers/ApiSpaController.php` (L3117–L3130) |
| **F-09** | A01 | **Medium** | **Missing CSRF Protection on `/api/auth/logout` & `/api/auth/switch-workspace`** | `routes/web.php` (L27–L29) |
| **F-10** | A08 | **Medium** | **Optional Stripe Webhook Secret & Unchecked Cashfree Webhook Signature Header** | `StripeService.php` (L282–L285), `ApiSpaController.php` (L2157–L2180) |
| **F-11** | A05 | **Medium** | **Missing `Content-Security-Policy` (CSP), HSTS & Server Version Disclosure Headers** | `public/index.php`, Apache Response Headers |
| **F-12** | A02 | **Medium** | **API Key Accepted in URL Query String & Plaintext Storage in `tenants.api_key`** | `app/Controllers/ApiController.php` (L34–L36) |
| **F-13** | A01 (Flow Bug) | **Medium** | **Suspended Tenant Route Allowlist Uses `/admin/billing*` Instead of `/api/billing*`** | `app/Middleware/TenantMiddleware.php` (L65–L89) |
| **F-14** | A07 | **Low** | **Account Status / Portal Enumeration Order & No Cross-Session Invalidation on Password Reset** | `AuthService.php` (L47–L53), `AffiliateService.php` |
| **F-15** | A09 | **Low** | **Security Event Logging Gaps (CSRF/OTP Failures) & Plaintext Email PII in Logs** | `CsrfMiddleware.php`, `EmailVerificationService.php`, `AuthService.php` |

---

## Verified Security Probe Results (Read-Only Live Checks)

Checked against `http://127.0.0.1/qfunnel2` without modifying code:
- **Unauthenticated Protected APIs:** `/api/platform/dashboard`, `/api/platform/customers`, `/api/billing`, `/api/funnels`, `/api/analytics`, `/api/team`, `/api/webhooks`, `/api/submissions`, `/api/v1/submissions` all returned **HTTP `401`**; `/api/cron/billing` (without key) returned **HTTP `403`**.
- **Blocked Sensitive Paths:** `/.env`, `/.env.production`, `/qfunnel_cpanel_update.zip`, `/storage/logs/app.log`, `/app/Core/Database.php`, `/database/migrations/001_initial_schema.sql`, `/public/.htaccess` returned **HTTP `403`**.
- **Role & Tenant Isolation:** Authenticated non-admin tenant user (`tenant_id=55`) received:
  - `GET /api/platform/dashboard` → **HTTP `403`**
  - `GET /api/funnels/1` (cross-tenant funnel) → **HTTP `404`**
  - `GET /api/submissions/1` (cross-tenant submission) → **HTTP `404`**
  - `POST /api/funnels` without `X-CSRF-TOKEN` → **HTTP `403`**
- **Live Verification of Finding F-01:** Running 5+ public `quiz_init` / `/api/v1/` probes from `127.0.0.1` populated `login_attempts` with `email = 'rl:...'` rows, immediately causing valid logins on `POST /api/auth/login` from `127.0.0.1` to fail with `401 Too many failed login attempts`.

---

## Detailed Findings by OWASP Top 10 (2021)

### A01:2021 — Broken Access Control
1. **[F-03 | High] Uncanonicalized Path Resolution in `public/index.php` (Lines 146–202)**
   - **Details:** `public/index.php` resolves requests matching `assets/.+` and `uploads/.+` by directly concatenating `$relativePath` onto `__DIR__ . '/'` and `__DIR__ . '/../'` before calling `readfile($targetFile)` without `realpath()` canonicalization or base-directory prefix verification.
   - **Risk:** If deployed behind a reverse proxy or server config that forwards unnormalized path segments, arbitrary readable server files could be disclosed.
   - **Remediation:** Resolve both base directories and `$targetFile` via `realpath()`, and assert `str_starts_with($realTarget, $realAllowedDir . DIRECTORY_SEPARATOR)`.

2. **[F-09 | Medium] Missing CSRF Middleware on Session-Mutating Auth Routes (`routes/web.php` Lines 27–29)**
   - **Details:** `/api/auth/logout` and `/api/auth/switch-workspace` sit outside the `[AuthMiddleware::class, CsrfMiddleware::class]` group.
   - **Risk:** External origins could trigger Logout CSRF or silent Workspace-Switch CSRF for logged-in multi-workspace users (mitigated partially by `SameSite=Lax` cookies on top-level GETs, but unsafe for POST forms).
   - **Remediation:** Move `/api/auth/switch-workspace` and `/api/auth/logout` into `[AuthMiddleware::class, CsrfMiddleware::class]`.

3. **[F-13 | Medium — Functional Flow Bug] Suspended Workspace Allowlist Mismatch (`app/Middleware/TenantMiddleware.php` Lines 65–89)**
   - **Details:** `$allowedSuspendedPaths` checks legacy page paths (`/admin/billing`, `/admin/billing/upgrade`, `/admin/switch-workspace`) instead of the SPA API endpoints (`/api/billing`, `/api/billing/manual-request`, `/api/billing/stripe/...`, `/api/auth/switch-workspace`).
   - **Risk:** A suspended tenant trying to view invoices or submit an upgrade/renewal payment via the React SPA gets blocked with `423 WORKSPACE_SUSPENDED` on API calls.
   - **Remediation:** Update `$allowedSuspendedPaths` to include `/api/billing` and its payment verification sub-routes, plus `/api/auth/me` and `/api/auth/switch-workspace`.

4. **[Positive Controls Verified]**
   - `FunnelService::getFunnel()`, `SubmissionService`, `AnalyticsService`, and `TenantContextService` enforce `tenant_id` scoping on tenant queries; `AuthorizationService` strictly separates `owner`, `admin`, `editor`, `analyst`, `telecaller`, and `is_affiliate`.

---

### A02:2021 — Cryptographic Failures
1. **[F-12 | Medium] API Key Accepted via URL Query String & Plaintext Storage (`app/Controllers/ApiController.php` Lines 34–46)**
   - **Details:** `ApiController::authenticate()` accepts `?api_key=...` in URL query parameters (`$request->query('api_key')`) and compares against plaintext `tenants.api_key`.
   - **Risk:** Credentials passed in URLs leak into Apache/Nginx access logs, proxy logs, analytics tools, and browser history. Plaintext DB storage exposes live keys on DB dump leaks.
   - **Remediation:** Restrict API keys strictly to `Authorization: Bearer` or `X-API-Key` headers, hash stored API keys with SHA-256 + prefix lookup, and confirm `SESSION_SECURE=true` in production `.env`.

2. **[Low] `qfunnel_ref_code` Cookie Lacks `secure` Flag (`ApiSpaController.php` Lines 4646–4676)**
   - **Details:** The affiliate tracking cookie sets `httponly => false` and `samesite => 'Lax'` without `'secure' => Session::isSecure()`.

3. **[Positive Controls Verified]**
   - `AuthService` uses `password_hash(..., PASSWORD_DEFAULT)` and `password_verify()`. `Session::validateCsrfToken()`, `EmailVerificationService::verifyOtp()`, and webhook HMAC checks use `hash_equals()`.

---

### A03:2021 — Injection
1. **[F-07 | Medium] Missing CSV Formula Injection Sanitization in Analytics Export (`app/Services/AnalyticsService.php` Lines 1106–1158)**
   - **Details:** `SubmissionService::exportSubmissions()` safely sanitizes leading `=`, `+`, `-`, `@`, `\t`, `\r` characters (`CWE-1236`), whereas the new `AnalyticsService::exportFunnelInsightsCsv()` outputs funnel names, question titles, option labels, and destination names raw via `fputcsv()`.
   - **Risk:** A workspace member creating a malicious option/funnel title could trigger spreadsheet formula execution when an owner/admin opens the exported analytics CSV in Excel.
   - **Remediation:** Apply the same `$sanitizeCsv` prefix escaping inside `exportFunnelInsightsCsv()`.

2. **[F-05 | High] Stored XSS Surfaces (SVG Uploads, `dangerouslySetInnerHTML`, Unsanitized `<a href>`)**
   - **SVG Uploads:** `ApiSpaController::uploadFunnelLogo()`, `uploadFunnelMedia()`, and `uploadGeneralMedia()` allow `image/svg+xml` validated only via regex denylist `isSvgSafe()` (`L562–L589`) and served inline (`Content-Type: image/svg+xml` in `public/index.php` L192) on the primary domain. Regex SVG denylists can miss obfuscated/namespaced event handlers or CSS/SMIL vectors.
   - **`dangerouslySetInnerHTML`:** Used in `DynamicLegalPage.tsx` (`L265`), `AboutPage.tsx` (`L108`), and `SuperadminEmailSettings.tsx` (`L781`) without DOMPurify sanitization.
   - **Unsafe URL Schemes in `<a href>`:** `QuizRunnerPage.tsx` (`L1124, L1241, L1255, L1273, L1302, L1315`) and `LeadDetailPage.tsx` (`L248, L361, L380`) bind URLs (`destination_url`, `booking_url`, `privacy_url`, `terms_url`, `quick_connect`) directly without validating that schemes are strictly `http:`, `https:`, `tel:`, or `/` (allowing `javascript:` links if saved by an editor).
   - **Remediation:** Remove `image/svg+xml` from uploads (or serve SVGs from a sandboxed origin / force `Content-Security-Policy: sandbox` + `Content-Disposition: attachment`), sanitize HTML with DOMPurify, and enforce `https?://` / `tel:` URL scheme validation on both backend save and React render.

3. **[Low] Direct Integer Interpolation in SQL `LIMIT` / `OFFSET`**
   - `ApiController::submissions()` (`L139`) and `SubmissionService::listSubmissions()` (`L111`) interpolate `(int)`-cast `$limit`, `$perPage`, `$offset`. Although currently safe because of integer casting, binding via PDO parameters or clamping explicitly is preferred.

4. **[Positive Controls Verified]**
   - `Database.php` sets `PDO::ATTR_EMULATE_PREPARES => false` with prepared statements across services.
   - `QuizEngineService::evaluateFormula()` (`L1699–L1760`) uses a strict character allowlist and custom tokenizer — **zero `eval()` usage**.

---

### A04:2021 — Insecure Design
1. **[F-01 | Critical] `RateLimiterService` & `AuthService` Share `login_attempts` Table Causing Cross-IP Login Lockout DoS**
   - **Details:** `RateLimiterService::check()` (`app/Services/RateLimiterService.php` L40) writes rate-limit bucket hits (`email = 'rl:<sha256>'`) into `login_attempts` alongside the caller's `ip_address`. However, `AuthService::attempt()` (`app/Services/AuthService.php` L25) queries:
     `SELECT COUNT(*) FROM login_attempts WHERE (ip_address = ? OR email = ?) AND attempted_at >= ...`
     without excluding `rl:%` rows.
   - **Impact (Verified Live):** Any 5 public quiz starts (`POST /api/quiz/{slug}/init`), affiliate link clicks (`aff_click`), or REST API calls (`api_auth_probe`) from an IP (such as a shared office NAT IP or `127.0.0.1`) silently lock out **all valid user and admin logins** from that IP for 15 minutes (`"Too many failed login attempts"`).
   - **Remediation:** Isolate general rate limiting into a dedicated `rate_limits` table (or add `AND email NOT LIKE 'rl:%'` in `AuthService::attempt()`), and ensure `RateLimiterService` does not fail-open on critical auth endpoints.

2. **[F-02 | High] Incomplete Tenant & Plan Binding in Cashfree, Razorpay & PayPal Payment Verification**
   - **Details:** `StripeService::verifyAndActivate()` (`L152–L156`) properly checks `$metaTenant === $tenantId && $metaPlan === $planId`. By contrast:
     - `CashfreeService::verifyAndActivate()` (`L198–L244`) checks `$order['order_status'] === 'PAID'` and `!$existingInvoice`, **without verifying `order_tags.tenant_id`, `order_tags.plan_id`, or expected amount** before assigning `$planId` to `$tenantId`.
     - `RazorpayService::verifyAndActivate()` (`L104–L165`) checks HMAC signature + `status === 'paid'`, without asserting `notes.tenant_id === $tenantId` or `notes.plan_id === $planId`.
     - `PayPalService::captureAndActivate()` (`L151–L205`) captures `$orderId` without asserting `custom_id` matches `$tenantId:$planId`.
   - **Risk:** If an order ID belonging to a lower-priced plan or another unactivated checkout were passed to `/verify` with a higher `$planId` before webhook activation, plan/amount mismatch could occur.
   - **Remediation:** Enforce strict `$tenantId`, `$planId`, and expected minimum paid `amount` equality checks inside `CashfreeService`, `RazorpayService`, and `PayPalService` verification routines (matching `StripeService`).

3. **[Low] IP Spoofing / Proxy Handling & Missing IP Throttle on `/api/auth/verify-otp`**
   - `AuthService` and controllers read `$_SERVER['REMOTE_ADDR']` consistently (resistant to forged `X-Forwarded-For`), which is good, though behind a load balancer all users would share the proxy IP unless trusted proxy configuration is added. Also add per-IP throttling via `RateLimiterService` on `/api/auth/verify-otp` and `/api/auth/resend-otp`.

---

### A05:2021 — Security Misconfiguration
1. **[F-08 | Medium] Hardcoded Fallback Secrets on Public Cron Route (`ApiSpaController.php` L3117–L3130)**
   - **Details:** `GET /api/cron/billing` falls back to hardcoded defaults (`'filterfunnel_cron_secret'`, `'leadcollector_cron_secret'`) when `CRON_SECRET` / `cron_secret_key` is empty.
   - **Remediation:** Fail closed (`503` or `403`) whenever `CRON_SECRET` is not explicitly configured in `.env` or DB settings, and remove default hardcoded secrets.

2. **[F-11 | Medium] Missing CSP, HSTS & Version Header Stripping (`public/index.php`)**
   - **Details:** Live responses include `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, but **lack `Content-Security-Policy` and `Strict-Transport-Security`** (on HTTPS), and disclose exact versions via `Server: Apache/2.4.65 ... PHP/8.5.12` and `X-Powered-By: PHP/8.5.12`. Note also `X-Frame-Options: SAMEORIGIN` blocks external-domain quiz `<iframe>` embeds if an embed route serves `public/index.php` SPA shell; embed routes should use CSP `frame-ancestors *` selectively while keeping admin routes `frame-ancestors 'self'`.
   - **Remediation:** Set `expose_php = Off` in `php.ini` / `Header unset X-Powered-By`, add a strict CSP, and enable HSTS on HTTPS production vhosts.

3. **[Config Notice] `APP_DEBUG` & Root Files**
   - Confirm production `.env` uses `APP_DEBUG=false`, `APP_ENV=production`, `SESSION_SECURE=true`, and point web server `DocumentRoot` strictly to `public/` (especially on Nginx where `.htaccess` does not apply).

---

### A06:2021 — Vulnerable and Outdated Components
1. **[F-06 | High] Frontend Dependency Vulnerabilities (`npm audit --omit=dev`)**
   - **`react-router` / `react-router-dom@6.28.0`:** Reported **2 vulnerabilities (1 High, 1 Moderate)**:
     - Open redirect via backslash/tab normalization bypass (`GHSA-wrjc-x8rr-h8h6`, `GHSA-7m2v-44vx-v55w`)
     - Arbitrary Constructor Injection via `deserializeErrors()` in SSR hydration (`GHSA-337j-9hxr-rhxg`)
     - Polynomial-time ReDoS in `matchPath` / `matchRoutes` (`GHSA-x8j4-g9rr-8j87`)
   - **Remediation:** Upgrade `react-router-dom` to a patched release (e.g., `v7.18.8+` or patched `v6` line after regression testing routes).
   - **Backend (`composer.json`):** Requires `php >= 8.2.0` with zero external Composer dependencies.

---

### A07:2021 — Identification and Authentication Failures
1. **[F-14 | Low] Minor Account Status / Portal Enumeration (`AuthService.php` Lines 47–74)**
   - **Details:** `AuthService::attempt()` checks `$user['status'] !== 'active'` and `$isAffiliate` portal mismatch *before* verifying the password, returning distinct messages regardless of password correctness.
   - **Remediation:** Always run `password_verify()` before returning status or portal-isolation errors, and log account status checks securely.
2. **[Low] Weak Password Policy & Existing Session Persistence**
   - Registration and resets require only `strlen($password) >= 8`. Consider adding breached-password/complexity guidance and invalidating prior active sessions when a user resets or changes their password.

---

### A08:2021 — Software and Data Integrity Failures
1. **[F-10 | Medium] Unauthenticated Webhook Bypass When Secret Empty (`StripeService.php` L282–L285 & `ApiSpaController::cashfreeWebhook` L2157–L2180)**
   - **Details:** `StripeService::verifyWebhookSignature()` returns `true` if `webhook_secret` is empty, and `cashfreeWebhook()` does not check Cashfree webhook HMAC headers at all (both mitigate fake activation by querying the gateway API server-side afterwards, which prevents free upgrades, **but** allows unauthenticated attackers to trigger arbitrary outbound gateway API requests/log pollution).
   - **Remediation:** Require configured webhook secrets in production and verify `x-webhook-signature` + `x-webhook-timestamp` on Cashfree webhooks before processing.

---

### A09:2021 — Security Logging and Monitoring Failures
1. **[F-15 | Low] Incomplete Security Audit Coverage & PII in Application Logs**
   - **Details:** Failed OTP validations (`EmailVerificationService::verifyOtp`), failed CSRF validations (`CsrfMiddleware`), and failed permission checks (`403`) do not emit structured security events to `AuditLogService` / `Logger::warning` with source IP & endpoint. Conversely, `AuthService.php` logs plaintext emails in `storage/logs/app.log` without log rotation.
   - **Remediation:** Log CSRF rejections and repeated OTP failures, mask/redact email PII in general logs, and configure `app.log` size/date rotation.

---

### A10:2021 — Server-Side Request Forgery (SSRF)
1. **[F-04 | High] SSRF Bypass Vectors & Disabled TLS Verification in Non-Production (`app/Services/WebhookService.php` Lines 81–84, 163–179)**
   - **Details:**
     1. **IPv6 & Non-Standard IP Bypass:** `isSafeUrl()` uses `gethostbyname($host)`, which only resolves IPv4 `A` records; it does not resolve or block IPv6 loopback/link-local/ULA (`::1`, `fe80::/10`, `fc00::/7`) or IPv4-mapped IPv6 (`::ffff:127.0.0.1`).
     2. **DNS Rebinding (TOCTOU):** `isSafeUrl()` resolves DNS separately from `curl_exec()`, without pinning the verified IP via `CURLOPT_RESOLVE`.
     3. **Missing cURL Protocol/Redirect Constraints:** `deliverPayload()` does not explicitly set `CURLOPT_FOLLOWLOCATION => false` and `CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS`.
     4. **Conditional TLS Verification:** `CURLOPT_SSL_VERIFYPEER` is `false` whenever `APP_ENV !== 'production'`, exposing staging/misconfigured environments to MITM on webhook deliveries.
   - **Remediation:** Resolve both `DNS_A` and `DNS_AAAA` records via `dns_get_record()`, validate every returned IP against private/reserved IPv4+IPv6 ranges, pin the validated IP via `CURLOPT_RESOLVE`, set `CURLOPT_FOLLOWLOCATION => false` and `CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS`, and keep `CURLOPT_SSL_VERIFYPEER => true` by default.

---

## Prioritized Fix Roadmap (Recommended Next Steps)

1. **Immediate (Before Live Traffic / Next Release):**
   - Separate `RateLimiterService` into its own table or exclude `email LIKE 'rl:%'` in `AuthService::attempt()` (**F-01**).
   - Enforce `tenant_id`, `plan_id`, and `amount` matching in `CashfreeService`, `RazorpayService`, and `PayPalService` (**F-02**).
   - Add `realpath()` base-directory containment checks to `public/index.php` static file serving (**F-03**).
   - Remove hardcoded cron fallback secrets and fail closed when `CRON_SECRET` is unset (**F-08**).
2. **Short-Term Hardening:**
   - Harden `WebhookService` against IPv6/DNS-rebinding SSRF + always verify TLS (**F-04**).
   - Add `$sanitizeCsv` to `AnalyticsService::exportFunnelInsightsCsv()` (**F-07**), block `javascript:` URLs in quiz/lead links, and restrict inline SVG serving (**F-05**).
   - Add `/api/auth/logout` and `/api/auth/switch-workspace` to `CsrfMiddleware` (**F-09**), and fix `TenantMiddleware` suspended allowlist for `/api/billing*` (**F-13**).
   - Reject `?api_key=` query parameters on `/api/v1/*` (**F-12**) and require Cashfree/Stripe webhook signatures (**F-10**).
3. **Maintenance & Upgrades:**
   - Upgrade `react-router-dom` (`npm audit`) (**F-06**) and configure CSP, HSTS, and `expose_php=Off` (**F-11**).
