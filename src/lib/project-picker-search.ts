import { projectCostLabel, projectTimeLabel, type ProjectCostDetails } from './project-cost-type';

export interface SearchablePickerProject extends ProjectCostDetails {
  name: string;
  pob_number: string | null;
  customer?: { name: string } | null;
}

/** Only filters the already authorized catalogue; never adds project access. */
export const matchesProjectPickerSearch = (project: SearchablePickerProject, search: string, objectText?: string | null): boolean => {
  const terms = search.trim().toLocaleLowerCase('sv-SE').split(/\s+/).filter(Boolean);
  const text = [project.name, project.customer?.name, projectCostLabel(project), projectTimeLabel(project),
    objectText, project.economic_project_number, project.opex_project_number,
    project.pob_number ? `POB# ${project.pob_number}` : null,
  ].filter(Boolean).join(' ').toLocaleLowerCase('sv-SE');
  return terms.every((term) => text.includes(term));
};