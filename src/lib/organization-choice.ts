interface OrganizationChoiceInput {
  /** The sign-in method the account was created with, from the session's app metadata. */
  signUpProvider: string | undefined;
  organizationId: string | null;
  /** The organization the user already asked for; an administrator has not confirmed it yet. */
  requestedOrganizationId: string | null;
  roles: readonly string[];
}

/**
 * True when a user who was created through single sign-on still has to say which organization they belong to.
 * Mirrors the database trigger guard_organization_request, which accepts that request exactly once
 * and never for line managers. The request grants nothing: only an administrator sets the organization.
 */
export const requiresOrganizationChoice = ({ signUpProvider, organizationId, requestedOrganizationId, roles }: OrganizationChoiceInput): boolean =>
  !organizationId
  && !requestedOrganizationId
  && Boolean(signUpProvider)
  && signUpProvider !== 'email'
  && !roles.includes('line_manager');
