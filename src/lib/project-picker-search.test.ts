import { describe, expect, it } from 'vitest';
import { matchesProjectPickerSearch, type SearchablePickerProject } from './project-picker-search';

const project: SearchablePickerProject = {
  name: 'Digital arbetsplats', is_capex: false, economic_project_number: null,
  opex_project_number: '12345', pob_number: '7654321', customer: { name: 'Kommunen' },
};

describe('project picker search', () => {
  it('finds object-linked projects by type and object number', () => {
    const linked = { ...project, opex_project_number: null, linked_entity_type: 'service', object_number: '0123456' };
    expect(matchesProjectPickerSearch(linked, 'Tjänst 0123456')).toBe(true);
    expect(matchesProjectPickerSearch(linked, '23456')).toBe(true);
    expect(matchesProjectPickerSearch(linked, '9999999')).toBe(false);
  });
  it('finds an object by its CI number', () => {
    expect(matchesProjectPickerSearch(project, 'ci-42', 'CI-nummer CI-42')).toBe(true);
    expect(matchesProjectPickerSearch(project, 'ci-42')).toBe(false);
  });
  it('matches full and partial OPEX numbers', () => {
    expect(matchesProjectPickerSearch(project, '12345')).toBe(true);
    expect(matchesProjectPickerSearch(project, '234')).toBe(true);
    expect(matchesProjectPickerSearch(project, ' OPEX 12345 ')).toBe(true);
    expect(matchesProjectPickerSearch(project, '99999')).toBe(false);
  });
  it('matches CAPEX numbers', () => {
    const capex = { ...project, opex_project_number: null, is_capex: true, economic_project_number: '92345' };
    expect(matchesProjectPickerSearch(capex, 'CAPEX 92345')).toBe(true);
    expect(matchesProjectPickerSearch(capex, '923')).toBe(true);
    expect(matchesProjectPickerSearch(capex, '12345')).toBe(false);
  });
  it('finds the employee-facing project number and investment terminology', () => {
    const capex = { ...project, opex_project_number: null, is_capex: true, economic_project_number: '92345' };
    expect(matchesProjectPickerSearch(project, 'Projektnummer 12345')).toBe(true);
    expect(matchesProjectPickerSearch(capex, 'Projektnummer 92345 investering')).toBe(true);
    expect(matchesProjectPickerSearch(project, 'investering')).toBe(false);
  });
  it('matches full and partial POB numbers with optional label', () => {
    expect(matchesProjectPickerSearch(project, '7654321')).toBe(true);
    expect(matchesProjectPickerSearch(project, '5432')).toBe(true);
    expect(matchesProjectPickerSearch(project, 'POB# 7654321')).toBe(true);
    expect(matchesProjectPickerSearch({ ...project, pob_number: null }, '7654321')).toBe(false);
  });
  it('retains name and customer search and accepts an empty search', () => {
    expect(matchesProjectPickerSearch(project, 'DIGITAL')).toBe(true);
    expect(matchesProjectPickerSearch(project, 'kommunen')).toBe(true);
    expect(matchesProjectPickerSearch(project, '  ')).toBe(true);
    expect(matchesProjectPickerSearch(project, 'okänt')).toBe(false);
  });
});