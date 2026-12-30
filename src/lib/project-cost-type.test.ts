import { describe, expect, it } from 'vitest';
import { projectCostLabel, projectHoverNumberLabel, projectNumberFieldState, validateProjectCost } from './project-cost-type';
const base = { is_capex: false, economic_project_number: null, opex_project_number: null };
describe('project cost type', () => {
  it('requires exactly seven digits for every object-linked project', () => {
    for (const linked_entity_type of ['system', 'service', 'object']) {
      expect(validateProjectCost({ ...base, linked_entity_type, object_number: '0123456' })).toBeNull();
      for (const object_number of [null, '', '123456', '12345678', '123a567']) {
        expect(validateProjectCost({ ...base, linked_entity_type, object_number })).toBe('Objektnumret måste bestå av exakt sju siffror.');
      }
    }
  });
  it('rejects OPEX and CAPEX on object-linked projects', () => {
    for (const linked_entity_type of ['system', 'service', 'object']) {
      expect(validateProjectCost({ ...base, linked_entity_type, object_number: '1234567', opex_project_number: '12345' })).not.toBeNull();
      expect(validateProjectCost({ ...base, linked_entity_type, object_number: '1234567', is_capex: true, economic_project_number: '92345' })).not.toBeNull();
      expect(projectNumberFieldState('', '', linked_entity_type)).toEqual({ opexDisabled: true, capexDisabled: true });
    }
  });
  it('rejects an object number without a valid link type', () => {
    expect(validateProjectCost({ ...base, object_number: '1234567' })).not.toBeNull();
    expect(validateProjectCost({ ...base, linked_entity_type: 'invalid', object_number: '1234567' })).not.toBeNull();
  });
  it('labels system, service and object with the object number', () => {
    for (const [linked_entity_type, label] of [['system', 'System'], ['service', 'Tjänst'], ['object', 'System, tjänst eller objekt']]) {
      expect(projectCostLabel({ ...base, linked_entity_type, object_number: '0123456' })).toBe(`${label} 0123456`);
    }
  });
  it('names the object number plainly in time reporting', () => {
    expect(projectHoverNumberLabel({ ...base, linked_entity_type: 'object', object_number: '0123456' })).toBe('Objektnummer 0123456');
  });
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
  it('shows project numbers in hover with investment explanation and legacy support', () => {
    expect(projectHoverNumberLabel({ ...base, opex_project_number: '12345' })).toBe('Projektnummer 12345');
    expect(projectHoverNumberLabel({ ...base, is_capex: true, economic_project_number: '92345' })).toBe('Projektnummer 92345 – investering');
    expect(projectHoverNumberLabel({ ...base, economic_project_number: '54321' })).toBe('Projektnummer 54321');
    expect(projectHoverNumberLabel(base)).toBeNull();
  });
});