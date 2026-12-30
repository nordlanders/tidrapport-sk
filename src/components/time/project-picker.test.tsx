import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ProjectPicker, type PickerProject } from './project-picker';

const project = (id: string, name: string, values: Partial<PickerProject> = {}): PickerProject => ({
  id, name, is_object_project: false, is_capex: false, economic_project_number: null, opex_project_number: null, pob_number: null, customer: null, ...values,
});
const projects = [project('a', 'Digital arbetsplats', { opex_project_number: '12345' }), project('b', 'Ledning'), project('c', 'Heroma', { is_object_project: true })];

describe('ProjectPicker', () => {
  beforeAll(() => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    Element.prototype.scrollIntoView = vi.fn();
  });

  const open = () => {
    const onSelect = vi.fn();
    render(<ProjectPicker projects={projects} value="b" absenceValue="absence" placeholder="Välj projekt" configurationItemText={(id) => (id === 'c' ? 'CI-42' : null)} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('combobox', { name: /Välj projekt/ }));
    return { onSelect, search: (text: string) => fireEvent.change(screen.getByPlaceholderText('Sök på namn eller nummer'), { target: { value: text } }) };
  };
  const names = () => screen.queryAllByRole('option').map((option) => option.textContent);

  it('finds a project by number and reports the chosen one', () => {
    const { onSelect, search } = open();
    expect(names()).toHaveLength(4);
    search('12345');
    expect(names()).toHaveLength(1);
    fireEvent.click(screen.getByRole('option', { name: /Digital arbetsplats/ }));
    expect(onSelect).toHaveBeenCalledWith('a');
  });

  it('finds an object by CI number, absence by name, and says when nothing matches', () => {
    const { search } = open();
    search('ci-42');
    expect(names()).toEqual(['Heroma']);
    search('frånv');
    expect(names()).toEqual(['Frånvaro']);
    search('a');
    expect(names().at(-1)).toBe('Frånvaro');
    search('finns inte');
    expect(screen.getByText('Inga projekt matchar sökningen.')).toBeTruthy();
  });
});
