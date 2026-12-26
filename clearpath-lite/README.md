# ClearPath Lite

A lightweight educational app for Taiwan, Hong Kong, Singapore and the Philippines. It contains 14 visual lessons and a practice chart, in English, Traditional Chinese, Simplified Chinese and Filipino.

## Run locally

```bash
npm install
npm run dev -- --port 4387
```

Open http://localhost:4387.

```bash
npm run typecheck
npm run check:translations
npm run build
npm start
```

## Connection to ClearPath Trader

Uses the same Next.js, React and TypeScript stack as `board-app`. The browser calls Lite's own `/api/live/series` route. That server route requests `/api/candles` and `/api/quote` from `https://clearpathtrader.com`, as `board-app` does. The main website keeps its existing Twelve Data credentials.

No API key is needed in this project. Do not add API keys to this project or to browser code. The optional server-only `CLEARPATH_LIVE_API_BASE` variable has the same meaning as in `board-app` and defaults to `https://clearpathtrader.com`.

Because requests to the main website are server-to-server, this deployment does not require a `CORS_ALLOWED_ORIGINS` change on Cloud Run.

If market data is missing, the practice screen shows that it is unavailable. Lesson diagrams are educational illustrations and are labeled as such.

## Vercel

Import the repository into Vercel as a separate Next.js project. If the app is stored in a subfolder, set that subfolder as the project's Root Directory. Use the included `vercel.json`. No additional environment variables are required.

## Translations

All customer-facing text is stored in:

- `src/locales/en.json`
- `src/locales/zh-TW.json`
- `src/locales/zh-CN.json`
- `src/locales/fil.json`

Have a native speaker review each translation before launch. The first-visit language choice is saved in the browser and can be changed in Settings.

## Pictures

`clearpathcharts/CLAUDEDCLEAR` did not contain `/public/patterns` on its main branch when this app was built. The flame logo was copied unchanged from `board-app/public/clearpath-flame.png`. The lesson diagrams in `public/lessons/` were drawn for Lite and are not the original pattern pictures.

The Rising Wedge lesson displays one unchanged illustration on the right-way side. If the original pictures become available, replace the corresponding files and update `src/lib/lessons.ts` as needed. Preserve the original Rising Wedge picture exactly.

## Prices

Settings displays ₱199 a month for the Philippines and "Price to be set" for Taiwan, Hong Kong and Singapore. There are no payments.

## Content protection

Lessons and practice charts block copying, cutting, pasting, dragging and right-clicking. Form fields remain editable. A faint watermark shows the account or guest identifier and the current date.

Lite checks for an existing main-site session only if the main site's `cpt.sid` cookie reaches this app. That cookie is normally limited to the main website's domain, so a separate Vercel domain will not receive it. In that case, the watermark uses a persistent guest ID, or an account ID the user enters in Settings. A manually entered ID is not verified.

## Preparing future phone apps

- Android: `mobile/android/MainActivity.java` sets `FLAG_SECURE` before content loads. Copy that line into the future app's activity, or use this activity as its base.
- iPhone: `mobile/ios/ProtectedWebViewController.swift` is a UIKit web view controller. Set it as the root view controller with the deployed HTTPS URL. It blurs and hides content during screen recording, for three seconds after a screenshot, and while the app is inactive. iOS reports a screenshot only after it has been taken, so it cannot prevent the screenshot itself.

These are integration files for future native apps; this repository does not include complete Android or iOS projects.
