import { describe, expect, it } from 'vitest';
import {
  buildPatientSlugs,
  parseDashboardPathname,
  patientPath,
  resolvePatientBySegment,
  sanitizeNextPath,
  slugifyPatientName,
} from '../routes';

describe('patient-scoped dashboard routes', () => {
  it('slugifies patient display names cleanly and resolves duplicate names deterministically', () => {
    expect(slugifyPatientName('Abdul Karim')).toBe('abdul-karim');
    expect(slugifyPatientName('  Dr. Fatima  Begum! ')).toBe('dr-fatima-begum');

    const patients = [
      { id: '11111111-aaaa-bbbb-cccc-000000000001', name: 'Abdul Karim' },
      { id: '22222222-aaaa-bbbb-cccc-000000000002', name: 'Rahman' },
      { id: '33333333-aaaa-bbbb-cccc-000000000003', name: 'Rahman' },
      { id: '44444444-aaaa-bbbb-cccc-000000000004', name: '' },
    ];
    const slugs = buildPatientSlugs(patients);
    expect(slugs[patients[0]!.id]).toBe('abdul-karim');
    expect(slugs[patients[1]!.id]).toBe('rahman-222222');
    expect(slugs[patients[2]!.id]).toBe('rahman-333333');
    expect(slugs[patients[3]!.id]).toBe('patient-44444444');

    // Resolves by slug (case-insensitive) AND by legacy UUID.
    expect(resolvePatientBySegment(patients, 'abdul-karim', slugs)?.id).toBe(patients[0]!.id);
    expect(resolvePatientBySegment(patients, 'ABDUL-KARIM', slugs)?.id).toBe(patients[0]!.id);
    expect(resolvePatientBySegment(patients, 'rahman-333333', slugs)?.id).toBe(patients[2]!.id);
    expect(resolvePatientBySegment(patients, patients[1]!.id, slugs)?.id).toBe(patients[1]!.id);
    expect(resolvePatientBySegment(patients, 'someone-else', slugs)).toBeNull();
  });

  it('builds encoded patient paths for overview and sections', () => {
    expect(patientPath('abdul-karim')).toBe('/dashboard/abdul-karim');
    expect(patientPath('abdul-karim', null)).toBe('/dashboard/abdul-karim');
    expect(patientPath('abdul-karim', 'analysis')).toBe('/dashboard/abdul-karim/analysis');
    expect(patientPath('abdul-karim', 'measurements')).toBe('/dashboard/abdul-karim/measurements');
  });

  it('parses public, index, patient overview, and patient section pathnames', () => {
    expect(parseDashboardPathname('/')).toEqual({
      isDashboard: false,
      patientSegment: null,
      section: null,
    });
    expect(parseDashboardPathname('/login')).toEqual({
      isDashboard: false,
      patientSegment: null,
      section: null,
    });
    expect(parseDashboardPathname('/dashboard')).toEqual({
      isDashboard: true,
      patientSegment: null,
      section: null,
    });
    expect(parseDashboardPathname('/dashboard/abdul-karim')).toEqual({
      isDashboard: true,
      patientSegment: 'abdul-karim',
      section: null,
    });
    expect(parseDashboardPathname('/dashboard/abdul-karim/reports')).toEqual({
      isDashboard: true,
      patientSegment: 'abdul-karim',
      section: 'reports',
    });
    expect(parseDashboardPathname('/dashboard/abdul-karim/unknown')).toEqual({
      isDashboard: true,
      patientSegment: 'abdul-karim',
      section: null,
    });
  });

  it('sanitizes post-login next paths and rejects open redirects', () => {
    expect(sanitizeNextPath(null)).toBe('/dashboard');
    expect(sanitizeNextPath('/dashboard/abdul-karim/charts')).toBe('/dashboard/abdul-karim/charts');
    expect(sanitizeNextPath('/dashboard/abdul-karim/calendar?date=2026-12-20')).toBe(
      '/dashboard/abdul-karim/calendar?date=2026-12-20',
    );
    expect(sanitizeNextPath('//evil.example/dashboard')).toBe('/dashboard');
    expect(sanitizeNextPath('https://evil.example/dashboard')).toBe('/dashboard');
    expect(sanitizeNextPath('/dashboard\\evil')).toBe('/dashboard');
    expect(sanitizeNextPath('/login')).toBe('/dashboard');
  });
});
