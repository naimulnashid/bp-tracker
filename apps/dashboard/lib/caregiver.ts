/**
 * Shared types + row mapping for the caregiver console.
 * Kept free of server-only imports so both API routes and client components
 * can share these shapes.
 */
import {
  supabaseRowToMeasurement,
  type Measurement,
  type SupabaseMeasurementRow,
} from '@bp-tracker/schema';

/** A patient = one signed-in account that has recorded readings. */
export interface Patient {
  id: string;
  name: string;
  email: string | null;
  count: number;
  lastReadingAt: string | null;
}

export interface CaregiverData {
  patients: Patient[];
  /** Readings keyed by patient (user) id, newest first. */
  byPatient: Record<string, Measurement[]>;
  /** Pagination metadata when page/pageSize query parameters are supplied. */
  pagination?: {
    page: number;
    pageSize: number;
    hasMore: boolean;
  };
}

export type MeasurementRow = SupabaseMeasurementRow;

export function rowToMeasurement(row: MeasurementRow): Measurement {
  return supabaseRowToMeasurement(row);
}
