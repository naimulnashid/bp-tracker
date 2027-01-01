# Changelog

All notable changes to BP Tracker are recorded in this file.

## [Unreleased]

### Added

- `npm run demo` opens the caregiver dashboard on an invented family, with sign-in, invitations and two years of readings, and needs no Supabase project. `npm run demo:shots` takes a picture of every page, and `npm run demo:data` writes the readings as backup files for the Android app.

### Fixed

- The Overview opens on the last 12 months, so its charts and severity calendar are no longer empty at the start of a year. Each calendar year is still in the menu.
- The Measurements table fits its page. Symptoms and notes were out of sight to the right; on a narrow screen they now have a line of their own under the reading, in full.

## [3.0.2] - 2026-12-31

### Changed

- Android top bar shows the square app icon and app name on the main tabs instead of repeating the active bottom-tab name, and uses square top-right buttons with an outlined appearance toggle (`v3.0.2`, `versionCode 9`).

### Added

- The project is under the MIT license, and the Geist font's own license is included.
- Links to the public page show a preview picture, title and description.

### Fixed

- Dashboard loading screens match the pages they stand for, so nothing jumps when the readings arrive.

### Security

- zod 4.6.7 (from 3.25), which checks every reading and API request: long inputs could exhaust memory in the old one.
- Next.js 16.4.6 (from 16.2.10), with the `sharp`, `postcss`, `semver`, `es-toolkit` and `baseline-browser-mapping` versions that close their published advisories.

## [3.0.1] - 2026-12-26

### Fixed

- "Create account" is offered only while the Supabase project accepts new accounts. While it does not, the dashboard and the synced app say that accounts are by invitation, and a Google address without an account gets a clear message instead of a silent return.

### Added

- A narrated tour of the app and the dashboard (1:42, with captions) on the public page and in the README.

## [3.0.0] - 2026-12-26

### Changed

- The APK on GitHub is now offline only (`bp-tracker-offline-3.0.0.apk`, `versionCode 7`): no sign-in, no database, and no internet permission. Readings already on the phone stay there. For cloud sync and family sharing, build the app with your own Supabase project (`assembleRelease`).
- In the offline app, the account button, the Account & Sync card and the sign-in prompts are gone, and Home points to the backup file in Settings instead.

### Security

- Accepting a caregiver invitation can change only its status and who accepted it. An invited account could previously rewrite which patient the invitation was for and read that patient's readings, if it knew their internal ID. If you run your own database, apply `supabase/migrations/20261226000001_lock_caregiver_grant_columns.sql`.

## [2.2.1] - 2026-12-26

### Changed

- Caregiver Dashboard API functions run in Singapore (`sin1`), next to the Supabase database, instead of Washington DC.
- Caregiver Dashboard loads readings and pending invites in parallel, no longer rewrites the caregiver's profile on the invites request, and no longer fetches the unused `server_updated_at` column.
- Searching and sorting `/measurements` updates the URL in the browser without a server request, and the yearly heatmap formats its day labels once instead of on every hover.
- Zod no longer ships in the dashboard's browser bundle (`@bp-tracker/schema` keeps labels and enum values in Zod-free modules).
- Android (`v2.2.1` / `versionCode 6`) writes the cloud profile only when it changes, and decodes readings and saved accounts off the main thread.
- Recompressed screenshots, social preview, and dashboard icon losslessly (26% smaller).

### Fixed

- The public page, README, and dashboard JSON exports show the current version instead of v2.1.0.

## [2.2.0] - 2026-12-23

### Added

- Show derived pulse pressure (with Wide/Narrow status when outside 25-60 mmHg) in the Blood pressure chart tooltip (with a red vertical connector line between systolic and diastolic points whenever pulse pressure is out of range), the yearly BP severity heatmap tooltip (upgraded to match `.chart-tooltip` sizing and spacing) and day detail panel, the printable clinician report table (`/reports`), a sortable column plus `Abnormal PP (<25 / >60)` quick filter in `/measurements`, and Android reading cards and Home hero card (`v2.2.0` / `versionCode 5`).

## [2.1.0] - 2026-12-21

### Added

- Gave every web route and patient a unique, bookmarkable URL using readable patient-name slugs: `/` always serves the public Onyx showcase, `/login` handles Email + Password and Google sign-in (preserving `?next=/dashboard/...`), `/dashboard` routes to the active patient, and all caregiver views live under `/dashboard/[patient]/*` (`charts`, `calendar`, `heatmap`, `statistics`, `measurements`, `reports`) with collision-safe slugging, legacy UUID lookup support, invalid-patient protection, and legacy route redirects.
- Merged the public Onyx showcase and the Caregiver Dashboard into one unified Next.js 16 web app (`apps/dashboard`): `/` renders interactive invented-data live views (Recharts 3 BP/pulse trends, By arm / By medication comparison, 26-week Saturday-first activity and BP severity heatmaps, WHO/ISH distributions, Android reading card preview, Features, Setup, FAQ) when signed out, `/login` provides Email + Password and Google sign-in, and signing in opens the Caregiver Dashboard directly at `/`.
- Added Email + Password sign-in, account creation, and password reset alongside Continue with Google in both the native Android app (`v2.1.0` / `versionCode 4`) and Caregiver Dashboard (`apps/dashboard`).
- Converged Caregiver Dashboard (`apps/dashboard`) onto Onyx Design System `dist/web/` tokens (`#000000` dark default, `#E6E6EA` light canvas, `data-accent="violet"`, violet activity heat ramp, `1480px` content max width) and verbatim Onyx reference components (`ThemeToggle`, `Pager`, `SortHeader`, `ActivityHeatmap`, `ExpandedHeatmap`, `Skeleton`).
- Replaced hand-rolled dashboard SVGs with `lucide-react`, added Next.js 16 PWA manifest (`app/manifest.ts`), `width=1024` viewport, FOUC-free theme initialization script, and page-matched shimmer loading skeletons across all 7 dashboard pages.
- Added URL-synced column sorting (`SortHeader`) and 50-row pagination (`Pager`) on `/measurements`, compact 6-month `ActivityHeatmap` on Overview linking to `/calendar?date=YYYY-MM-DD`, and full-history Saturday-first 26-week `ExpandedHeatmap` (with Reading count and BP severity modes) on `/heatmap`.
- Standardized dashboard tables, stats, and printable PDF reports to ISO `YYYY-MM-DD` dates and 24-hour `HH:mm` times, aligned `@bp-tracker/analytics` and `/calendar` to Saturday-first weeks, and added unit tests for Onyx rules and formatters.
- Built native Kotlin + Jetpack Compose + Material 3 Android app in `apps/android/` (`com.bptracker.app` v2.0.0) on `OnyxTheme(accent = OnyxAccent.Violet)` with bundled Geist typography and tabular numerals (`tnum`).
- Added Room offline-first storage (`BpDatabase` + `MeasurementDao` with atomic backup replace/merge and soft-delete undo), Android Keystore-encrypted Supabase session persistence (`SecureStore` + `EncryptedSessionManager`), and keyset-paginated 500-row pull / 200-row batched push `SyncEngine` + WorkManager `SyncWorker` targeting the `bp_tracker` schema.
- Added elderly-first accessible UI across Home, History (search, filter sheet, multi-select bulk delete), Calendar (Saturday-first grid), Trends (calendar-proportional Compose Canvas charts with tap/drag scrubbing and summary stats), Add/Edit (native scroll, 24h time & ISO date pickers), and Settings (Account & Sync, Caregivers, Appearance with OS font-scale support, working haptics toggle, daily reminder with `POST_NOTIFICATIONS` and boot reschedule, RFC 4180 formula-safe CSV/JSON backup & restore).
- Added Android JUnit suite (`ContractParityTest`, `RemoteClientTest`) verifying cross-platform parity against `packages/contract/test-vectors.json`, WCAG 2.1 AA badge contrast, CSV formula neutralization, legacy backup upgrade, and 500-row keyset / 200-row push sync.
- Applied dedicated `bp_tracker` Supabase schema migration (`supabase/migrations/20261220000001_bp_tracker_schema.sql`) with `profiles`, `caregiver_grants`, and `measurements`, vital `CHECK` bounds, `server_updated_at` trigger, sync cursor index, and single-policy-per-action RLS.
- Added idempotent backup importer (`scripts/import-backup-to-bp-tracker.mjs`) for migrating legacy family backups into `bp_tracker`.
- Added shared formula-injection-safe CSV cell helper (`csvCell`, `sanitizeCsvCell`) and canonical `supabaseRowToMeasurement` mapper in `@bp-tracker/schema`.
- Added Next.js 16 route error boundary (`apps/dashboard/app/error.tsx`) and strict HTTP security headers in `apps/dashboard/next.config.ts`.
- Added Vitest test suites for caregiver API handlers, email verification, 500-row multi-page pagination, schema validation, CSV formula sanitization, and mixed-offset chronological stats.
- Combined `bp-tracker` and `bp-tracker-website` (archived in `legacy/website/`) into the clean `bp-tracker-private` repository.
- Added Onyx Design System `dist/` tokens and `OnyxCore.kt` reference in `packages/onyx/` (Onyx commit `8c839d28`).
- Added cross-platform JSON parity test vectors in `packages/contract/test-vectors.json` and Vitest parity + WCAG 2.1 AA contrast tests.
- Added Onyx governance docs: root `CLAUDE.md`, standard `README.md`, `SECURITY.md`, `CONTRIBUTING.md`, `docs/PROGRESS.md`, `docs/DECISIONS.md`, `.github/dependabot.yml`, and archived audit report in `docs/archive/AUDIT_2026-12-20.md`.

### Removed

- Retired legacy Expo/React Native mobile app (`apps/mobile`) and archived standalone marketing website (`legacy/website`), pruning 618 unused Expo packages from `node_modules`.

### Fixed

- Fixed Android launcher icon not appearing after install (`android.intent.category.CATEGORY_LAUNCHER` -> `android.intent.category.LAUNCHER` in `apps/android/app/src/main/AndroidManifest.xml`, bumped to v2.0.1 / `versionCode 3`).
- Eliminated `SUPABASE_SERVICE_ROLE_KEY` runtime usage and `admin.auth.admin.listUsers(1000)` in caregiver dashboard API routes; all queries now run under the verified caller's JWT enforced by `bp_tracker` RLS, verify `email_confirmed_at`, validate UUID inputs, hide raw database errors, paginate past PostgREST's 1,000-row cap, and set `Cache-Control: no-store, private`.
- Fixed CSV formula injection across both dashboard and mobile CSV exports using the shared `csvCell` helper.
- Fixed Retry and Sign Out recovery actions in the dashboard error state (`DashboardShell`).
- Fixed chronological `firstReading`/`lastReading` comparison across mixed ISO-8601 timezone offsets in `@bp-tracker/analytics`.
- Removed hardcoded personal email and auto-grant caregiver seed from `supabase/schema.sql`, and scrubbed hardcoded live Supabase URL/anon key from `apps/mobile/src/lib/supabase.ts` and `.env.local.example`.
- Fixed WCAG 2.1 AA contrast failures on light-mode BP Grade 1 (`3.08:1` -> `>= 4.5:1`), BP Grade 2 and Fast Pulse (`4.44:1` -> `>= 4.5:1`), and mobile diastolic (`4.32:1` -> `>= 4.5:1`).
- Fixed Prettier formatting failures across workspace files and updated `.gitignore` so native `apps/android/` is tracked while legacy `apps/mobile/android/` stays ignored.
