import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { Database } from '@/integrations/supabase/types';

const sessionPath = process.env.ACTIVITY_TEST_SESSION_FILE;
const projectId = process.env.ACTIVITY_TEST_PROJECT;
const employeeActivity = process.env.ACTIVITY_TEST_EMPLOYEE;
const managerActivity = process.env.ACTIVITY_TEST_MANAGER;
const isManager = process.env.ACTIVITY_TEST_GROUP === 'manager';
const environment = { ...parseEnv(readFileSync('.env', 'utf8')), ...process.env };

describe.skipIf(!sessionPath || !projectId || !employeeActivity || !managerActivity)('activity groups (live temporary account)', () => {
  async function clientForTest() {
    if (!sessionPath) throw new Error('Temporary session required');
    const { session } = z.object({ session: z.object({ access_token: z.string(), refresh_token: z.string(), user: z.object({ id: z.string(), email: z.string() }) }) })
      .parse(JSON.parse(readFileSync(sessionPath, 'utf8')) as unknown);
    if (!session.user.email.startsWith('agent-test+')) throw new Error('Temporary account required');
    const client = createClient<Database>(environment.VITE_SUPABASE_URL, environment.VITE_SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    expect((await client.auth.setSession(session)).error).toBeNull();
    const roles = await client.from('user_roles').select('role').eq('user_id', session.user.id);
    expect(roles.data?.some(r => r.role === 'admin')).toBe(false);
    expect(roles.data?.some(r => r.role === 'line_manager')).toBe(isManager);
    return { client, userId: session.user.id };
  }

  it('offers only activities available to the time owner group', async () => {
    const { client, userId } = await clientForTest();
    const result = await client.rpc('selectable_activities', { _user_id: userId });
    expect(result.error).toBeNull();
    expect(result.data?.some(a => a.id === employeeActivity)).toBe(!isManager);
    expect(result.data?.some(a => a.id === managerActivity)).toBe(isManager);
  });

  it('enforces the group on new time and activity changes but permits review of existing time', async () => {
    const { client, userId } = await clientForTest();
    const allowed = isManager ? managerActivity : employeeActivity;
    const denied = isManager ? employeeActivity : managerActivity;
    const id = randomUUID();
    const deniedId = randomUUID();
    const row = { user_id: userId, project_id: projectId, entry_date: '2026-12-22', hours: 1, status: 'draft' as const };
    try {
      expect((await client.from('time_entries').insert({ ...row, id, activity_id: allowed })).error).toBeNull();
      expect((await client.from('time_entries').insert({ ...row, id: deniedId, activity_id: denied })).error?.code).toBe('23514');
      expect((await client.from('time_entries').update({ activity_id: denied }).eq('id', id)).error?.code).toBe('23514');
      expect((await client.from('time_entries').update({ status: 'submitted' }).eq('id', id)).error).toBeNull();
      expect((await client.from('time_entries').update({ status: 'draft' }).eq('id', id)).error).toBeNull();
    } finally {
      await client.from('time_entries').delete().in('id', [id, deniedId]);
    }
  });

  it('rejects an unavailable activity saved as a standard row', async () => {
    const { client, userId } = await clientForTest();
    const id = randomUUID();
    try {
      const result = await client.from('timesheet_templates').insert({ id, user_id: userId, project_id: projectId, activity_id: isManager ? employeeActivity : managerActivity });
      expect(result.error?.code).toBe('23514');
    } finally {
      await client.from('timesheet_templates').delete().eq('id', id);
    }
  });
});