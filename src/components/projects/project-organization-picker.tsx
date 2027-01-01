import { useMemo, type ReactNode } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import {
  buildOrganizationTree,
  toggleOrganizationSubtree,
  type OrganizationNode,
  type OrganizationTreeNode,
} from '@/lib/organization-hierarchy';

interface ProjectOrganizationPickerProps {
  organizations: readonly OrganizationNode[];
  selectedIds: readonly string[];
  disabled?: boolean;
  onChange: (selectedIds: string[]) => void;
}

/** Project access follows explicit organization links; checking a branch only helps fill those links. */
export function ProjectOrganizationPicker({
  organizations,
  selectedIds,
  disabled = false,
  onChange,
}: ProjectOrganizationPickerProps) {
  const tree = useMemo(() => buildOrganizationTree(organizations), [organizations]);

  const renderNodes = (nodes: OrganizationTreeNode[]): ReactNode => (
    <ul className="flex flex-col gap-[var(--sk-spacing-8)]">
      {nodes.map((node) => (
        <li key={node.id} className="flex flex-col gap-[var(--sk-spacing-8)]">
          <label className="flex items-center gap-[var(--sk-spacing-8)] text-small font-normal">
            <Checkbox
              aria-label={node.name}
              checked={selectedIds.includes(node.id)}
              disabled={disabled}
              onCheckedChange={(checked) => {
                onChange(toggleOrganizationSubtree(organizations, selectedIds, node.id, checked === true));
              }}
            />
            <span>{node.name}</span>
          </label>
          {node.children.length > 0 && (
            <div className="border-l border-divider pl-[var(--sk-spacing-24)]">
              {renderNodes(node.children)}
            </div>
          )}
        </li>
      ))}
    </ul>
  );

  if (tree.length === 0) {
    return <p className="text-small text-dark-secondary">Inga organisationer finns upplagda</p>;
  }
  return renderNodes(tree);
}
