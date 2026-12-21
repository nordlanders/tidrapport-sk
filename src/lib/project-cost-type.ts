export interface ProjectCostDetails {
  is_capex: boolean;
  economic_project_number: string | null;
  opex_project_number?: string | null;
}

export const projectNumberFieldState = (opexNumber: string, capexNumber: string) => ({
  opexDisabled: Boolean(capexNumber.trim()),
  capexDisabled: Boolean(opexNumber.trim()),
});

export const projectCostLabel = (project: ProjectCostDetails | null | undefined): string | null => {
  if (project?.is_capex) return `CAPEX${project.economic_project_number ? ` ${project.economic_project_number}` : ''}`;
  if (project?.opex_project_number) return `OPEX ${project.opex_project_number}`;
  return null;
};

export const validateProjectCost = (project: ProjectCostDetails): string | null => {
  const opex = project.opex_project_number?.trim();
  const economic = project.economic_project_number?.trim();
  if (opex && (project.is_capex || economic)) return 'OPEX och CAPEX kräver två olika projekt. Ta bort det andra projektnumret eller skapa ett separat projekt.';
  if (opex && !/^1[0-9]{4}$/.test(opex)) return 'OPEX-projektnumret måste vara fem siffror och börja på 1.';
  if (economic && project.is_capex && !/^9[0-9]{4}$/.test(economic)) return 'CAPEX-projektnumret måste vara fem siffror och börja på 9.';
  return null;
};