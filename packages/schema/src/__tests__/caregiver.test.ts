import { describe, expect, it } from 'vitest';
import { CaregiverEmailSchema } from '../caregiver';

describe('CaregiverEmailSchema', () => {
  it('trims and lower-cases a valid email', () => {
    expect(CaregiverEmailSchema.parse('  Care.Giver@Example.COM ')).toBe('care.giver@example.com');
  });

  it('accepts a plain valid email unchanged', () => {
    expect(CaregiverEmailSchema.parse('a@b.co')).toBe('a@b.co');
  });

  it('rejects an empty string', () => {
    expect(CaregiverEmailSchema.safeParse('   ').success).toBe(false);
  });

  it('rejects a malformed email', () => {
    expect(CaregiverEmailSchema.safeParse('not-an-email').success).toBe(false);
    expect(CaregiverEmailSchema.safeParse('missing@domain').success).toBe(false);
  });

  it('rejects an over-long email', () => {
    const tooLong = `${'a'.repeat(250)}@ex.com`;
    expect(CaregiverEmailSchema.safeParse(tooLong).success).toBe(false);
  });
});
