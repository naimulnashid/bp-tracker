/**
 * Client-side manual patient priority ordering for the Caregiver Dashboard.
 *
 * Lets a caregiver pin their most critical patient first and arrange the rest
 * in any order. Saved per signed-in caregiver in `localStorage` so opening
 * `/dashboard` immediately lands on the #1 patient.
 */

export interface OrderablePatient {
  id: string;
  name: string;
}

const STORAGE_PREFIX = 'bp-tracker:patient-order:v1:';

export function patientOrderStorageKey(userId: string | null): string {
  return `${STORAGE_PREFIX}${userId ?? 'default'}`;
}

function compareAlphabetical(a: OrderablePatient, b: OrderablePatient): number {
  return a.name.localeCompare(b.name);
}

/**
 * Applies a saved list of patient IDs to `patients`.
 * - Patients present in `savedOrder` appear first in that exact order.
 * - Any newly granted patients not yet in `savedOrder` follow alphabetically.
 * - Unknown/revoked IDs in `savedOrder` are silently ignored.
 */
export function applyPatientOrder<T extends OrderablePatient>(
  patients: readonly T[],
  savedOrder: readonly string[],
): T[] {
  if (savedOrder.length === 0) {
    return [...patients].sort(compareAlphabetical);
  }

  const rank = new Map<string, number>();
  for (const id of savedOrder) {
    if (!rank.has(id)) {
      rank.set(id, rank.size);
    }
  }

  return [...patients].sort((a, b) => {
    const rankA = rank.get(a.id);
    const rankB = rank.get(b.id);
    if (rankA !== undefined && rankB !== undefined) return rankA - rankB;
    if (rankA !== undefined) return -1;
    if (rankB !== undefined) return 1;
    return compareAlphabetical(a, b);
  });
}

/** Moves `patientId` one slot up or down in `currentIds`. */
export function movePatientInOrder(
  currentIds: readonly string[],
  patientId: string,
  direction: 'up' | 'down',
): string[] {
  const index = currentIds.indexOf(patientId);
  if (index === -1) return [...currentIds];

  const target = direction === 'up' ? index - 1 : index + 1;
  if (target < 0 || target >= currentIds.length) return [...currentIds];

  const next = [...currentIds];
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved!);
  return next;
}

/** Moves `patientId` to index 0 while preserving the relative order of all other IDs. */
export function pinPatientFirst(currentIds: readonly string[], patientId: string): string[] {
  const index = currentIds.indexOf(patientId);
  if (index <= 0) return [...currentIds];

  const next = [...currentIds];
  const [pinned] = next.splice(index, 1);
  next.unshift(pinned!);
  return next;
}

/** True when `savedOrder` produces a different order than the default A-Z sort. */
export function hasCustomPatientOrder(
  patients: readonly OrderablePatient[],
  savedOrder: readonly string[],
): boolean {
  if (patients.length < 2 || savedOrder.length === 0) return false;
  const alphabetical = [...patients].sort(compareAlphabetical);
  const ordered = applyPatientOrder(patients, savedOrder);
  return ordered.some((p, i) => p.id !== alphabetical[i]?.id);
}

export function loadPatientOrder(userId: string | null): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(patientOrderStorageKey(userId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0);
  } catch {
    return [];
  }
}

export function savePatientOrder(userId: string | null, order: readonly string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(patientOrderStorageKey(userId), JSON.stringify(order));
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

export function clearPatientOrder(userId: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(patientOrderStorageKey(userId));
  } catch {
    // Ignore storage errors.
  }
}
