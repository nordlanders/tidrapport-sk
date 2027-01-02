import { beforeEach, describe, expect, it, vi } from 'vitest';
import { activityTypeLabel, deleteActivityType, fetchActivityTypes, saveActivityType, selectableActivityTypes, validateActivityType, validateProjectActivityType } from './activity-types-service';

const mocks = vi.hoisted(() => ({ from: vi.fn(), select: vi.fn(), order: vi.fn(), range: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn(), eq: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));
beforeEach(() => {
  vi.clearAllMocks();
  const query = { select: mocks.select, order: mocks.order, range: mocks.range, insert: mocks.insert, update: mocks.update, delete: mocks.delete, eq: mocks.eq };
  for (const method of [mocks.from, mocks.order, mocks.insert, mocks.update, mocks.delete, mocks.eq]) method.mockReturnValue(query);
});

describe('activity type rules', () => {
  it.each([null, undefined, '', ' ', 'none'])('requires a project activity type for %s', (id) => {
    expect(validateProjectActivityType(id)).toBe('Välj en aktivitetstyp för projektet.');
  });
  it('allows a project with a chosen activity type', () => {
    expect(validateProjectActivityType('80848a68-b711-41f4-87eb-64f24902b62a')).toBeNull();
  });
  it('accepts the supplied four-digit example', () => {
    expect(validateActivityType('1160', 'Overhead kostnader')).toBeNull();
  });
  it.each(['116', '11600', 'ABCD', '1.60', '١١٦٠', ''])('rejects an invalid number %s', (code) => {
    expect(validateActivityType(code, 'Beskrivning')).toBe('Numret måste bestå av exakt fyra siffror.');
  });
  it('requires a description', () => {
    expect(validateActivityType('1160', '   ')).toBe('Ange en beskrivning för aktivitetstypen.');
  });
  it('keeps leading zeroes when saving', async () => {
    mocks.select.mockResolvedValueOnce({ data: [{ id: 'type-a' }], error: null });
    await saveActivityType({ id: null, code: '0042', name: ' Gemensamma kostnader ' });
    expect(mocks.insert).toHaveBeenCalledWith({ code: '0042', name: 'Gemensamma kostnader', is_hidden: false, include_in_portfolio: true });
  });
  it('shows code and description together for a project', () => {
    expect(activityTypeLabel({ id: 'a', code: '1160', name: 'Overhead kostnader' })).toBe('1160 – Overhead kostnader');
  });
});

describe('activity type register', () => {
  it('allows only administrators to select hidden types', () => {
    const visible = { id: 'a', code: '1160', name: 'Synlig', is_hidden: false };
    const hidden = { id: 'b', code: '1161', name: 'Dold', is_hidden: true };
    expect(selectableActivityTypes([visible, hidden], false)).toEqual([visible]);
    expect(selectableActivityTypes([visible, hidden], true)).toEqual([visible, hidden]);
  });
  it('persists the hidden choice', async () => {
    mocks.select.mockResolvedValueOnce({ data: [{ id: 'a' }], error: null });
    await saveActivityType({ id: null, code: '1160', name: 'Dold', is_hidden: true });
    expect(mocks.insert).toHaveBeenCalledWith({ code: '1160', name: 'Dold', is_hidden: true, include_in_portfolio: true });
  });
  it('persists the portfolio visibility choice', async () => {
    mocks.select.mockResolvedValueOnce({ data: [{ id: 'a' }], error: null });
    await saveActivityType({ id: null, code: '1160', name: 'Inte i portföljen', include_in_portfolio: false });
    expect(mocks.insert).toHaveBeenCalledWith({ code: '1160', name: 'Inte i portföljen', is_hidden: false, include_in_portfolio: false });
  });
  it('reads all pages, even when a response is shorter than requested', async () => {
    mocks.select.mockImplementation(() => ({ order: mocks.order }));
    mocks.range.mockResolvedValueOnce({ data: [{ id: 'a', code: '1160', name: 'Overhead kostnader' }], error: null })
      .mockResolvedValueOnce({ data: [{ id: 'b', code: '0042', name: 'Gemensamma kostnader' }], error: null })
      .mockResolvedValueOnce({ data: [], error: null });
    expect(await fetchActivityTypes()).toHaveLength(2);
    expect(mocks.range).toHaveBeenNthCalledWith(2, 1, 500);
    expect(mocks.order).toHaveBeenCalledWith('id');
  });
  it('does not return a partial register on read failure', async () => {
    mocks.select.mockImplementation(() => ({ order: mocks.order }));
    mocks.range.mockResolvedValue({ data: null, error: new Error('Läsfel') });
    await expect(fetchActivityTypes()).rejects.toThrow('Läsfel');
  });
  it('rejects invalid input before any write', async () => {
    await expect(saveActivityType({ id: null, code: '123', name: 'Test' })).rejects.toThrow('fyra siffror');
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it('edits only the selected activity type', async () => {
    mocks.select.mockResolvedValue({ data: [{ id: 'a' }], error: null });
    await saveActivityType({ id: 'a', code: '1160', name: 'Overhead kostnader' });
    expect(mocks.eq).toHaveBeenCalledWith('id', 'a');
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it('reports duplicate numbers', async () => {
    mocks.select.mockResolvedValue({ data: null, error: { code: '23505' } });
    await expect(saveActivityType({ id: null, code: '1160', name: 'Overhead kostnader' })).rejects.toThrow('Numret används redan');
  });
  it('does not claim a hidden update succeeded', async () => {
    mocks.select.mockResolvedValue({ data: [], error: null });
    await expect(saveActivityType({ id: 'a', code: '1160', name: 'Overhead kostnader' })).rejects.toThrow('kunde inte sparas');
  });
  it('preserves project links when deletion is blocked', async () => {
    mocks.select.mockResolvedValue({ data: null, error: { code: '23503' } });
    await expect(deleteActivityType('a')).rejects.toThrow('används på projekt');
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('verifies deletion of the selected type', async () => {
    mocks.select.mockResolvedValue({ data: [{ id: 'a' }], error: null });
    await expect(deleteActivityType('a')).resolves.toBeUndefined();
    expect(mocks.eq).toHaveBeenCalledWith('id', 'a');
  });
  it('reports deletion denied by access rules', async () => {
    mocks.select.mockResolvedValue({ data: [], error: null });
    await expect(deleteActivityType('a')).rejects.toThrow('kunde inte tas bort');
  });
});