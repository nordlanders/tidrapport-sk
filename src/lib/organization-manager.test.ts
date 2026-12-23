import { describe, expect, it } from 'vitest';
import { organizationManagerLabel } from './organization-manager';

describe('organization manager labels', () => {
  it('uses a trimmed full name when one exists', () => {
    expect(organizationManagerLabel({ id: '1', full_name: '  Anna Andersson  ', email: 'anna@example.com' })).toBe('Anna Andersson');
  });

  it('falls back to email for an empty or missing name', () => {
    expect(organizationManagerLabel({ id: '1', full_name: '   ', email: 'anna@example.com' })).toBe('anna@example.com');
    expect(organizationManagerLabel({ id: '2', full_name: null, email: 'bo@example.com' })).toBe('bo@example.com');
  });
});
