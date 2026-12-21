import type { Measurement } from './measurement';

/**
 * Sync bookkeeping kept OUT of the canonical Measurement so the medical record
 * stays clean. The repository/database layer stores these columns alongside
 * each row; the future Supabase sync engine reads them without any model change.
 */
export type SyncStatus = 'pending' | 'synced' | 'failed';

export interface SyncMeta {
  /** Primary key on the remote backend once synced (null while local-only). */
  remoteId: string | null;
  /** Local sync state relative to the backend. */
  syncStatus: SyncStatus;
  /** Soft-delete marker (ISO string) so deletions can propagate to the cloud. */
  deletedAt: string | null;
}

/** A Measurement as stored by the local repository, including sync metadata. */
export type SyncableMeasurement = Measurement & SyncMeta;

export const DEFAULT_SYNC_META: SyncMeta = {
  remoteId: null,
  syncStatus: 'pending',
  deletedAt: null,
};
