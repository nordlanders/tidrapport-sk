import { renderHook, waitFor } from '@testing-library/react';
import { useContext, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext } from './auth-context';
import { AuthProvider, useAuth } from './useAuth';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      getSession: vi.fn(async () => ({ data: { session: null } })),
    },
  },
}));

describe('shared auth context', () => {
  it('provides the same context to the auth hook and independent consumers', async () => {
    const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>;
    const { result } = renderHook(() => ({ hook: useAuth(), shared: useContext(AuthContext) }), { wrapper });
    await waitFor(() => expect(result.current.hook.loading).toBe(false));
    expect(result.current.shared).toBe(result.current.hook);
    expect(result.current.hook.user).toBeNull();
    expect(result.current.hook.isAdmin).toBe(false);
  });

  it('still rejects consumers outside an auth provider', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      expect(() => renderHook(() => useAuth())).toThrow('useAuth must be used within AuthProvider');
    } finally {
      error.mockRestore();
    }
  });
});