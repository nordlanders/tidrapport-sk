import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deactivateProject, deleteProject, fetchProjects } from './projects-service';

const mocks = vi.hoisted(() => ({ from: vi.fn(), select: vi.fn(), order: vi.fn(), range: vi.fn(), delete: vi.fn(), update: vi.fn(), eq: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));
beforeEach(() => {
  vi.clearAllMocks();
  const query = { select: mocks.select, order: mocks.order, range: mocks.range, delete: mocks.delete, update: mocks.update, eq: mocks.eq };
  mocks.from.mockReturnValue(query);
  mocks.select.mockReturnValue(query);
  mocks.order.mockReturnValue(query);
  mocks.delete.mockReturnValue(query);
  mocks.update.mockReturnValue(query);
  mocks.eq.mockReturnValue(query);
});

describe('project removal', () => {
  it('deletes only the selected project and verifies the result', async () => {
    mocks.select.mockResolvedValueOnce({ data: [{ id: 'selected' }], error: null });
    await expect(deleteProject('selected')).resolves.toBeUndefined();
    expect(mocks.from).toHaveBeenCalledWith('projects');
    expect(mocks.eq).toHaveBeenCalledWith('id', 'selected');
    expect(mocks.select).toHaveBeenCalledWith('id');
  });
  it('does not claim success when permissions hide the project', async () => {
    mocks.select.mockResolvedValueOnce({ data: [], error: null });
    await expect(deleteProject('selected')).rejects.toThrow('Projektet kunde inte tas bort');
  });
  it('preserves the linked-time error so the page can offer inactivation', async () => {
    const error = { code: '23503', message: 'Linked time entries' };
    mocks.select.mockResolvedValueOnce({ data: null, error });
    await expect(deleteProject('selected')).rejects.toEqual(error);
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('inactivates only the selected project without deleting time entries', async () => {
    mocks.select.mockResolvedValueOnce({ data: [{ id: 'selected' }], error: null });
    await expect(deactivateProject('selected', '2026-12-28')).resolves.toBeUndefined();
    expect(mocks.update).toHaveBeenCalledWith({ active: false, ended_on: '2026-12-28' });
    expect(mocks.eq).toHaveBeenCalledWith('id', 'selected');
    expect(mocks.delete).not.toHaveBeenCalled();
  });
  it('reports denied inactivation rather than success', async () => {
    mocks.select.mockResolvedValueOnce({ data: [], error: null });
    await expect(deactivateProject('selected', '2026-12-28')).rejects.toThrow('Projektet kunde inte inaktiveras');
  });
});

describe('project creator catalogue', () => {
  it('keeps creator information and reads until the catalogue is exhausted', async () => {
    const project = { id: 'a', created_by: 'creator-a', created_by_name: 'Mikael Nordlander' };
    mocks.range.mockResolvedValueOnce({ data: [project], error: null })
      .mockResolvedValueOnce({ data: [{ id: 'b', created_by: null, created_by_name: null }], error: null })
      .mockResolvedValueOnce({ data: [], error: null });
    expect(await fetchProjects()).toEqual([project, { id: 'b', created_by: null, created_by_name: null }]);
    expect(mocks.select).toHaveBeenCalledWith(expect.stringContaining('created_by, created_by_name'));
    expect(mocks.eq).toHaveBeenCalledWith('is_object_project', false);
    expect(mocks.range).toHaveBeenNthCalledWith(2, 1, 500);
    expect(mocks.range).toHaveBeenNthCalledWith(3, 2, 501);
    expect(mocks.order).toHaveBeenCalledWith('id');
  });
  it('reports failures rather than returning incomplete search results', async () => {
    mocks.range.mockResolvedValue({ data: null, error: new Error('Request failed') });
    await expect(fetchProjects()).rejects.toThrow('Request failed');
  });
});