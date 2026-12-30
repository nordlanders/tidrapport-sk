import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteTimeEntries, readAllById } from './time-entries-service';

const mocks = vi.hoisted(() => ({ select: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: () => ({ delete: () => ({ in: (_column: string, ids: string[]) => ({ select: () => mocks.select(ids) }) }) }) },
}));
beforeEach(() => { mocks.select.mockReset(); });

const stored = Array.from({ length: 1203 }, (_, index) => ({ id: String(index + 1).padStart(6, '0'), hours: 1 }));

describe('reading all time entries', () => {
  it('reads every row beyond the response cap, even when the cap is lower than the page size', async () => {
    const cap = 200;
    const rows = await readAllById(async (afterId, limit) => ({
      data: stored.filter((row) => row.id > (afterId.includes('-') ? '' : afterId)).slice(0, Math.min(limit, cap)), error: null,
    }));
    expect(rows.reduce((sum, row) => sum + row.hours, 0)).toBe(1203);
    expect(new Set(rows.map((row) => row.id)).size).toBe(1203);
  });
  it('fails instead of returning a partial result when a later page fails', async () => {
    let page = 0;
    await expect(readAllById(async () => (++page === 1
      ? { data: stored.slice(0, 500), error: null }
      : { data: null, error: { message: 'Avbrott' } }))).rejects.toThrow('Avbrott');
  });
});

describe('deleting time entries', () => {
  it('reports only the rows the database really removed', async () => {
    mocks.select.mockResolvedValue({ data: [{ id: 'draft' }], error: null });
    expect(await deleteTimeEntries(['draft', 'submitted'])).toEqual(new Set(['draft']));
  });
  it('surfaces a failed deletion', async () => {
    mocks.select.mockResolvedValue({ data: null, error: { message: 'Nekad' } });
    await expect(deleteTimeEntries(['draft'])).rejects.toThrow('Nekad');
  });
});
