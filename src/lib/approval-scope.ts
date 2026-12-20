export type ApprovalRole = 'admin' | 'approver' | 'line_manager' | 'employee';

interface ApprovalScopeInput {
  roles: readonly string[];
  /** The organization the user belongs to. */
  organizationId: string | null;
  /** Organizations explicitly assigned to the user for approval. */
  assignedOrganizationIds: readonly string[];
}

/** True when the user holds a role that uses organization-scoped approval. */
export const hasScopedApprovalRole = (roles: readonly string[]): boolean =>
  roles.includes('approver') || roles.includes('line_manager');

/**
 * Organizations a user approves time reports for.
 * Approvers: only the assigned organizations.
 * Line managers: their own organization by default, plus the assigned ones.
 * Mirrors the database function approver_can_access_user.
 */
export const approvalOrganizationIds = ({
  roles,
  organizationId,
  assignedOrganizationIds,
}: ApprovalScopeInput): string[] => {
  if (!hasScopedApprovalRole(roles)) return [];
  const ids = new Set<string>(assignedOrganizationIds);
  if (roles.includes('line_manager') && organizationId) ids.add(organizationId);
  return [...ids];
};
