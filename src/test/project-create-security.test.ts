import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { Database } from '@/integrations/supabase/types';

const sessionPath = process.env.LOVABLE_AUTH_SESSION_FILE;
const environment = { ...parseEnv(readFileSync('.env', 'utf8')), ...process.env };
const sessionSchema = z.object({
  session: z.object({
    access_token: z.string(),
    refresh_token: z.string(),
    user: z.object({ id: z.string().uuid(), email: z.string() }),
  }),
});

describe.skipIf(!sessionPath)('shared project creation security (live database)', () => {
  it('rejects a shared project created by a non-admin directly through the API', async () => {
    if (!sessionPath) throw new Error('A temporary employee session is required.');
    const { session } = sessionSchema.parse(JSON.parse(readFileSync(sessionPath, 'utf8')) as unknown);
    if (!session.user.email.startsWith('agent-test+')) throw new Error('Use only a temporary test account.');
    const client = createClient<Database>(environment.VITE_SUPABASE_URL, environment.VITE_SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { error: sessionError } = await client.auth.setSession(session);
    expect(sessionError).toBeNull();
    const roles = await client.from('user_roles').select('role').eq('user_id', session.user.id);
    expect(roles.error).toBeNull();
    expect(roles.data?.some(({ role }) => role === 'admin')).toBe(false);
    const id = randomUUID();
    const result = await client.from('projects').insert({ id, name: 'Säkerhetstest Gemensamt', project_type: 'shared' });
    // Clean up only this test's row if authorization unexpectedly permits the insert.
    if (!result.error) await client.from('projects').delete().eq('id', id);
    expect(result.error?.code).toBe('42501');
  });
});