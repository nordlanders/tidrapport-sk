import { beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyObjectInput } from './object-register';
import { importObjects, saveObject } from './object-register-service';

const mocks = vi.hoisted(() => ({ from: vi.fn(), update: vi.fn(), insert: vi.fn(), eq: vi.fn(), select: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));

beforeEach(() => {
  vi.clearAllMocks();
  const query = { update: mocks.update, insert: mocks.insert, eq: mocks.eq, select: mocks.select };
  mocks.from.mockReturnValue(query);
  mocks.update.mockReturnValue(query);
  mocks.insert.mockReturnValue({ ...query, error: null });
  mocks.eq.mockReturnValue(query);
  mocks.select.mockResolvedValue({ data: [{ id: 'object-id' }], error: null });
});

describe('object register writes without ownership fields', () => {
  const input = { ...emptyObjectInput(), ciNumber: 'CI-1', name: 'System', objectNumber: '0123456' };
  const record = { ci_number: 'CI-1', name: 'System', object_number: '0123456', service_type: null, customer_id: null };

  it('preserves previously stored ownership fields when editing', async () => {
    await saveObject('object-id', input);
    expect(mocks.update).toHaveBeenCalledWith(record);
    expect(mocks.eq).toHaveBeenCalledWith('id', 'object-id');
  });

  it('creates an object without an organization or system owner', async () => {
    await saveObject(null, input);
    expect(mocks.insert).toHaveBeenCalledWith(record);
  });

  it('imports only the maintained fields', async () => {
    const progress = vi.fn();
    await expect(importObjects([{ ...input, rowNumber: 2, issue: '' }], progress)).resolves.toEqual([
      { rowNumber: 2, status: 'created', message: 'Importerad' },
    ]);
    expect(mocks.insert).toHaveBeenCalledWith([record]);
    expect(progress).toHaveBeenCalledWith(1);
  });
});