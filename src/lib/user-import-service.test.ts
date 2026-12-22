import { beforeEach, expect, it, vi } from 'vitest';
const invoke = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke } } }));
import { submitUserImport } from './user-import-service';
const rows = [{ rowNumber: 2, fullName: 'Anna', email: 'anna@example.se', organizationId: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa', role: 'employee' as const }];
beforeEach(() => invoke.mockReset());
it('uses validation mode before creating accounts', async () => {
  invoke.mockResolvedValue({ data: { results: [{ rowNumber: 2, status: 'ready' }] }, error: null });
  await submitUserImport(rows, true);
  expect(invoke).toHaveBeenCalledWith('admin-import-users', { body: { rows, dryRun: true } });
});
it('reports failed requests rather than claiming success', async () => {
  invoke.mockResolvedValue({ data: null, error: new Error('network') });
  await expect(submitUserImport(rows, false)).rejects.toThrow('Kontrollera användarlistan');
});
it('rejects incomplete per-user results', async () => {
  invoke.mockResolvedValue({ data: { results: [] }, error: null });
  await expect(submitUserImport(rows, false)).rejects.toThrow();
});
