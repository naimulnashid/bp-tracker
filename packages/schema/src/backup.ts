import { z } from 'zod';
import { MeasurementSchema } from './measurement';

/**
 * Versioned envelope for JSON backup / export / import.
 *
 * The `schemaVersion` lets future app versions migrate older exports safely,
 * and is the same shape a cloud sync payload will use — keeping manual
 * import/export and eventual Supabase sync interchangeable.
 */
export const BACKUP_SCHEMA_VERSION = 1 as const;

export const BackupFileSchema = z.object({
  schemaVersion: z.literal(BACKUP_SCHEMA_VERSION),
  exportedAt: z.string().datetime({ offset: true }),
  appVersion: z.string(),
  measurements: z.array(MeasurementSchema),
});
export type BackupFile = z.infer<typeof BackupFileSchema>;
