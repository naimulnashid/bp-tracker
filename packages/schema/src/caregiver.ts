import { z } from 'zod';

/**
 * Caregiver access model (cloud-only). A grant row means "this caregiver may
 * see this patient's readings". Patients create grants from the mobile app
 * (status `pending`); the invited caregiver accepts from the dashboard
 * (`accepted`). Removing access sets `revoked` or deletes the row.
 *
 * These types mirror the Supabase `caregiver_grants` table. Grants are never
 * stored in local SQLite — they only exist in the cloud.
 */

/** Longest caregiver email we accept (defensive; matches typical limits). */
const CAREGIVER_EMAIL_MAX = 254;

/**
 * The single source of truth for validating a caregiver's email. Trims
 * surrounding whitespace and lower-cases so matching is case-insensitive and
 * stable (Google emails are stable). Used by the mobile "Add caregiver" form
 * and anywhere an invited address is parsed.
 */
export const CaregiverEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Enter an email address')
  .max(CAREGIVER_EMAIL_MAX, 'That email is too long')
  .email('Enter a valid email address');

export type GrantStatus = 'pending' | 'accepted' | 'revoked';

/** A row in the Supabase `caregiver_grants` table (canonical shape). */
export interface CaregiverGrant {
  id: string;
  /** The patient (auth.users id) granting access. */
  patientId: string;
  /** Lower-cased, trimmed email of the invited caregiver. */
  caregiverEmail: string;
  /** The caregiver's auth id, filled in when they accept (null while pending). */
  caregiverUserId: string | null;
  status: GrantStatus;
  createdAt: string;
  /** ISO timestamp the invite was accepted (null while pending). */
  acceptedAt: string | null;
}

/**
 * A pending invite as shown to a caregiver in the dashboard: the grant id to
 * accept, plus the inviting patient's display name/email (resolved server-side,
 * since a caregiver cannot read `auth.users` directly).
 */
export interface CaregiverInvite {
  grantId: string;
  patientId: string;
  patientName: string;
  patientEmail: string | null;
  createdAt: string;
}
