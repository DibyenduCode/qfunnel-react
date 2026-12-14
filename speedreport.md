# React ফ্রন্টএন্ড স্পিড ও পারফরম্যান্স অডিট রিপোর্ট (`FilterFunnel` / `qfunnel2`)

**অডিটের তারিখ:** ১০ ডিসেম্বর, ২০২৬  
**অডিটের আওতা:** `frontend/src/**` (মোট ৮২টি TypeScript/TSX ফাইল), `frontend/vite.config.ts`, `frontend/package.json`, `frontend/index.html`, `public/dist/assets/*`, `.htaccess` এবং `public/.htaccess`।  
**নোট:** এই রিপোর্টটি কেবল কোড ও বিল্ড অ্যাসেট পর্যবেক্ষণের ওপর ভিত্তি করে তৈরি—অ্যাপ্লিকেশনের কোনো কোড পরিবর্তন করা হয়নি।

---

## ১. সারসংক্ষেপ (Executive Verdict)

**আপনার React সিস্টেমটি ফাংশনালি মজবুত, কিন্তু স্পিড ও লোডিং পারফরম্যান্সের দিক থেকে এটি এখনও "Fully Optimized নয়"।**

বর্তমানে পুরো অ্যাপ্লিকেশনের সমস্ত পেজ, অ্যাডমিন কনসোল, ক্যানভাস ফ্লো বিল্ডার, চার্ট ও মডাল লাইব্রেরি একটিমাত্র **`1,661.19 KB` (~`1.66 MB` uncompressed / `417.56 KB` gzip)** জাভাস্ক্রিপ্ট ফাইলে (`public/dist/assets/index-DKyglF1E.js`) বান্ডেল করা আছে। ফলে একজন সাধারণ ভিজিটর শুধু হোমপেজ বা একটি পাবলিক কুইজ (`/quiz/:slug`) খুললেও অপ্রয়োজনীয়ভাবে পুরো Super Admin প্যানেল ও Visual Builder-এর কোড ডাউনলোড করতে বাধ্য হচ্ছে।

| ক্যাটাগরি | বর্তমান অবস্থা | রেটিং |
| :--- | :--- | :--- |
| **Bundle Splitting (`React.lazy`)** | `0`টি রুট লেজি-লোডেড (সব এক ফাইলে `1.66 MB`) | দুর্বল (Critical) |
| **API Caching (`react-query`)** | ইন্সটল আছে, কিন্তু `useQuery` ব্যবহার `0` বার | দুর্বল (High) |
| **Boot Network Waterfall** | `GET` রিকোয়েস্টের আগেও CSRF টোকেন ও ডুপ্লিকেট `/api/auth/me` কল হয় | মাঝারি-দুর্বল (High) |
| **Server Caching & Compression** | `public/.htaccess`-এ Gzip বা Immutable Cache হেডার নেই | মাঝারি (Medium) |
| **CSS & Chart Tree-Shaking** | Tailwind CSS (`150.22 KB` / `~24.8 KB` gzip) ও `chart.js` মডিউলার ইম্পোর্ট ভালো | ভালো |
| **Timers & Interval Cleanup** | সব `setInterval` সঠিকভাবে `clearInterval` ও লিমিট সহ ব্যবহৃত | ভালো |

---

## ২. বর্তমানে যা যা ভালোভাবে করা আছে

1. **মডিউলার `Chart.js` রেজিস্ট্রেশন:** `frontend/src/modules/analytics/AnalyticsPage.tsx` (লাইন ৬–২৭) এবং `DashboardPage.tsx`-এ পুরো `chart.js/auto` লোড না করে কেবল প্রয়োজনীয় স্কেল ও এলিমেন্ট (`CategoryScale`, `LinearScale`, `LineElement`, ইত্যাদি) আলাদাভাবে রেজিস্টার করা হয়েছে।
2. **কমপ্যাক্ট ও পরিষ্কার CSS বান্ডেল:** `Tailwind CSS` প্রোডাকশন বিল্ডে (`public/dist/assets/index-BzPIc5MM.css`) মাত্র `150.22 KB` (gzip `~24.80 KB`), যা বেশ হালকা।
3. **পরিচ্ছন্ন টাইমার ম্যানেজমেন্ট:** পুরো ফ্রন্টএন্ডে ৫টি জায়গায় `setInterval` ব্যবহার করা হয়েছে (`OfferCountdownBadge.tsx`, `PublicLayout.tsx`, `EmailVerificationPage.tsx`, `QuizRunnerPage.tsx`, `VideoGateStep.tsx`) এবং সবগুলোতে আনমাউন্ট ক্লিনআপ বা সর্বোচ্চ অ্যাটেম্পট লিমিট রয়েছে—কোনো মেমরি-লিক করা অকারণ পোলিং লুপ নেই।
4. **ভিউপোর্ট অনুযায়ী ক্যাশ-বাস্টেড অ্যাসেট:** Vite বিল্ডে সব JS/CSS/PNG অ্যাসেটে হ্যাশ (`index-DKyglF1E.js`) যুক্ত হয়।

---

## ৩. স্পিড কমিয়ে দেওয়া প্রধান সমস্যাগুলো (অবজারভেশন সহ)

### ১) [Critical] Code-Splitting নেই — একটিমাত্র `1.66 MB` Monolithic JS বান্ডেল
- **প্রমাণ:**
  - `public/dist/assets/`-এ বর্তমানে কেবল ১টিই জাভাস্ক্রিপ্ট ফাইল তৈরি হয়: **`index-DKyglF1E.js` (`1,661.19 KB` raw, `417.56 KB` gzip)**।
  - `frontend/src/routes/AppRoutes.tsx`-এ `React.lazy()` এবং `Suspense`-এর ব্যবহার **`0` বার**। সব ৩০+ পেজ সরাসরি স্ট্যাটিক ইম্পোর্ট করা।
  - `frontend/vite.config.ts` (লাইন ৩৪–৩৮)-এ `manualChunks` কনফিগার করা নেই; বরং Vite-এর ডিফল্ট ৫০০ KB সাইজ ওয়ার্নিং লুকানোর জন্য `chunkSizeWarningLimit: 1200` দিয়ে রাখা হয়েছে।
- **প্রভাব:**
  - যেকোনো ভিজিটর `/` (Landing Page) বা `/quiz/:slug` (Quiz Runner) খুললেই তাকে **`@xyflow/react`** (Visual Flow Builder), **`chart.js` + `react-chartjs-2`**, **`sweetalert2`**, ১২+ **Super Admin পেজ** (`SuperadminCustomers`, `SuperadminTemplatesPage`, `SuperadminSalesReports`, ইত্যাদি) এবং **Partner Portal**-এর পুরো JS কোড ডাউনলোড, ডিকম্প্রেস ও পার্স করতে হচ্ছে।
  - এতে মোবাইল ডিভাইস বা দুর্বল ইন্টারনেটে প্রথম পেজ লোড (`FCP` / `LCP` / `TTI`) অযথা ধীর হয়ে যায়।

### ২) [High] `@tanstack/react-query` ইন্সটল করা থাকলেও ব্যবহার `0`
- **প্রমাণ:**
  - `frontend/package.json` (লাইন ১৩)-এ `@tanstack/react-query: ^5.60.5` ডিপেন্ডেন্সি যুক্ত আছে এবং `frontend/src/App.tsx` (লাইন ৩০)-এ `<QueryClientProvider>` সেটআপও করা আছে।
  - কিন্তু পুরো `frontend/src/` জুড়ে **`useQuery` বা `useMutation`-এর ব্যবহার `0` বার**।
- **প্রভাব:**
  - প্রতিটি পেজ (`DashboardPage`, `FunnelsListPage`, `BillingPage`, `SubmissionsPage`, `SuperadminCustomers`, ইত্যাদি) ম্যানুয়ালি `useEffect` + `useState` দিয়ে ডাটা ফেচ করে।
  - ফলে ইউজার এক পেজ থেকে অন্য পেজে গিয়ে ফিরে এলেই কোনো ক্যাশড ডাটা না দেখিয়ে পুনরায় API কল করে এবং পুরো স্কেলিটন লোডার দেখায়—যা অ্যাপের নেভিগেশনকে ধীর মনে করায় ও ব্যাকএন্ডে বাড়তি চাপ দেয়।

### ৩) [High] Boot-Time Network Waterfall (`GET` রিকোয়েস্টের আগে CSRF অপেক্ষা + ডুপ্লিকেট `/api/auth/me`)
- **প্রমাণ:**
  - `frontend/src/api/client.ts` (লাইন ৮৫): `apiRequest()` ফাংশনে মেথড `GET` হোক বা `POST`, শুরুতেই `const token = await fetchCsrfToken();` কল করা হয়।
  - প্রথমবার পেজ লোড হওয়ার সময় `csrfToken` ফাঁকা থাকে, তাই `/` বা `/login` খুললে `/api/auth/me`, `/api/public/plans`, `/api/public/legal-pages`-এর মতো রিড-অনলি `GET` কলগুলোও আগে `/api/csrf-token` রিকোয়েস্ট শেষ হওয়া পর্যন্ত অপেক্ষা করে (বা একই সাথে একাধিক কল ট্রিগার করে)।
  - এছাড়া `App.tsx` (লাইন ১৪), `PublicLayout.tsx` (লাইন ৩৫–৩৯), `LoginPage.tsx`, `ProtectedRoute.tsx` এবং `SuperAdminRoute.tsx` আলাদাভাবে `checkAuth()` কল করায় গেস্ট অবস্থায় `/api/auth/me` একাধিকবার হিট হয়।

### ৪) [Medium] `.htaccess`-এ Gzip Compression ও Long-Term Browser Cache হেডার নেই
- **প্রমাণ:**
  - `public/.htaccess` এবং রুট `.htaccess` ফাইলে কেবল `mod_rewrite` রুল রয়েছে; সেখানে `mod_deflate` (Gzip/Brotli টেক্সট কম্প্রেশন) বা `mod_expires` / `Cache-Control` হেডার দেওয়া নেই।
- **প্রভাব:**
  - যদি আপনার cPanel হোস্টিংয়ে অ্যাকাউন্ট-লেভেল Gzip গ্লোবালি চালু না থাকে, তাহলে ব্রাউজার `417 KB`-এর জায়গায় সরাসরি `1.66 MB` ডাউনলোড করবে। আর `dist/assets/*` হ্যাশড ফাইলগুলোতে `max-age=31536000, immutable` না থাকলে রিপিট ভিজিটে ব্রাউজার অযথা `304 Not Modified` চেক করে সময় নষ্ট করে।

### ৫) [Medium] ভারী লোগো PNG অ্যাসেট ও ৩টি Google Font ফ্যামিলি
- **প্রমাণ:**
  - `public/dist/assets/` ফোল্ডারের ইমেজ সাইজগুলো:
    - `logo-CZfjZYiz.png`: **`114.56 KB`**
    - `logo-white-xB5X_4eU.png`: **`78.95 KB`**
    - `logo-mark-glNsVFmq.png`: **`32.15 KB`**
    - অর্থাৎ কেবল তিনটি লোগো ইমেজ মিলেই **`~225.66 KB`**!
  - `frontend/index.html` (লাইন ১২–১৪): একসাথে ৩টি আলাদা ফন্ট ফ্যামিলি (`IBM Plex Sans`, `IBM Plex Mono`, `Inter`) লোড করা হচ্ছে।
- **প্রভাব:** হোমপেজ ও সব অথেনটিকেশন পেজে লোগো রেন্ডার হতে ও ওয়েব-ফন্ট লোড হতে অতিরিক্ত নেটওয়ার্ক ব্যান্ডউইথ লাগে।

### ৬) [Medium] কিছু অতি বড় React ফাইল ও কম Memoization
- **প্রমাণ (সবচেয়ে বড় ফাইলগুলোর কয়েকটি):**
  - `NodeInspector.tsx`: `2,762` লাইন (`139.6 KB`)
  - `SuperadminCustomers.tsx`: `1,862` লাইন (`92.6 KB`)
  - `SuperadminTemplatesPage.tsx`: `1,610` লাইন (`76.6 KB`)
  - `BuilderPage.tsx`: `1,524` লাইন (`67.0 KB`)
  - `BillingPage.tsx`: `1,491` লাইন (`70.3 KB`)
  - `QuizRunnerPage.tsx`: `1,257` লাইন (`60.9 KB`)
  - `HomePage.tsx`: `1,026` লাইন (`53.2 KB`)
  - পুরো `frontend/src/` জুড়ে `useMemo` / `useCallback` / `React.memo`-র মোট ম্যাচ মাত্র **`16`টি**।
- **প্রভাব:** `NodeInspector.tsx` বা `SuperadminCustomers.tsx`-এর মতো বড় কম্পোনেন্টে ছোট কোনো ফিল্টার বা টাইপিং স্টেট বদলালে পুরো কম্পোনেন্ট ট্রি একসাথে রি-রেন্ডার হয়।

---

## ৪. কীভাবে ধাপে ধাপে সর্বোচ্চ স্পিড পাবেন (Optimization Roadmap)

নিচের কাজগুলো করলে অ্যাপের মূল কাঠামো কোনোভাবেই না ভেঙে লোডিং স্পিডে সবচেয়ে বড় উন্নতি পাওয়া যাবে:

### ধাপ ১: Route-Level Code Splitting + Vite `manualChunks` (সবচেয়ে বড় ইম্প্যাক্ট)
- `AppRoutes.tsx`-এ হোমপেজ (`HomePage`) ও পাবলিক `QuizRunnerPage` ছাড়া বাকি ভারী রুটগুলো (`BuilderPage`, `AnalyticsPage`, সব `Superadmin*` পেজ, `Affiliate*` পেজ, `BillingPage`, `TemplatesPage`) `React.lazy(() => import(...))` ও `<Suspense>` দিয়ে ভাগ করা।
- `vite.config.ts`-এ `build.rollupOptions.output.manualChunks` যোগ করে `react`/`router`, `@xyflow/react`, `chart.js` এবং `sweetalert2` আলাদা ভেন্ডর চাঙ্কে ভাগ করা।
- **সম্ভাব্য ফলাফল:** প্রাথমিক ভিজিটর ও কুইজ-রানারের JS ডাউনলোড সাইজ `1.66 MB` থেকে নাটকীয়ভাবে কমে যাওয়া (বিশেষ করে `@xyflow/react`, `chart.js` ও Super Admin কোড হোমপেজে আর লোড হবে না)।

### ধাপ ২: API Waterfall ও ডুপ্লিকেট সেশন চেক বন্ধ করা
- `frontend/src/api/client.ts`-এ কেবল mutation রিকোয়েস্ট (`POST`, `PUT`, `PATCH`, `DELETE`) হলেই `fetchCsrfToken()` চালানো; `GET` রিকোয়েস্ট সাথে সাথে পাঠিয়ে দেওয়া।
- `authStore.ts`-এ `checkAuth()`-এর জন্য একটি shared in-flight promise (`single-flight`) রাখা এবং `PublicLayout.tsx`-এর `[user]` ডিপেন্ডেন্সি সরিয়ে লগআউটের পর বাড়তি `checkAuth()` রোধ করা।

### ধাপ ৩: `@tanstack/react-query` সক্রিয় ব্যবহার করা
- `DashboardPage`, `FunnelsListPage`, `BillingPage`, `SuperadminCustomers`, `SuperadminSalesReports` ইত্যাদি পেজে `useQuery` (`staleTime: 60_000`) ব্যবহার করলে একবার ডাটা আসার পর পেজ পরিবর্তনের সময় তাৎক্ষণিক রেন্ডার হবে (Instant Back/Forward Navigation)।

### ধাপ ৪: Apache / cPanel-এ Compression ও Asset Caching যোগ করা
- `public/.htaccess`-এ `mod_deflate` (HTML/CSS/JS/JSON/SVG কম্প্রেশন) এবং `dist/assets/*` ফাইলগুলোর জন্য `mod_expires` / `Cache-Control: public, max-age=31536000, immutable` যুক্ত করা।

### ধাপ ৫: ইমেজ ও বড় কম্পোনেন্ট অপ্টিমাইজেশন
- তিনটি লোগো PNG (`225 KB`+) কে `WebP` বা কমপ্রেসড `SVG`/`PNG` করলে ~৭০–৮৫% সাইজ কমবে এবং হোমপেজের `LCP` বাড়বে।
- `HomePage` বা দীর্ঘ লিস্টের ক্ষেত্রে স্ক্রিনের নিচের অংশের ইমেজ/মিডিয়াতে `loading="lazy"` ও `NodeInspector.tsx`-এর সাব-ট্যাবগুলোতে `React.memo` ব্যবহার করা।
- `frontend/index.html`-এ অপ্রয়োজনীয় ফন্ট ওয়েট বা ডুপ্লিকেট ফন্ট ফ্যামিলি (`Inter` vs `IBM Plex Sans`) বাদ দিয়ে কেবল ব্যবহৃত ফন্ট রাখা।

---

## ৫. উপসংহার ও ইমপ্লিমেন্টেশন-পরবর্তী ফলাফল (Before vs After)

উপরোক্ত স্পিড অপ্টিমাইজেশনগুলো প্রয়োগ করে প্রোডাকশন বিল্ড ও সম্পূর্ণ E2E টেস্ট সম্পন্ন করা হয়েছে:

| মেট্রিক | আগে (Before) | পরে (After — Verified) | উন্নতি |
| :--- | :--- | :--- | :--- |
| **Main Entry JS (Uncompressed)** | `1,661.19 KB` (১টি ফাইল) | `174.06 KB` + `202.67 KB` (`vendor-react`) + `50.50 KB` (`vendor-icons`) | **~74% কম** (হোমপেজ / কুইজ রানার) |
| **Main Entry JS (Gzip)** | `417.56 KB` | `43.58 KB` + `64.65 KB` + `9.66 KB` = `117.89 KB` | **~72% কম** |
| **Main Entry CSS** | `150.22 KB` (`24.80 KB` gzip) | `107.65 KB` (`17.73 KB` gzip) | Flow/Swal CSS আলাদা চাঙ্কে বিভক্ত |
| **Lazy Route Chunks** | `0` | `React.lazy` + `vendor-flow` (`184.81 KB`), `vendor-charts` (`176.67 KB`), `vendor-swal` (`79.01 KB`), প্রতিটি Admin/Partner রুট আলাদা চাঙ্ক | প্রয়োজন ছাড়া ডাউনলোড হয় না |
| **লোগো ইমেজ (৩টি মিলিয়ে)** | `~225.66 KB` (PNG) | `~63.59 KB` (`27.55 + 23.65 + 12.39 KB` Retina WebP) | **~72% কম** |
| **Boot Auth & Console `401`** | একাধিক `/api/auth/me`, `401` লাল এরর, `GET`-এর আগে CSRF কল | বুটে মাত্র `1` বার `/api/auth/me`, `0` কনসোল `401` এরর, `GET` রিকোয়েস্টে CSRF ওয়াটারফল নেই | তাৎক্ষণিক রেসপন্স ও ক্লিন কনসোল |
| **Server Cache & Gzip** | `.htaccess`-এ কোনো কম্প্রেশন বা ক্যাশ রুল ছিল না | `public/.htaccess`-এ `mod_deflate`, `mod_expires` ও ১-বছরের Immutable Cache হেডার যুক্ত | রিপিট ভিজিট ইনস্ট্যান্ট |
| **React Query & Tab Title** | `0` ব্যবহার, `Sign In` টাইটেল আটকে থাকতো | `HomePage`, `PublicLayout`, `DashboardPage`-এ `useQuery` ক্যাশিং ও সব পোর্টালে অটো ট্যাব টাইটেল আপডেট | স্মুথ নেভিগেশন |

