# Funnel Statistical Insights & Lead Preference Charts — Revised UI/UX & Technical Plan

> **লক্ষ্য:** প্রতিটি ফানেলে (Quiz, Calculator, বা Form) আসা **Total Audience ও Qualified Leads**-দের অবস্থা এবং **কোন অপশনের দিকে পাল্লা ভারী (Where the Majority Leans)**—তা ইউজার যেন **১ সেকেন্ডেই** পরিষ্কারভাবে বুঝতে পারেন, এমন একটি নির্মল, প্রোডাক্ট-ফোকাসড ও ডেটা-ড্রিভেন **Analytics & Preference UI** তৈরি করা।
> *(এই প্ল্যানটি প্রজেক্টের `design-taste-frontend` (`app-screens`) গাইডলাইন মেনে তৈরি—এখনও কোনো কোড পরিবর্তন করা হয়নি।)*

---

## ১. বর্তমান UI-তে কী সমস্যা এবং নতুন UI কীভাবে তা সমাধান করবে

| বর্তমান সমস্যা | নতুন UI-এর সমাধান |
| :--- | :--- |
| চার্ট ও কার্ডগুলো ছড়ানো-ছিটানো; ড্রপডাউন থেকে **১টি করে প্রশ্ন** বার লিস্টে দেখা যায়। | **All-Questions Preference Grid:** সব প্রশ্ন ও ফর্ম ফিল্ডের ফলাফল একসাথে ২-কলাম ব্যালেন্সড কার্ড গ্রিডে দেখাবে—প্রতিটি প্রশ্নের পছন্দ এক নজরেই তুলনা করা যাবে। |
| **কোন দিকে পাল্লা ভারী** তা চোখে পড়ে না (সব একই রঙ বা লুকানো)। | **Dominant Choice Highlight + Balance Strip:** প্রতিটি প্রশ্নের কার্ডের শীর্ষেই একটি **100% Proportional Balance Strip** ও **১-লাইনের Majority Callout** (যেমন: *"`Weight Loss` এগিয়ে — 64.8% (83/128 leads)"*) থাকবে। শীর্ষ অপশনটি থাকবে ব্র্যান্ড অ্যাকসেন্ট (`#1d5fd6`) রঙে, আর বাকি অপশনগুলো হালকা নিউট্রাল/সফট টোনে—ফলে রংধনু কালারের ভিড় ছাড়াই আসল পাল্লা-ভার চোখে পড়বে। |
| `Total Visitors` আর `Qualified Leads` একসাথে মিশে যায়। | **Segmented Audience Switcher:** পেজের একদম উপরে `All Visitors (N)` বনাম `Qualified Leads Only (N)` টগল থাকবে—যেখানে ফর্মে নাম/ইমেইল/ফোন দেওয়া প্রকৃত লিডদের পছন্দ আলাদা করে দেখা যাবে। |
| KPI কার্ডে আইকন বক্স ও অপ্রয়োজনীয় ডেকোরেশন জায়গা নষ্ট করে। | **Clean Hairline KPI Strip:** রঙিন আইকন বক্স বাদ দিয়ে একটানা `1px` ডিভাইডারে পরিষ্কার বড় টাইপোগ্রাফি (`tabular-nums`) ব্যবহার করা হবে—যাতে সংখ্যা ও `%` প্রধান ফোকাস পায়। |
| Slider, Pre-Form, In-Quiz Form ও Video Gate ডেটা অ্যানালিটিক্সে আসে না। | সব সোর্স (`quiz_answers`, `form_submission_values`, `quiz_results`) থেকে অটো-অ্যাগ্রিগেশন হবে। |

---

## ২. পেজ লেআউট ও রিডিং ফ্লো (User-Friendly Visual Hierarchy)

ইউজার `/admin/analytics` পেজে ঢুকলে নিচের ৪টি পরিষ্কার ধাপে সব তথ্য পাবেন (সর্বাধিক গুরুত্বপূর্ণ উত্তর সবার আগে):

### স্তর ১: Header + Compound Filter Bar (`1440px` ফুল-উইডথ গ্রিড অ্যালাইনড)
- **বাম পাশে:** পেজ টাইটেল (`Funnel Insights`), সিলেক্ট করা ফানেলের নাম ও মোড (`Quiz` / `Calculator`), এবং ১-লাইনের **Auto Executive Finding**:
  > *"মোট ১২৮ জন Qualified Lead-এর মধ্যে ৬৪.৮% (৮৩ জন) 'Weight Loss' বেছে নিয়েছেন; সবচেয়ে বেশি ড্রপ হয়েছে প্রশ্ন ২-এ (২২%)।"*
- **ডান/ফিল্টার সারিতে ৪টি কন্ট্রোল (সমান উচ্চতা `36px`):**
  1. **Funnel Selector Dropdown** (URL `?funnel_id=...` সিঙ্কসহ)
  2. **Audience Toggle (Segmented Pill):** `Qualified Leads Only` | `All Visitors` | `Completed Only`
  3. **Date Range:** `7 Days` | `30 Days` | `90 Days` | `All Time` | `Custom`
  4. **Export CSV Report** (শুধু `Owner`/`Admin`-এর জন্য দৃশ্যমান)

### স্তর ২: Unified Audience Health Strip (KPIs — কোনোরকম অপ্রয়োজনীয় বক্স ছাড়াই)
একটি সিঙ্গেল ফ্ল্যাট হোয়াইট কন্টেইনার (`border: 1px solid #e8eaec`), ভেতরে ১px ভার্টিক্যাল ডিভাইডার দিয়ে ৪টি মূল সংখ্যা (উপরে লেবেল, নিচে বড় `tabular-nums` সংখ্যা + স্পষ্ট `%` কনটেক্সট):
1. **Total Visitors:** `340` *(ফানেলে প্রবেশ করেছে)*
2. **Qualified Leads:** `128` *(37.6% capture rate)*
3. **Completed Funnel:** `96` *(75.0% of leads finished)*
4. **Top Majority Trend:** `Weight Loss (64.8%)` *(সবচেয়ে শক্তিশালী পছন্দ)*

### স্তর ৩: Audience Flow & Velocity (২-কলাম: বামে ৬০% Funnel Drop-off Bar, ডানে ৪০% Visitor Trend Line)
- **বামে — Step-by-Step Audience Funnel Chart (Horizontal Bar):**
  - Viewed Funnel ➔ Form Submitted ➔ Quiz Started ➔ Question 1..N ➔ Final Destination।
  - কোন স্টেপে কত % লিড টিকে থাকল ও কোথায় সবচেয়ে বেশি ড্রপ হচ্ছে তা লাল/অ্যাম্বার (`--negative`) হাইলাইট ছাড়াই স্পষ্ট ইনসাইট দেবে (যেখানে বড় ড্রপ সেখানে subtle সতর্ক সংকেত)।
- **ডানে — Visitor Velocity (Line Chart):**
  - নির্বাচিত তারিখে প্রতিদিন কত জন Start ও Complete করেছে (`3–5` হালকা অনুভূমিক গ্রিডলাইন `#e5e5e5`, শূন্য লেজেন্ড ক্লাটার)।

### স্তর ৪: "Lead Preference Charts" — Quiz ও Form-এর সব প্রশ্নের ভিজ্যুয়াল ব্রেকডাউন

#### ক) Quiz Question Preference Cards (২-কলাম গ্রিড, প্রতিটি কার্ড সমান উচ্চতায়)
প্রতিটি প্রশ্নের জন্য একটি পরিষ্কার কার্ড:
- **কার্ড হেডার:** প্রশ্ন নম্বর ও টেক্সট + ডানদিকে `View Switcher`: **`Ring` | `Bar` | `List`** (ডিফল্ট: **Thin Doughnut Ring + Ranked Share List** পাশাপাশি)।
- **সাব-হেডার (পাল্লা-ভার সামারি):** `128 / 128 leads answered` • **Top Pick: Option A (64.8%)**।
- **Proportional Balance Strip (`8px` height):** কার্ডের ভেতর একদম উপরে ১০০% প্রস্থের একটি স্ট্যাকড বার—যেখানে `#1d5fd6` (Primary Blue) দিয়ে সবচেয়ে বড় অংশ, `#6495ed` দিয়ে ২য় অংশ এবং `#cbd5e1` / `#e2e8f0` দিয়ে বাকিগুলো দেখানো থাকবে। **চোখ রাখা মাত্রই বোঝা যাবে কোন দিকে পাল্লা ভারী।**
- **ডাটা ভিজ্যুয়ালাইজেশন বডি:**
  - বাম দিকে: পরিচ্ছন্ন **Thin Doughnut Ring** (মাঝখানে টপ `%` বড় করে লেখা, যেমন `65%`, সর্বোচ্চ ৫টি স্লাইস + `Other` গ্রুপিং যাতে রেইনবো জট না লাগে)। অথবা ইউজার `Bar` টগল করলে পরিষ্কার **Chart.js Horizontal Bar** দেখাবে।
  - ডান দিকে: **Ranked Option Table** (সবচেয়ে বেশি ভোট পাওয়া অপশন সবার উপরে):
    - অপশনের নাম + **`Top` ব্যাজ** (১ নম্বরের পাশে)
    - **`% of Total Leads`** (মোট লিডের কত শতাংশ) — বোল্ড, `tabular-nums`, right-aligned
    - **`Count`** (যেমন `83`) + ছোট গ্রে টেক্সটে `% of step answers`।

#### খ) Slider / Numeric Questions Card
- স্লাইডার প্রশ্নের জন্য **Min / Average / Median / Max** ৪-নম্বর স্ট্রিপ + সমান রেঞ্জের (Equal-bin) **Histogram Bar Chart** (`0–25`, `26–50`, `51–75`, `76–100`), যাতে বোঝা যায় অধিকাংশ লিড কোন রেঞ্জে অবস্থান করছে।

#### গ) Form Fields & Contact Breakdown Card (Pre-Form, In-Quiz Form & Video Gate)
- **Choice/Select/Radio/Checkbox ফর্ম ফিল্ডগুলো:** Quiz প্রশ্নের মতোই **Ring + Ranked Share** কার্ডে দেখাবে (যেমন *"কোন সার্ভিস বা শহর সবচেয়ে বেশি লিড সিলেক্ট করেছে"*).
- **Text/Email/Phone/Textarea ফিল্ডগুলো:** কোন ফিল্ড কত `%` লিড পূরণ করেছে তার **Field Completion Bar** এবং যেমন Top Email Domains (`gmail.com 78%`, `corporate 22%`)।

#### ঘ) Calculator Quote & Destination Outcome Cards (২-কলাম গ্রিড)
- **Calculator Quote Brackets (যদি Calculator মোড হয়):**
  - Average Quote, Min, Max, Total Pipeline Quote Value।
  - Equal-bin Vertical Bar Chart (`₹0–10k`, `₹10k–25k`, ...), কোন বাজেট স্লটে কত % লিড পড়েছে।
- **Destination / Outcome Distribution:**
  - কোন রেজাল্ট পেজ বা ডেস্টিনেশনে কত % লিড পৌঁছেছে তার Thin Ring + Ranked List।

### স্তর ৫: Honest Empty / Low-Data States
- কোনো ফানেলে `0` লিড থাকলে ভুয়া ডেমো নম্বর দেখানো হবে না—সৎভাবে **"No submissions in this period yet"** স্টেট ও ফানেল শেয়ার লিংক দেখাবে।
- কোনো প্রশ্নে ৩ জন বা ৫ জন লিড থাকলেও সঠিকভাবে `3 leads (100%)` দেখাবে।

---

## ৩. টেকনিক্যাল আর্কিটেকচার (ব্রেক-ফ্রি ইমপ্লিমেন্টেশন)

### ৩.১ ব্যাকএন্ড (`app/Services/AnalyticsService.php` ও `app/Controllers/ApiSpaController.php`)
1. `AnalyticsService::getFunnelMetrics(int $tenantId, int $funnelId, array $filters = [])`:
   - `filters`: `date_range` (`7d`, `30d`, `90d`, `all`, `custom`), `start_date`, `end_date`, `audience` (`all`, `qualified`, `completed`), `lead_status`।
   - `total_qualified_leads` আলাদা গণনা (যাতে প্রতি অপশনে `pct_of_leads` ও `pct_of_answers` উভয়ই পাওয়া যায়)।
   - `quiz_answers` (`superseded_at IS NULL`) থেকে:
     - `single_choice` / `multiple_choice` (`selected_option_ids_json` + অপশন ম্যাপ, এবং পুরোনো/ডিলিট হওয়া অপশনের জন্য `answer_value_text` ফলব্যাক!)
     - `slider` (Min, Max, Avg, Median + Equal-bin 4/5 রেঞ্জ বাকেট)
     - `video_gate_question` (ভিজ্যুয়াল ভিডিও-গেট প্রশ্নের অপশন কাউন্ট)
     - `form` ও `video_gate_lead` JSON ফিল্ড পার্সিং
   - `form_submissions` + `form_submission_values` থেকে Pre-form ফিল্ড অ্যাগ্রিগেশন (Choice options + Field completion %)।
   - `quiz_results.calculated_value` থেকে Calculator Quote ব্র্যাকেট।
   - **Auto Summary Builder:** সর্বোচ্চ পছন্দ পাওয়া প্রশ্ন/অপশন ও সর্বোচ্চ ড্রপ স্টেপ শনাক্ত করে `executive_summary` অবজেক্ট রিটার্ন।
   - বিদ্যমান সব পুরোনো JSON কী (`views`, `form_starts`, `quiz_starts`, `completions`, `questions`, `options`, `destinations`, `activity_trend`) অক্ষুণ্ণ থাকবে।
2. `ApiSpaController::analytics()` ও নতুন `GET /api/analytics/export` (`canViewAnalytics` + `canExportSubmissions`)।

### ৩.২ ফ্রন্টএন্ড (`frontend/src/modules/analytics/`)
- **`AnalyticsPage.tsx`:** রিডিজাইনড `framed-sheet` লেআউট (`1px` বর্ডার, পরিমিত কালার, `Chart.js` দিয়ে `BarElement` ও `ArcElement` রেজিস্ট্রেশন)।
- **নতুন মডুলার সাব-কম্পোনেন্ট:**
  - `components/AudienceSummaryHeader.tsx` (Executive Finding + Unified KPI Hairline Strip)
  - `components/FunnelDropoffChart.tsx` (Horizontal Step Retention Bar Chart)
  - `components/QuestionPreferenceCard.tsx` (Balance Strip + Thin Doughnut Ring / Bar / List সুইচার + `% of Total Leads`)
  - `components/SliderStatsCard.tsx` (Min/Avg/Med/Max + Histogram Bar Chart)
  - `components/FormFieldsAnalyticsCard.tsx` (Form Choice Distribution + Field Completion Rate)
  - `components/QuoteOutcomesSection.tsx` (Calculator Brackets + Destination Outcomes)
- **`FunnelsListPage.tsx`:** প্রতিটি ফানেল কার্ডে সরাসরি `Analytics` বাটন (`/admin/analytics?funnel_id=...`)।
- **RBAC:** `Owner`, `Admin`, `Editor`, `Analyst` অ্যাক্সেস পাবে; `Telecaller` ব্লক থাকবে।

---

## ৪. ভেরিফিকেশন প্ল্যান (কোডিংয়ের পর যা যা চেক করা হবে)
1. PHP CLI / HTTP E2E টেস্ট: রিয়েল `single_choice`, `multiple_choice`, `slider`, `form`, ও `calculator` উত্তর সাবমিট করে ভেরিফাই করা যে `pct_of_leads` এবং `pct_of_answers` ১০০% নির্ভুল যোগফল দেয়।
2. Frontend `tsc -b && vite build --base=/` বিল্ড যাচাই।
3. `design-taste-frontend` ও লাইভ ব্রাউজার স্ক্রিনশট/ভিজ্যুয়াল চেক (`1440px` ডেস্কটপ ও মোবাইল ভিউতে কোনো `ragged-row`, ওভারফ্লো, বা কাটা লেবেল নেই কি না)।
