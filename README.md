# Track app (Simplify Money assignment)

## Run it
1. Mock server: clone simplify-money/track-api-mock, run `node server.js`
2. App: `npm install`, `npx expo login`, `npx expo start`
3. Open in Expo Go or install the APK: [LINK]
4. Enter `http://<computer IP>:4010` in the app and tap Sync
   (same Wi-Fi). Tests: `npm test`

## Decision log
1. Expo, not bare React Native: quick setup and online APK builds.
2. SQLite key-value store: simple. A database table would scale better.
3. Save only after a full sync, so a failed sync keeps old data.
4. Remove repeats by id and keep the newest update.
5. Retry network errors, 429 and 5xx, up to 4 attempts.
6. Store amounts as integer paise to avoid rounding errors.
7. Calculate totals in the app; the server summary differs from the checkpoint.
8. FlashList for the long list.

## What the data made me decide
- Two record formats: converted to one in money.ts.
- USD payments: use the given INR value.
- Months follow Indian time.
- Own transfers and card bill payments are excluded from totals.
- Refunds count as income to match the checkpoint. I would ask the
  product team whether they should reduce spending instead.

## AI disclosure
I used Claude for planning, setup help, code, tests and drafts of the PR
review and these notes.
Where AI was wrong: its first merge code was
`if (!old || Date.parse(new) >= Date.parse(old))`.
Older records have no updated_at, so a later update could be ignored.
Fixed version: `if (!old || !(Date.parse(new) < Date.parse(old)))`.

## Unfinished
- Every sync downloads everything
- No automatic sync on app start
- Server address resets when the app restarts
- Details screen shows raw field names
- No performance or accessibility testing