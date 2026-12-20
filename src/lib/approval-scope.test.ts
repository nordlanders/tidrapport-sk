import { describe, expect, it } from 'vitest';
import { approvalOrganizationIds, hasScopedApprovalRole } from './approval-scope';

describe('approvalOrganizationIds', () => {
  it('gives a line manager their own organization by default', () => {
    expect(
      approvalOrganizationIds({ roles: ['line_manager'], organizationId: 'org-a', assignedOrganizationIds: [] }),
    ).toEqual(['org-a']);
  });

  it('adds assigned organizations on top of the line manager default', () => {
    expect(
      approvalOrganizationIds({
        roles: ['line_manager'],
        organizationId: 'org-a',
        assignedOrganizationIds: ['org-b', 'org-a'],
      }).sort(),
    ).toEqual(['org-a', 'org-b']);
  });

  it('gives an approver only the assigned organizations', () => {
    expect(
      approvalOrganizationIds({ roles: ['approver'], organizationId: 'org-a', assignedOrganizationIds: ['org-b'] }),
    ).toEqual(['org-b']);
  });

  it('gives a line manager without organization only the assigned ones', () => {
    expect(
      approvalOrganizationIds({ roles: ['line_manager'], organizationId: null, assignedOrganizationIds: ['org-b'] }),
    ).toEqual(['org-b']);
  });

  it('gives an employee no organizations', () => {
    expect(
      approvalOrganizationIds({ roles: ['employee'], organizationId: 'org-a', assignedOrganizationIds: ['org-b'] }),
    ).toEqual([]);
    expect(hasScopedApprovalRole(['employee'])).toBe(false);
  });
});
