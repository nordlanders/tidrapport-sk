// Display helpers for the organization hierarchy.
// The database function organization_in_subtree decides access; this module mirrors it for display only.

export interface OrganizationNode {
  id: string;
  name: string;
  parentId: string | null;
}

export type OrganizationTreeNode<T extends OrganizationNode = OrganizationNode> = T & {
  children: OrganizationTreeNode<T>[];
};

export interface OrganizationOption {
  id: string;
  name: string;
  /** Full path from the top level, for example "DigIT › Produktion". */
  label: string;
  depth: number;
}

const PATH_SEPARATOR = ' › ';
const byName = (a: OrganizationNode, b: OrganizationNode): number => a.name.localeCompare(b.name, 'sv');

/** Builds the tree, sorted by name. An organization whose parent is missing or part of a loop is shown at the top level. */
export function buildOrganizationTree<T extends OrganizationNode>(organizations: readonly T[]): OrganizationTreeNode<T>[] {
  const known = new Set(organizations.map((organization) => organization.id));
  const childrenOf = new Map<string, T[]>();
  for (const organization of organizations) {
    if (!organization.parentId || !known.has(organization.parentId)) continue;
    childrenOf.set(organization.parentId, [...(childrenOf.get(organization.parentId) ?? []), organization]);
  }
  const visited = new Set<string>();
  const toNode = (organization: T): OrganizationTreeNode<T> => {
    visited.add(organization.id);
    const children = (childrenOf.get(organization.id) ?? [])
      .filter((child) => !visited.has(child.id))
      .sort(byName)
      .map(toNode);
    return { ...organization, children };
  };
  const roots: OrganizationTreeNode<T>[] = organizations
    .filter((organization) => !organization.parentId || !known.has(organization.parentId))
    .sort(byName)
    .map(toNode);
  const stranded = [...organizations].sort(byName).filter((organization) => !visited.has(organization.id));
  for (const organization of stranded) {
    if (!visited.has(organization.id)) roots.push(toNode(organization));
  }
  return roots;
}

/** The organization itself and everything below it. */
export function organizationSubtreeIds(organizations: readonly OrganizationNode[], rootId: string): Set<string> {
  const ids = new Set<string>([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const organization of organizations) {
      if (organization.parentId && ids.has(organization.parentId) && !ids.has(organization.id)) {
        ids.add(organization.id);
        grew = true;
      }
    }
  }
  return ids;
}

/** Adds or removes an organization and every organization below it, leaving other selections unchanged. */
export function toggleOrganizationSubtree(
  organizations: readonly OrganizationNode[],
  selectedIds: readonly string[],
  organizationId: string,
  selected: boolean,
): string[] {
  const next = new Set(selectedIds);
  const subtree = organizationSubtreeIds(organizations, organizationId);
  for (const id of subtree) {
    if (selected) next.add(id);
    else next.delete(id);
  }
  return [...next];
}

/** Every organization in tree order, labelled with its full path. */
export function organizationOptions(organizations: readonly OrganizationNode[]): OrganizationOption[] {
  const options: OrganizationOption[] = [];
  const visit = (node: OrganizationTreeNode, prefix: string, depth: number): void => {
    const label = prefix ? `${prefix}${PATH_SEPARATOR}${node.name}` : node.name;
    options.push({ id: node.id, name: node.name, label, depth });
    node.children.forEach((child) => visit(child, label, depth + 1));
  };
  buildOrganizationTree(organizations).forEach((root) => visit(root, '', 0));
  return options;
}

/** Organizations that may be chosen as parent: never the organization itself or anything below it. */
export function selectableParentOptions(
  organizations: readonly OrganizationNode[],
  organizationId: string | null,
): OrganizationOption[] {
  const options = organizationOptions(organizations);
  if (!organizationId) return options;
  const blocked = organizationSubtreeIds(organizations, organizationId);
  return options.filter((option) => !blocked.has(option.id));
}

/** The name indented by its level, with a branch marker on every sub-organization. */
export const indentedOrganizationName = (option: OrganizationOption): string =>
  `${'\u00a0\u00a0'.repeat(option.depth)}${option.depth > 0 ? '↳ ' : ''}${option.name}`;

/** A compact but explicit hierarchy label for organization choices. */
export const organizationChoiceLabel = (option: OrganizationOption): string =>
  `${indentedOrganizationName(option)} · Nivå ${option.depth + 1}`;
