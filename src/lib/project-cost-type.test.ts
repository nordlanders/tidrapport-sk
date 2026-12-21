import { describe, expect, it } from 'vitest';
import { projectCostLabel, projectNumberFieldState, validateProjectCost } from './project-cost-type';
const base = { is_capex: false, economic_project_number: null, opex_project_number: null };
describe('project cost type', () => {
  it('locks CAPEX as soon as OPEX contains a digit', () => {
    expect(projectNumberFieldState('1', '')).toEqual({ opexDisabled: false, capexDisabled: true });
  });
  it('locks OPEX as soon as CAPEX contains a digit', () => {
    expect(projectNumberFieldState('', '9')).toEqual({ opexDisabled: true, capexDisabled: false });
  });
  it('unlocks both fields when the number is removed', () => {
    expect(projectNumberFieldState('', '')).toEqual({ opexDisabled: false, capexDisabled: false });
  });
  it('accepts five digit OPEX numbers starting with 1 only', () => {
    expect(validateProjectCost({ ...base, opex_project_number: '12345' })).toBeNull();
    for (const number of ['1234', '123456', '92345', '1a345']) expect(validateProjectCost({ ...base, opex_project_number: number })).toBe('OPEX-projektnumret måste vara fem siffror och börja på 1.');
  });
  it('accepts five digit CAPEX numbers starting with 9 only', () => {
    expect(validateProjectCost({ ...base, is_capex: true, economic_project_number: '92345' })).toBeNull();
    for (const number of ['9234', '923456', '12345', '9a345']) expect(validateProjectCost({ ...base, is_capex: true, economic_project_number: number })).toBe('CAPEX-projektnumret måste vara fem siffror och börja på 9.');
  });
  it('never allows OPEX and CAPEX on the same project', () => {
    expect(validateProjectCost({ ...base, is_capex: true, opex_project_number: '12345' })).not.toBeNull();
    expect(validateProjectCost({ ...base, economic_project_number: '92345', opex_project_number: '12345' })).not.toBeNull();
  });
  it('labels both types with their number without misclassifying legacy projects', () => {
    expect(projectCostLabel({ ...base, opex_project_number: '12345' })).toBe('OPEX 12345');
    expect(projectCostLabel({ ...base, is_capex: true, economic_project_number: '92345' })).toBe('CAPEX 92345');
    expect(projectCostLabel(base)).toBeNull();
  });
});