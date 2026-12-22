import { describe, expect, it } from 'vitest';
import {
  applyPatientOrder,
  hasCustomPatientOrder,
  movePatientInOrder,
  patientOrderStorageKey,
  pinPatientFirst,
  type OrderablePatient,
} from '../patient-order';

const PATIENTS: OrderablePatient[] = [
  { id: 'p-a', name: 'Abdul Karim' },
  { id: 'p-b', name: 'Begum Fatima' },
  { id: 'p-c', name: 'Kamal Hasan' },
];

describe('applyPatientOrder', () => {
  it('defaults to alphabetical order when savedOrder is empty', () => {
    const reversed = [...PATIENTS].reverse();
    expect(applyPatientOrder(reversed, []).map((p) => p.id)).toEqual(['p-a', 'p-b', 'p-c']);
  });

  it('orders patients according to savedOrder and ignores unknown IDs', () => {
    const ordered = applyPatientOrder(PATIENTS, ['p-revoked', 'p-c', 'p-a', 'p-b']);
    expect(ordered.map((p) => p.id)).toEqual(['p-c', 'p-a', 'p-b']);
  });

  it('places newly added patients after saved ones in alphabetical order', () => {
    const withNew: OrderablePatient[] = [
      ...PATIENTS,
      { id: 'p-z', name: 'Zakia Sultana' },
      { id: 'p-d', name: 'Dilara Begum' },
    ];
    const ordered = applyPatientOrder(withNew, ['p-c']);
    expect(ordered.map((p) => p.id)).toEqual(['p-c', 'p-a', 'p-b', 'p-d', 'p-z']);
  });

  it('deduplicates repeated IDs in savedOrder', () => {
    const ordered = applyPatientOrder(PATIENTS, ['p-b', 'p-b', 'p-a']);
    expect(ordered.map((p) => p.id)).toEqual(['p-b', 'p-a', 'p-c']);
  });
});

describe('movePatientInOrder', () => {
  it('moves a patient up or down by one slot', () => {
    expect(movePatientInOrder(['p-a', 'p-b', 'p-c'], 'p-b', 'up')).toEqual(['p-b', 'p-a', 'p-c']);
    expect(movePatientInOrder(['p-a', 'p-b', 'p-c'], 'p-b', 'down')).toEqual(['p-a', 'p-c', 'p-b']);
  });

  it('returns an unchanged copy when moving past list bounds or for unknown IDs', () => {
    expect(movePatientInOrder(['p-a', 'p-b'], 'p-a', 'up')).toEqual(['p-a', 'p-b']);
    expect(movePatientInOrder(['p-a', 'p-b'], 'p-b', 'down')).toEqual(['p-a', 'p-b']);
    expect(movePatientInOrder(['p-a', 'p-b'], 'p-missing', 'up')).toEqual(['p-a', 'p-b']);
  });
});

describe('pinPatientFirst', () => {
  it('moves the target patient to index 0 while preserving other relative positions', () => {
    expect(pinPatientFirst(['p-a', 'p-b', 'p-c'], 'p-c')).toEqual(['p-c', 'p-a', 'p-b']);
    expect(pinPatientFirst(['p-a', 'p-b', 'p-c'], 'p-b')).toEqual(['p-b', 'p-a', 'p-c']);
  });

  it('is a no-op if the patient is already first or missing', () => {
    expect(pinPatientFirst(['p-a', 'p-b'], 'p-a')).toEqual(['p-a', 'p-b']);
    expect(pinPatientFirst(['p-a', 'p-b'], 'p-x')).toEqual(['p-a', 'p-b']);
  });
});

describe('hasCustomPatientOrder', () => {
  it('returns false when order matches alphabetical or fewer than 2 patients exist', () => {
    expect(hasCustomPatientOrder(PATIENTS, [])).toBe(false);
    expect(hasCustomPatientOrder(PATIENTS, ['p-a', 'p-b', 'p-c'])).toBe(false);
    expect(hasCustomPatientOrder([PATIENTS[0]!], ['p-a'])).toBe(false);
  });

  it('returns true when order differs from alphabetical', () => {
    expect(hasCustomPatientOrder(PATIENTS, ['p-c', 'p-a', 'p-b'])).toBe(true);
  });
});

describe('patientOrderStorageKey', () => {
  it('scopes storage keys by caregiver user ID', () => {
    expect(patientOrderStorageKey('user-1')).not.toBe(patientOrderStorageKey('user-2'));
    expect(patientOrderStorageKey(null)).toContain('default');
  });
});
