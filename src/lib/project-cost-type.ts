export interface ProjectCostDetails {
  is_capex: boolean;
  economic_project_number: string | null;
  opex_project_number?: string | null;
  linked_entity_type?: string | null;
  object_number?: string | null;
}

export const LINKED_ENTITY_LABELS: Record<string, string> = {
  system: 'System', service: 'Tjänst', object: 'System, tjänst eller objekt',
};

export const projectNumberFieldState = (opexNumber: string, capexNumber: string, linkedEntityType?: string | null) => ({
  opexDisabled: Boolean(linkedEntityType || capexNumber.trim()),
  capexDisabled: Boolean(linkedEntityType || opexNumber.trim()),
});

export const projectCostLabel = (project: ProjectCostDetails | null | undefined): string | null => {
  if (project?.linked_entity_type) return `${LINKED_ENTITY_LABELS[project.linked_entity_type] ?? 'Objekt'} ${project.object_number ?? ''}`.trim();
  if (project?.is_capex) return `CAPEX${project.economic_project_number ? ` ${project.economic_project_number}` : ''}`;
  if (project?.opex_project_number) return `OPEX ${project.opex_project_number}`;
  return null;
};

/** Employee-facing terminology; administrative classification stays unchanged. */
export const projectTimeLabel = (project: ProjectCostDetails | null | undefined): string | null => {
  if (project?.linked_entity_type) return project.linked_entity_type === 'object' ? `Objektnummer ${project.object_number ?? ''}`.trim() : projectCostLabel(project);
  if (project?.is_capex) return `Projektnummer${project.economic_project_number ? ` ${project.economic_project_number}` : ''} – investering`;
  if (project?.opex_project_number) return `Projektnummer ${project.opex_project_number}`;
  return null;
};

/** Project number shown in the time-reporting project information, including legacy numbers. */
export const projectHoverNumberLabel = (project: ProjectCostDetails | null | undefined): string | null => {
  const timeLabel = projectTimeLabel(project);
  if (timeLabel) return timeLabel;
  return project?.economic_project_number ? `Projektnummer ${project.economic_project_number}` : null;
};

export const validateProjectCost = (project: ProjectCostDetails): string | null => {
  const opex = project.opex_project_number?.trim();
  const economic = project.economic_project_number?.trim();
  if (project.linked_entity_type) {
    if (!Object.prototype.hasOwnProperty.call(LINKED_ENTITY_LABELS, project.linked_entity_type)) return 'Välj system, tjänst eller objekt.';
    if (opex || economic || project.is_capex) return 'Projekt kopplade till system, tjänst eller objekt kan inte ha OPEX- eller CAPEX-projektnummer.';
    if (!/^[0-9]{7}$/.test(project.object_number ?? '')) return 'Objektnumret måste bestå av exakt sju siffror.';
  } else if (project.object_number) return 'Välj system, tjänst eller objekt för att ange objektnummer.';
  if (opex && (project.is_capex || economic)) return 'OPEX och CAPEX kräver två olika projekt. Ta bort det andra projektnumret eller skapa ett separat projekt.';
  if (opex && !/^1[0-9]{4}$/.test(opex)) return 'OPEX-projektnumret måste vara fem siffror och börja på 1.';
  if (economic && project.is_capex && !/^9[0-9]{4}$/.test(economic)) return 'CAPEX-projektnumret måste vara fem siffror och börja på 9.';
  return null;
};