# <img src="apps/dashboard/app/icon.png" alt="BP Tracker app icon: rounded tile with pulse waveform" width="40" height="40" align="absmiddle"> BP Tracker

[![CI](https://github.com/naimulnashid/bp-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/naimulnashid/bp-tracker/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/naimulnashid/bp-tracker)](https://github.com/naimulnashid/bp-tracker/releases/latest)
[![MIT license](https://img.shields.io/github/license/naimulnashid/bp-tracker)](LICENSE)
[![Website](https://img.shields.io/badge/website-live-0F766E)](https://bp-tracker-private.vercel.app/)

An offline-first blood pressure tracking platform built for elderly users and family caregivers, pairing a native Kotlin Android app for daily recording with a clinical Next.js caregiver dashboard backed by Supabase. Measurements are classified against configurable WHO/ISH guideline thresholds (`140/90 mmHg`) and standard resting pulse ranges (`60–100 bpm`) for reference only, never as a diagnosis or medical advice.

> **Latest Release:** [`v3.0.2`](https://github.com/naimulnashid/bp-tracker/releases/latest) — includes the signed offline Android APK (`minSdk 26` / Android 8.0+), the redesigned clinical Caregiver Dashboard, and the `bp_tracker` Supabase schema.

## Tour and Screenshots

[![Watch the tour: a phone call between her home and your city, "How was it today?", "It was fine.", under a play button](docs/tour.webp)](https://bp-tracker-private.vercel.app/#tour)

**[Watch the tour](https://bp-tracker-private.vercel.app/#tour)** (1:42, narrated, with captions). Every name and reading in it is invented. Sync and sharing need your own Supabase project; the APK on GitHub works offline only.

The Android app, captured on a Pixel 9 emulator with demo data. Screenshots automatically adapt to GitHub's Light and Dark theme.

<table>
  <tr>
    <td align="center" width="25%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/android-home.png">
        <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/android-home-light.png">
        <img src="docs/screenshots/android-home.png" alt="BP Tracker Android Home screen" width="220">
      </picture>
      <br><strong>Home</strong><br><sub>Latest reading, WHO/ISH pill &amp; quick Add</sub>
    </td>
    <td align="center" width="25%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/android-add.png">
        <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/android-add-light.png">
        <img src="docs/screenshots/android-add.png" alt="BP Tracker Android Add Reading screen" width="220">
      </picture>
      <br><strong>Add Reading</strong><br><sub>60dp inputs, arm &amp; dose selectors</sub>
    </td>
    <td align="center" width="25%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/android-history.png">
        <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/android-history-light.png">
        <img src="docs/screenshots/android-history.png" alt="BP Tracker Android History screen" width="220">
      </picture>
      <br><strong>History</strong><br><sub>Searchable log with medicine &amp; notes</sub>
    </td>
    <td align="center" width="25%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/android-settings.png">
        <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/android-settings-light.png">
        <img src="docs/screenshots/android-settings.png" alt="BP Tracker Android Settings screen" width="220">
      </picture>
      <br><strong>Settings</strong><br><sub>Cloud sync, theme, text size &amp; haptics</sub>
    </td>
  </tr>
</table>

## Features

### Native Android App (`apps/android` — v3.0.2)

- **Offline-first Room database:** Log, browse, search, filter, and export readings with zero internet required.
- **Elderly-first accessibility:** 60dp touch targets, Normal/Large text scaling respecting OS font size, worded dates, and WCAG AA high-contrast category badges.
- **Rich clinical context:** Record systolic, diastolic, pulse, arm used, medication dose (`Full`, `Half`, `None`) + medicine name, symptoms, and notes.
- **Daily reminders and backups:** A reminder at the time you pick, and formula-safe JSON/CSV backup & restore.
- **Secure sync (when you build it with your own Supabase project):** Email + Password and Google sign-in, Android Keystore-encrypted sessions, WorkManager background sync, and caregiver invites.

### Clinical Caregiver Dashboard (`apps/dashboard`)

- **4-tab top navigation:** **Overview**, **Analysis**, **Measurements**, and **Reports**, with a patient switcher, theme toggle, and top-right account menu (Sync, CSV/JSON export, Sign out).
- **Overview:** Caregiver safety alerts (Grade 3 spikes, symptomatic abnormal readings, hypotension, abnormal pulse), Latest Reading with medication & symptom context, 7-day & 30-day rolling BP averages with trend deltas, Pulse Pressure, Time below 140/90, Blood Pressure & Pulse trend charts for the last 12 months or any year (with WHO/ISH `140/90 mmHg` and `60/100 bpm` reference lines), and a **12×31 BP Severity Heatmap** with interactive category spotlighting and inline day-detail inspection.
- **Analysis:** Time-windowed (`7d`, `30d`, `90d`, `Year`, `All`) summary cards (Mean, Range, Std Dev, Median), Time in Target Range, Pulse Pressure & MAP, Morning vs. Evening BP, Medication Adherence (`Full`/`Half`/`None`), Inter-Arm Systolic Δ, Symptom–BP Correlation, and comparison trend charts.
- **Measurements & Reports:** Searchable, sortable table with quick clinical filters and Notes column; print-ready PDF clinical reports with 7-day preset, Std Dev, Morning vs. Evening, Medication Adherence, Symptoms, and Medicine names.
- **PWA-ready:** Installed PWAs open directly to `/dashboard`.

### Cross-Platform Parity & Security

- **Shared parity contract:** JSON test vectors in `packages/contract/test-vectors.json` keep WHO/ISH classification, pulse bands, and statistics identical across TypeScript (`@bp-tracker/analytics`) and Kotlin.
- **Scoped Row-Level Security:** Isolated `bp_tracker` PostgreSQL schema with vital `CHECK` bounds, verified-email JWT enforcement, opt-in caregiver invites, and zero runtime service-role keys.

## Live Showcase & Routes

- `/` — Public landing page with live interactive charts from a full year of sample data, the 12×31 BP severity heatmap, theme-matched Android app screenshots, setup instructions, and FAQ.
- `/login` — Email + Password and Google sign-in.
- `/dashboard/[patient]` — Overview (using readable patient name slugs).
- `/dashboard/[patient]/analysis` — Clinical analytics and trend comparisons.
- `/dashboard/[patient]/measurements` — Searchable & filterable readings log.
- `/dashboard/[patient]/reports` — Printable PDF clinical report.

## Installation and Getting Started

### Download Android APK

Download `bp-tracker-offline-<version>.apk` from [GitHub Releases](https://github.com/naimulnashid/bp-tracker/releases/latest) (requires Android 8.0 / API 26 or newer). It keeps every reading on the phone: it has no sign-in and no internet permission.

For cloud sync and family sharing, set up your own Supabase project and build the app with it, as described below.

### Prerequisites (Local Development)

- **Node.js:** `>= 20`
- **Android builds:** Android Studio with bundled JBR JDK and Android SDK 37

### Install Workspace Dependencies

```bash
npm install
```

### Configuration

Copy the example templates and fill in your Supabase project credentials (never commit real secrets):

- **Dashboard (`apps/dashboard`):** Copy `apps/dashboard/.env.local.example` to `apps/dashboard/.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- **Android (`apps/android`):** Create `apps/android/local.properties` (gitignored) with `sdk.dir`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SIGNING_PROPERTIES_FILE`.
- **Supabase:** Apply every file in `supabase/migrations/` in name order and expose the `bp_tracker` schema in Supabase Data API settings.

## Tech Stack and Architecture

- **Android (`apps/android`):** Kotlin, Jetpack Compose, Material 3 (Onyx Deep Teal), Room, Coroutines/Flow, WorkManager, Ktor, Supabase-kt Auth.
- **Web App (`apps/dashboard`):** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4 (Onyx tokens), Recharts 3, Lucide icons, Supabase.
- **Shared Core:** `@bp-tracker/schema` (Zod contracts & formula-safe CSV), `@bp-tracker/analytics` (WHO/ISH classification, descriptive & clinical HBPM analytics), `packages/contract` (JSON parity test vectors), `packages/onyx` (Onyx tokens & `OnyxCore.kt`).
- **Database:** Supabase PostgreSQL (`bp_tracker` schema with Row-Level Security).

```mermaid
flowchart LR
  Android["Android App (Kotlin + Room)"] -->|Two-way Sync| Supabase["Supabase Postgres (bp_tracker schema + RLS)"]
  Supabase -->|Scoped Caregiver API| Dashboard["Next.js Caregiver Dashboard"]
  Contract["packages/contract (JSON Test Vectors)"] -.->|JUnit Parity| Android
  Contract -.->|Vitest Parity| Dashboard
```

## Development

Run all checks from the repository root:

```bash
npm run lint
npm run typecheck
npm run format:check
npm test
```

Build the signed Android release APK locally (PowerShell):

```powershell
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
Set-Location apps\android
.\gradlew.bat testDebugUnitTest assembleRelease
```

This APK signs in to the Supabase project in `local.properties`. `assembleOffline` builds the one without a database, whatever `local.properties` holds.

Run the dashboard locally:

```bash
npm run dashboard
```

Try the dashboard on an invented family, with no Supabase project (Node.js 22.18 or later):

```bash
npm run demo
```

Open http://127.0.0.1:7942/login and sign in as `nadia@example.com` with the password `demo-password`. `tanvir@example.com`, with the same password, is an account with no patients yet. `npm run demo:shots` takes a picture of every page in both themes, and `npm run demo:data` writes the same readings as backup files for the offline Android app to import.

## Security, Contributing, License & Support

- **Security:** See [SECURITY.md](SECURITY.md) for vulnerability reporting and security architecture.
- **Contributing:** See [CONTRIBUTING.md](CONTRIBUTING.md).
- **License:** [MIT](LICENSE). The Geist font in the Android app is © Vercel, under the [SIL Open Font License](apps/android/licenses/Geist-OFL.txt).
- **Support:** Open an issue in this repository for bugs or feature requests.
