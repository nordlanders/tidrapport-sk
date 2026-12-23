import { describe, expect, it } from 'vitest';
import {
  buildOrganizationTree,
  indentedOrganizationName,
  organizationOptions,
  organizationSubtreeIds,
  selectableParentOptions,
  type OrganizationNode,
} from './organization-hierarchy';

const organizations: OrganizationNode[] = [
  { id: 'drift', name: 'Drift', parentId: 'prod' },
  { id: 'prod', name: 'Produktion', parentId: 'digit' },
  { id: 'digit', name: 'DigIT', parentId: null },
  { id: 'desk', name: 'Servicedesk', parentId: 'prod' },
  { id: 'hr', name: 'HR', parentId: null },
];

describe('organization hierarchy', () => {
  it('reaches every level below an organization, and the organization itself', () => {
    expect([...organizationSubtreeIds(organizations, 'digit')].sort()).toEqual(['desk', 'digit', 'drift', 'prod']);
    expect([...organizationSubtreeIds(organizations, 'drift')]).toEqual(['drift']);
  });

  it('never reaches upwards or sideways', () => {
    const scope = organizationSubtreeIds(organizations, 'prod');
    expect(scope.has('digit')).toBe(false);
    expect(scope.has('hr')).toBe(false);
  });

  it('builds a tree sorted by name', () => {
    const tree = buildOrganizationTree(organizations);
    expect(tree.map((node) => node.name)).toEqual(['DigIT', 'HR']);
    expect(tree[0].children[0].children.map((node) => node.name)).toEqual(['Drift', 'Servicedesk']);
  });

  it('labels options with their full path', () => {
    expect(organizationOptions(organizations).map((option) => option.label)).toEqual([
      'DigIT',
      'DigIT › Produktion',
      'DigIT › Produktion › Drift',
      'DigIT › Produktion › Servicedesk',
      'HR',
    ]);
  });

  it('does not offer an organization or its sub-organizations as its own parent', () => {
    expect(selectableParentOptions(organizations, 'prod').map((option) => option.id)).toEqual(['digit', 'hr']);
    expect(selectableParentOptions(organizations, null)).toHaveLength(5);
  });

  it('still shows organizations caught in a loop or with a missing parent', () => {
    const broken: OrganizationNode[] = [
      { id: 'a', name: 'A', parentId: 'b' },
      { id: 'b', name: 'B', parentId: 'a' },
      { id: 'c', name: 'C', parentId: 'gone' },
    ];
    expect(organizationOptions(broken).map((option) => option.id).sort()).toEqual(['a', 'b', 'c']);
  });

  it('indents a name one step per level', () => {
    const [top, second, third] = organizationOptions(organizations);
    expect(indentedOrganizationName(top)).toBe('DigIT');
    expect(indentedOrganizationName(second)).toBe('\u2003Produktion');
    expect(indentedOrganizationName(third)).toBe('\u2003\u2003Drift');
  });
});
