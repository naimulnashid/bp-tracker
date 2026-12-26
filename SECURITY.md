# Security Policy

## Scope

BP Tracker stores personal blood pressure, pulse, medication, and symptom logs. Security covers:

- Local Android storage and authentication session handling
- Supabase PostgreSQL Row-Level Security (RLS) and caregiver access grants
- Next.js caregiver dashboard API routes and HTTP response headers
- Backup import and export handling (JSON and CSV)

## Data Handling Summary

- **Local storage:** Readings live locally on the Android device for offline use. In the native Kotlin rewrite, auth tokens are stored using Android Keystore-backed encryption and automatic cloud device backups of sensitive files are disabled.
- **Published APK:** The APK on GitHub has no database address and no internet permission, so its readings never leave the phone unless you export them.
- **Cloud storage:** In an app built with your own Supabase project, readings sync to Supabase PostgreSQL over TLS. Each patient owns their own rows under RLS; caregivers can only view data for patients who explicitly invited them and whose invite they accepted. The patient and address of an invite cannot be changed after it is created.
- **Secrets:** No `.env*`, `local.properties`, signing keystores, or personal medical exports are committed to version control.

## Reporting a Vulnerability

If you discover a security or privacy issue, please open a private security advisory or report it directly to the repository owner rather than posting sensitive details publicly.
