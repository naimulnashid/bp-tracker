import { describe, expect, it } from 'vitest';
import { patientIdsFromGrants } from '../caregiver';

describe('patientIdsFromGrants', () => {
  it('returns unique patient ids', () => {
    const ids = patientIdsFromGrants([
      { patient_id: 'a', status: 'accepted' },
      { patient_id: 'b', status: 'accepted' },
      { patient_id: 'a', status: 'accepted' },
    ]);
    expect(ids.sort()).toEqual(['a', 'b']);
  });

  it('returns an empty array for no grants', () => {
    expect(patientIdsFromGrants([])).toEqual([]);
  });
});
