import { organizationSubtreeIds, type OrganizationNode } from './organization-hierarchy';

export type ApprovalRole = 'admin' | 'approver' | 'line_manager' | 'employee';

interface ApprovalScopeInput {
  roles: readonly string[];
  /** The organization the user belongs to. */
  organizationId: string | null;
  /** Organizations explicitly assigned to the user for approval. */
  assignedOrganizationIds: readonly string[];
  /** The organization hierarchy. When given, a line manager also reaches everything below their organizations. */
  organizations?: readonly OrganizationNode[];
}

/** True when the user holds a role that uses organization-scoped approval. */
export const hasScopedApprovalRole = (roles: readonly string[]): boolean =>
  roles.includes('approver') || roles.includes('line_manager');

/**
 * Organizations a user approves time reports for.
 * Approvers: only the assigned organizations.
 * Line managers: their own organization by default, plus the assigned ones, and every organization below those.
 * Mirrors the database function direct_approval_scope.
 */
export const approvalOrganizationIds = ({
  roles,
  organizationId,
  assignedOrganizationIds,
  organizations = [],
}: ApprovalScopeInput): string[] => {
  if (!hasScopedApprovalRole(roles)) return [];
  const ids = new Set<string>(assignedOrganizationIds);
  if (!roles.includes('line_manager')) return [...ids];
  if (organizationId) ids.add(organizationId);
  for (const id of [...ids]) {
    organizationSubtreeIds(organizations, id).forEach((subId) => ids.add(subId));
  }
  return [...ids];
};
