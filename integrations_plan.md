# Integrations Hub & Popular Apps Integration Plan (Pabbly Connect, Zapier, Make, n8n, Google Sheets, Slack & REST API)

> **উদ্দেশ্য:** বর্তমান **Webhooks** সেকশনটিকে আরও শক্তিশালী করে একটি আধুনিক **Integrations Hub**-এ রূপান্তর করা—যাতে ইউজাররা **Pabbly Connect**, **Zapier**, **Make.com**, **n8n**, **Google Sheets**, **HubSpot / GoHighLevel**, **Slack**, এবং **WhatsApp CRM** সরাসরি ১-ক্লিকে ও গাইডেড সেটআপের মাধ্যমে যুক্ত করতে পারে।

---

## ১. বর্তমান সিস্টেমের বিশ্লেষণ (যা ইতোমধ্যেই কোডে আছে)

এই সফটওয়্যারটির কোডবেস পরীক্ষা করে দেখা গেছে যে ব্যাকএন্ডের মূল ভিত্তি ইতোমধ্যেই তৈরি আছে, তবে ফ্রন্টএন্ড ও রাউটিংয়ে কিছু গুরুত্বপূর্ণ অসম্পূর্ণতা ও গ্যাপ রয়েছে:

1. **ডাটাবেস টেবিল ([003_webhooks_system.sql](file:///c:/xampp/htdocs/qfunnel2/database/migrations/003_webhooks_system.sql)):**
   - `webhook_endpoints` টেবিলে `tenant_id`, `funnel_id` (নির্দিষ্ট ফানেল বা সব ফানেলের জন্য NULL), `name`, `target_url`, `secret`, `event_type`, `is_active` কলাম রয়েছে।
   - `webhook_deliveries` টেবিলে প্রতিটি কল-এর `payload_json`, `response_code`, `response_body`, `status`, `duration_ms` লগ থাকে।
2. **Webhook ডেলিভারি ইঞ্জিন ([WebhookService.php](file:///c:/xampp/htdocs/qfunnel2/app/Services/WebhookService.php)):**
   - HMAC SHA-256 সিগনেচার (`X-FilterFunnel-Signature`) এবং SSRF সিকিউরিটি প্রোটেকশন (`isSafeUrl`) ইতোমধ্যেই কার্যকর।
   - **`WebhookService::testPing()` মেথডটি কোডে আগে থেকেই লেখা আছে**, কিন্তু এর জন্য কোনো API রুট বা UI বাটন নেই!
3. **ট্রিগার ইভেন্টের অমিল (গুরুত্বপূর্ণ বাগ):**
   - [QuizEngineService.php](file:///c:/xampp/htdocs/qfunnel2/app/Services/QuizEngineService.php) বাস্তবে যে ইভেন্টগুলো ফায়ার করে সেগুলো হলো **`lead.captured`** (ফর্ম সাবমিট হলে) এবং **`quiz.completed`** (পুরো কুইজ ও ক্যালকুলেশন শেষ হলে)।
   - কিন্তু বর্তমান [WebhooksPage.tsx](file:///c:/xampp/htdocs/qfunnel2/frontend/src/modules/webhooks/WebhooksPage.tsx)-এর ড্রপডাউনে ভুল ইভেন্ট নাম (`lead.created`, `session.started`, `session.completed`) দেখায়, এবং `funnel_id` সিলেক্ট করার অপশনই নেই।
4. **External REST API ([ApiController.php](file:///c:/xampp/htdocs/qfunnel2/app/Controllers/ApiController.php)):**
   - `/api/v1/me`, `/api/v1/funnels`, `/api/v1/submissions` ইতোমধ্যেই আছে (`tenants.api_key` দিয়ে Bearer / `X-API-Key` অথেনটিকেশন), কিন্তু ইউজারের ড্যাশবোর্ডে নিজের API Key দেখা বা Regenerate করার কোনো UI নেই।

---

## ২. প্রস্তাবিত সমাধান: "Integrations & Webhooks Hub"

বর্তমান `Webhooks` মেনু/পেজটিকে আপগ্রেড করে **৪টি সেকশনের একটি সম্পূর্ণ Integrations Hub** তৈরি করা হবে (পুরোনো কোনো ওয়েবহুক না ভেঙে):

### ক) Popular Apps Direct Directory (১-ক্লিক কানেক্ট কার্ড)
পেজের একদম উপরে জনপ্রিয় অ্যাপগুলোর লোগো ও কার্ড থাকবে, যেমন:
1. **Pabbly Connect** *(সবচেয়ে জনপ্রিয় ও সাশ্রয়ী অটোমেশন টুল — সরাসরি Webhook Catch URL পেস্ট + 1-Click Test Lead)*
2. **Zapier** *(Catch Hook URL + Instant Test Capture)*
3. **Make.com (Integromat)** *(Custom Webhook URL + Flat/Standard Payload)*
4. **n8n** *(Self-hosted / Cloud Webhook Node কানেক্টর)*
5. **Google Sheets (ডিরেক্ট — কোনো পেইড টুল ছাড়াই)** *(বিল্ট-ইন Google Apps Script কোড জেনারেটর—কপি করে Sheet-এ পেস্ট করলেই ফ্রি-তে সরাসরি লিড Sheet-এ ঢুকবে!)*
6. **Slack / Discord** *(ইনস্ট্যান্ট লিড অ্যালার্ট — নাম, ইমেইল, ফোন, কোট ও লিড লিংকসহ সুন্দর Formatted মেসেজ)*
7. **WhatsApp CRM (Wati / Interakt / AiSensy) & GoHighLevel / HubSpot** *(প্রি-কনফিগার্ড Webhook প্রিসেট)*
8. **Custom Webhook & Developer REST API** *(যেকোনো কাস্টম সার্ভার বা অ্যাপের জন্য)*

### খ) Guided Integration Drawer / Modal (কীভাবে ইউজার কানেক্ট করবে)
যখন ইউজার যেকোনো অ্যাপের (যেমন **Pabbly Connect**) **"Connect"** বাটনে ক্লিক করবে, তখন একটি সহজ গাইডেড পপ-আপ খুলবে:
- **Step 1 (অ্যাপের নির্দেশনা):** Pabbly Connect-এ নতুন Workflow বানিয়ে `Webhook` ট্রিগার সিলেক্ট করতে এবং প্রদত্ত Webhook URL-টি কপি করতে বলবে।
- **Step 2 (কনফিগারেশন):**
  - **Connection Name:** যেমন `Pabbly - Real Estate Leads` (সহজে চেনার জন্য)।
  - **Webhook URL:** Pabbly/Zapier/Make থেকে পাওয়া URL।
  - **Scope (কোন ফানেল থেকে যাবে):** `All Workspace Funnels` অথবা নির্দিষ্ট একটি Funnel সিলেক্ট করার ড্রপডাউন।
  - **Trigger Event (সঠিক ইভেন্ট লিস্ট):**
    - `All Events` (সব ইভেন্ট)
    - `lead.captured` (লিড ফর্ম পূরণ করার সাথে সাথে — ফোন/ইমেইল সহ)
    - `quiz.completed` (সব প্রশ্ন + ক্যালকুলেশন রেজাল্ট + উত্তর সহ পুরো কুইজ শেষে)
    - `lead.stage_updated` *(নতুন)* (টেলিকলার বা এডিটর CRM-এ লিডের স্টেজ বদলালে)
  - **Payload Format (Pabbly / Sheets Friendly Mode):**
    - `Standard JSON` (নেস্টেড অবজেক্ট — ডেভেলপারদের জন্য)
    - `Flat JSON (Recommended for Pabbly, Zapier & Sheets)` — এতে `lead_name`, `lead_email`, `lead_phone`, `funnel_name`, `quote_formatted`, `answer_q1`, `answer_q2`, `answers_summary` সরাসরি এক লেভেলে থাকে, ফলে Pabbly Connect-এ ফিল্ড ম্যাপ করা অনেক সহজ হয়!
- **Step 3 (Live Verification — "Send Test Data"):**
  - Pabbly Connect-এ **"Capture Webhook Response"** চালু থাকা অবস্থায় ইউজার এখান থেকে **"Send Test Payload"** বাটনে ক্লিক করবে।
  - সাথে সাথে স্যাম্পল লিড ডেটা Pabbly-তে চলে যাবে এবং UI-তে দেখাবে: `200 OK — Connected (142ms)`!

### গ) Active Connections, Live Toggle, Retry ও Logs
- **Active Integrations List:** প্রতিটি কানেকশনে অ্যাপের ব্যাজ (`Pabbly Connect`, `Zapier`, `Slack` ইত্যাদি), কোন ফানেলের সাথে যুক্ত, Enable/Disable **Toggle Switch** (ডিলিট না করেই সাময়িক পজ করার জন্য), **Test Ping** বাটন, **Edit** এবং **Delete** বাটন থাকবে।
- **Recent Delivery Logs + Inspect + 1-Click Retry:** ডেলিভারি লগে প্রতিটি অনুরোধের `Response Code`, `Duration (ms)`, আসল পাঠানো পেলোড (`View Payload`) এবং কোনো কল ফেইল হলে **Retry** বাটন থাকবে।

### ঘ) Developer REST API Key ম্যানেজার (অপশনাল ট্যাব)
- পেজের দ্বিতীয় একটি ট্যাবে (`API & Developer Keys`) ইউজার তার ওয়ার্কস্পেসের **`api_key`** দেখতে, কপি করতে এবং প্রয়োজনে **Regenerate API Key** করতে পারবে (যা সরাসরি বর্তমান `/api/v1/funnels` ও `/api/v1/submissions`-এ কাজ করবে—Pabbly বা কাস্টম সফটওয়্যারে পোলিংয়ের জন্য)।

---

## ৩. টেকনিক্যাল ইমপ্লিমেন্টেশন প্ল্যান (কোডে কী কী পরিবর্তন প্রয়োজন হবে)

### ৩.১ ডাটাবেস পরিবর্তন (নন-ব্রেকিং মাইগ্রেশন `024_integrations_hub.sql`)
বর্তমান `webhook_endpoints` ও `webhook_deliveries` টেবিলের সব পুরোনো ডেটা সম্পূর্ণ অক্ষুণ্ণ রেখে শুধুমাত্র নতুন অপশনাল কলাম যোগ করা হবে:
- `webhook_endpoints` টেবিলে যোগ হবে:
  - `provider VARCHAR(50) NOT NULL DEFAULT 'custom'` (`pabbly`, `zapier`, `make`, `n8n`, `slack`, `google_sheets`, `crm`, `custom`)
  - `payload_format ENUM('standard', 'flat') NOT NULL DEFAULT 'standard'`
  - `custom_headers_json TEXT NULL` (অপশনাল — যেমন HubSpot বা কাস্টম CRM-এ Bearer token হেডার পাঠানোর জন্য)
  - `last_status VARCHAR(20) NULL`, `last_triggered_at DATETIME NULL`
- `tenants` টেবিলে `api_key` না থাকলে বা Regenerate করতে চাইলে নিরাপদ ইউনিক `qf_live_...` টোকেন সাপোর্ট।

### ৩.২ ব্যাকএন্ড (`app/`)
1. **[WebhookService.php](file:///c:/xampp/htdocs/qfunnel2/app/Services/WebhookService.php):**
   - **Flat Payload Formatter:** `payload_format === 'flat'` হলে `lead_name`, `lead_email`, `lead_phone`, `funnel_name`, `calculated_value`, `formatted_quote`, `destination_name`, `answers_text`, এবং প্রতিটি প্রশ্নের উত্তর ফ্ল্যাট কি-ভ্যালু আকারে সাজিয়ে পাঠানো।
   - **Slack Block Formatter:** `provider === 'slack'` হলে Slack Incoming Webhook-এর জন্য সুন্দর `text` + `blocks` ফরম্যাটে পেলোড ফরম্যাট করা।
   - **`retryDelivery(int $tenantId, int $deliveryId)`:** `webhook_deliveries` থেকে পুরোনো পেলোড নিয়ে পুনরায় পাঠানো।
   - **`testPing()` আপডেট:** বাস্তব ফানেল অনুযায়ী ফ্ল্যাট ও স্ট্যান্ডার্ড—উভয় ফরম্যাটে স্যাম্পল ডেটা পাঠানো।
2. **[QuizEngineService.php](file:///c:/xampp/htdocs/qfunnel2/app/Services/QuizEngineService.php) & [SubmissionService.php](file:///c:/xampp/htdocs/qfunnel2/app/Services/SubmissionService.php):**
   - `lead.captured` ও `quiz.completed` পেলোডে যেন স্ট্যান্ডার্ডভাবে `lead_name`, `lead_email`, `lead_phone` টপ-লেভেলেও থাকে, আর লিডের স্টেজ বদলালে অপশনাল `lead.stage_updated` ইভেন্ট ট্রিগার হয়।
   - নোট: বর্তমানে কার্ল (`curl_exec`) ৬ সেকেন্ড টাইমআউটে সিঙ্ক্রোনাসলি চলে; সেটিকে `CURLOPT_TIMEOUT = 5` ও `CURLOPT_CONNECTTIMEOUT = 2` করে কুইক রেসপন্স নিশ্চিত করা (যাতে ভিজিটরের কুইজ লোডিং ধীর না হয়)।
3. **[ApiSpaController.php](file:///c:/xampp/htdocs/qfunnel2/app/Controllers/ApiSpaController.php) ও [routes/web.php](file:///c:/xampp/htdocs/qfunnel2/routes/web.php):**
   - `GET /api/webhooks`: `endpoints` (`provider`, `name`, `payload_format` সহ), `recent_deliveries`, `funnels`, ও `api_key_preview` রিটার্ন করবে।
   - `POST /api/webhooks`: `name`, `provider`, `target_url`, `event_type`, `funnel_id`, `payload_format`, `secret`, `custom_headers` সেভ করবে।
   - `POST /api/webhooks/{id}/update`: এডিট ও `is_active` টগল করার জন্য।
   - `POST /api/webhooks/{id}/test`: `WebhookService::testPing()` কল করে লাইভ HTTP status + response time রিটার্ন করবে।
   - `POST /api/webhooks/deliveries/{deliveryId}/retry`: ফেইল হওয়া ডেলিভারি পুনরায় পাঠাতে।
   - `POST /api/webhooks/api-key/regenerate`: ওয়ার্কস্পেসের Developer API Key জেনারেট/রিজেনারেট করতে (শুধু `Owner` / `Admin` — `AuthorizationService::canManageWorkspace()`)।

### ৩.৩ ফ্রন্টএন্ড (`frontend/src/modules/webhooks/`)
- **[WebhooksPage.tsx](file:///c:/xampp/htdocs/qfunnel2/frontend/src/modules/webhooks/WebhooksPage.tsx)** ও নতুন মডুলার কম্পোনেন্ট (`IntegrationConnectModal.tsx`, `IntegrationCatalog.ts`, `DeliveryInspectorModal.tsx`):
  - **Catalog Grid:** Pabbly Connect, Zapier, Make, n8n, Google Sheets, Slack, WhatsApp/CRM, Custom Webhook কার্ড।
  - **Connect Modal:** ধাপে ধাপে নির্দেশনা, Funnel ড্রপডাউন, সঠিক Event ড্রপডাউন (`lead.captured`, `quiz.completed`, `lead.stage_updated`, `all`), `Flat vs Standard` পেলোড অপশন, এবং **Test Connection** বাটন।
  - **Google Sheets Direct Helper:** রেডিমেড Google Apps Script কোড + কপি বাটন (কোনো এক্সটার্নাল অ্যাকাউন্ট ছাড়াই ফ্রি Google Sheet সিঙ্ক)।
  - **Pro Feature Gating & RBAC:** আগের মতোই `features.webhooks` (`Pro/Enterprise/Lifetime`) এবং রোল পারমিশন (`Owner` এবং `Admin` অ্যাক্সেস পাবে; `Editor`, `Analyst`, `Telecaller` ব্লক থাকবে)।

---

## ৪. ধাপে ধাপে কাজের রোডম্যাপ (কীভাবে ইমপ্লিমেন্ট হবে)

1. **ফেজ ১ (ডাটাবেস ও ব্যাকএন্ড API):**
   - মাইগ্রেশন `024_integrations_hub.sql` তৈরি ও লোকাল + প্রোডাকশন SQL (`filterfunnel_main_update.sql`) আপডেট।
   - `WebhookService.php`-এ Flat Payload, Slack Formatter, ও `retryDelivery` যুক্ত করা।
   - `ApiSpaController.php` ও `routes/web.php`-এ Test Ping, Update/Toggle, Retry, এবং API Key রুট যোগ করা।
2. **ফেজ ২ (Integrations Hub UI):**
   - অ্যাপ ক্যাটালগ কার্ড (`Pabbly Connect`, `Zapier`, `Make`, `n8n`, `Google Sheets`, `Slack`, `Custom`), গাইডেড সেটআপ মোডাল, এবং Google Apps Script জেনারেটর তৈরি।
   - Active Connections তালিকা (Toggle, Test, Edit, Delete) এবং Delivery Log Inspector + Retry যুক্ত করা।
3. **ফেজ ৩ (ভেরিফিকেশন ও প্রোডাকশন বিল্ড):**
   - E2E টেস্ট (ক্রিয়েট, টেস্ট পিং, ফ্ল্যাট পেলোড যাচাই, লিড ক্যাপচার ট্রিগার, রোল ও প্ল্যান চেক) করে দেখা যে existing কোনো ফিচার ভেঙেছে কি না।
   - `build:cpanel` ও আপডেট জিপ প্যাক করা।

---

## ৫. ইউজারের দৃষ্টিকোণ থেকে এটি কীভাবে কাজ করবে (উদাহরণ: Pabbly Connect)

1. ইউজার ড্যাশবোর্ডের বাম মেনু থেকে **Webhooks / Integrations**-এ যাবে।
2. সেখানে **Pabbly Connect** কার্ডের **Connect** বাটনে ক্লিক করবে।
3. Pabbly Connect থেকে পাওয়া Webhook URL পেস্ট করবে, কোন ফানেল থেকে লিড পাঠাবে তা সিলেক্ট করবে, Event হিসেবে **`quiz.completed`** বা **`lead.captured`** এবং Format হিসেবে **Flat JSON (Pabbly Friendly)** সিলেক্ট করে সেভ করবে।
4. Pabbly-তে *"Waiting for Webhook Response"* চালু করে আমাদের সফটওয়্যার থেকে **"Send Test Lead"** বাটনে ক্লিক করবে—সাথে সাথেই Pabbly-তে সব ফিল্ড (`lead_name`, `lead_email`, `lead_phone`, `calculated_value`, `answers...`) চলে আসবে এবং এরপর ইউজার Google Sheet, WhatsApp, বা যেকোনো CRM-এ লিড অটো-সেন্ড করতে পারবে!
