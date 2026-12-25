import { describe, expect, it } from 'vitest';
import { requiresOrganizationChoice } from './organization-choice';

describe('requiresOrganizationChoice', () => {
  it('forces a new single sign-on user without organization to choose one', () => {
    expect(requiresOrganizationChoice({ signUpProvider: 'azure', organizationId: null, requestedOrganizationId: null, roles: ['employee'] })).toBe(true);
  });

  it('asks only once: a user with an organization is let through', () => {
    expect(requiresOrganizationChoice({ signUpProvider: 'azure', organizationId: 'org-a', requestedOrganizationId: null, roles: ['employee'] })).toBe(false);
  });

  it('does not ask again while the requested organization awaits an administrator', () => {
    expect(requiresOrganizationChoice({ signUpProvider: 'azure', organizationId: null, requestedOrganizationId: 'org-a', roles: ['employee'] })).toBe(false);
  });

  it('does not ask accounts created with e-mail and password', () => {
    expect(requiresOrganizationChoice({ signUpProvider: 'email', organizationId: null, requestedOrganizationId: null, roles: ['employee'] })).toBe(false);
    expect(requiresOrganizationChoice({ signUpProvider: undefined, organizationId: null, requestedOrganizationId: null, roles: ['employee'] })).toBe(false);
  });

  it('leaves a line manager without organization to an administrator', () => {
    expect(requiresOrganizationChoice({ signUpProvider: 'azure', organizationId: null, requestedOrganizationId: null, roles: ['line_manager'] })).toBe(false);
  });
});
