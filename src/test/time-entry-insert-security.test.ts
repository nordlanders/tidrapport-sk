import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { createClient } from '@supabase/supabase-js';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { Database } from '@/integrations/supabase/types';

// Opt in with a short-lived, temporary employee session; never use a real account.
const sessionPath = process.env.LOVABLE_AUTH_SESSION_FILE;
const environment = { ...parseEnv(readFileSync('.env', 'utf8')), ...process.env };
const backendUrl = environment.VITE_SUPABASE_URL;
const publishableKey = environment.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!backendUrl || !publishableKey) throw new Error('Public app connection settings are required.');
const sessionSchema = z.object({
  session: z.object({
    access_token: z.string(),
    refresh_token: z.string(),
    user: z.object({ id: z.string().uuid(), email: z.string() }),
  }),
});

describe.skipIf(!sessionPath)('time entry approval security (live database)', () => {
  const client = createClient<Database>(
    backendUrl,
    publishableKey,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  );
  const entryIds: string[] = [];
  const fixture = { userId: '', projectId: '', activityId: '', absenceReasonId: '' };

  beforeAll(async () => {
    if (!sessionPath) throw new Error('A temporary employee session is required.');
    const { session } = sessionSchema.parse(JSON.parse(readFileSync(sessionPath, 'utf8')) as unknown);
    if (!session.user.email.startsWith('agent-test+')) {
      throw new Error('Security tests must only use a temporary test account.');
    }
    const { error } = await client.auth.setSession(session);
    expect(error).toBeNull();
    fixture.userId = session.user.id;

    const [roles, projects, activities, absences] = await Promise.all([
      client.from('user_roles').select('role').eq('user_id', fixture.userId),
      client.from('projects').select('id').eq('active', true).eq('is_public', true).limit(1),
      client.from('activities').select('id').eq('active', true).limit(1),
      client.from('absence_reasons').select('id').eq('active', true).limit(1),
    ]);
    for (const result of [roles, projects, activities, absences]) expect(result.error).toBeNull();
    expect(roles.data?.some(role => role.role === 'admin' || role.role === 'approver')).toBe(false);
    const project = projects.data?.[0];
    const activity = activities.data?.[0];
    const absence = absences.data?.[0];
    if (!project || !activity || !absence) throw new Error('Active project, activity and absence fixtures are required.');
    fixture.projectId = project.id;
    fixture.activityId = activity.id;
    fixture.absenceReasonId = absence.id;
  });

  afterEach(async () => {
    if (entryIds.length === 0) return;
    const ids = entryIds.splice(0);
    // Submitted test entries must be drafts before the employee can delete them.
    const reset = await client.from('time_entries').update({ status: 'draft' }).in('id', ids).eq('user_id', fixture.userId);
    expect(reset.error).toBeNull();
    const cleanup = await client.from('time_entries').delete().in('id', ids).eq('user_id', fixture.userId);
    expect(cleanup.error).toBeNull();
  });

  function newEntry(isAbsence: boolean): Database['public']['Tables']['time_entries']['Insert'] {
    const id = randomUUID();
    entryIds.push(id);
    return {
      id,
      user_id: fixture.userId,
      entry_date: '2026-11-24',
      hours: 1,
      description: 'Temporary security regression check',
      is_absence: isAbsence,
      project_id: isAbsence ? null : fixture.projectId,
      activity_id: isAbsence ? null : fixture.activityId,
      absence_reason_id: isAbsence ? fixture.absenceReasonId : null,
    };
  }

  it.each([false, true])('rejects pre-approved inserts, including absence=%s', async isAbsence => {
    const entry = newEntry(isAbsence);
    const { error } = await client.from('time_entries').insert({ ...entry, status: 'approved' });
    expect(error?.code).toBe('42501');
    const stored = await client.from('time_entries').select('id').eq('id', entry.id ?? '');
    expect(stored.error).toBeNull();
    expect(stored.data).toEqual([]);
  });

  it('still creates ordinary hours as a draft by default', async () => {
    const { data, error } = await client.from('time_entries').insert(newEntry(false)).select('status, hours').single();
    expect(error).toBeNull();
    expect(data?.status).toBe('draft');
    expect(data?.hours).toBe(1);
  });

  it('still allows submitting hours for review without approval', async () => {
    const { data, error } = await client.from('time_entries').insert({ ...newEntry(false), status: 'submitted' }).select('status').single();
    expect(error).toBeNull();
    expect(data?.status).toBe('submitted');
  });

  it.each([
    { status: 'draft', isAbsence: false },
    { status: 'submitted', isAbsence: false },
    { status: 'returned', isAbsence: false },
    { status: 'draft', isAbsence: true },
    { status: 'submitted', isAbsence: true },
    { status: 'returned', isAbsence: true },
  ] as const)('rejects self-approval of $status entries, including absence=$isAbsence', async ({ status, isAbsence }) => {
    const entry = { ...newEntry(isAbsence), status };
    const created = await client.from('time_entries').insert(entry);
    expect(created.error).toBeNull();

    const updated = await client.from('time_entries')
      .update({ status: 'approved', reviewed_by: fixture.userId, reviewed_at: new Date().toISOString() })
      .eq('id', entry.id ?? '');
    const stored = await client.from('time_entries')
      .select('status, hours, reviewed_by, reviewed_at').eq('id', entry.id ?? '').single();
    // Read back before asserting rejection so the persisted state is also checked.
    expect(stored.error).toBeNull();
    expect(stored.data).toEqual({ status, hours: 1, reviewed_by: null, reviewed_at: null });
    expect(updated.error?.code).toBe('42501');
  });

  it.each([false, true])('rejects approval through upsert, including absence=%s', async isAbsence => {
    const entry = { ...newEntry(isAbsence), status: 'draft' as const };
    const created = await client.from('time_entries').insert(entry);
    expect(created.error).toBeNull();
    const updated = await client.from('time_entries').upsert({ ...entry, status: 'approved' });
    const stored = await client.from('time_entries').select('status').eq('id', entry.id ?? '').single();
    expect(stored.error).toBeNull();
    expect(stored.data?.status).toBe('draft');
    expect(updated.error?.code).toBe('42501');
  });

  it.each([false, true])('still edits and submits own hours, including absence=%s', async isAbsence => {
    const entry = newEntry(isAbsence);
    const created = await client.from('time_entries').insert(entry);
    expect(created.error).toBeNull();
    const updated = await client.from('time_entries')
      .update({ hours: 2.5, status: 'submitted' }).eq('id', entry.id ?? '');
    expect(updated.error).toBeNull();
    const stored = await client.from('time_entries').select('status, hours').eq('id', entry.id ?? '').single();
    expect(stored.error).toBeNull();
    expect(stored.data).toEqual({ status: 'submitted', hours: 2.5 });
  });
});