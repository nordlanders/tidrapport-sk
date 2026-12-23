interface OrganizationChoiceInput {
  /** The sign-in method the account was created with, from the session's app metadata. */
  signUpProvider: string | undefined;
  organizationId: string | null;
  roles: readonly string[];
}

/**
 * True when a user who was created through single sign-on still has to pick their organization.
 * Mirrors the database trigger prevent_self_org_change, which allows that choice exactly once
 * and never for line managers (their organization decides whose time they may approve).
 */
export const requiresOrganizationChoice = ({ signUpProvider, organizationId, roles }: OrganizationChoiceInput): boolean =>
  !organizationId
  && Boolean(signUpProvider)
  && signUpProvider !== 'email'
  && !roles.includes('line_manager');
