import { type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useIntroduction } from './use-introduction';

const mocks = vi.hoisted(() => ({ fetch: vi.fn(), complete: vi.fn() }));
vi.mock('@/lib/introduction-service', () => ({
  fetchIntroductionPending: mocks.fetch, completeIntroduction: mocks.complete,
}));
function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
beforeEach(() => { vi.clearAllMocks(); mocks.fetch.mockResolvedValue(true); mocks.complete.mockResolvedValue(undefined); });
afterEach(cleanup);

describe('first-login introduction', () => {
  it('waits for sign-in and mandatory setup before checking introduction', async () => {
    const { result, rerender } = renderHook(
      ({ enabled }) => useIntroduction('new-user', enabled),
      { initialProps: { enabled: false }, wrapper },
    );
    expect(result.current.pending).toBe(false);
    expect(mocks.fetch).not.toHaveBeenCalled();
    rerender({ enabled: true });
    await waitFor(() => expect(result.current.pending).toBe(true));
    expect(mocks.fetch).toHaveBeenCalledWith('new-user');
  });
  it('hides the welcome only after completion was saved', async () => {
    const { result } = renderHook(() => useIntroduction('new-user'), { wrapper });
    await waitFor(() => expect(result.current.pending).toBe(true));
    await act(async () => { await result.current.completion.mutateAsync('new-user'); });
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(mocks.complete).toHaveBeenCalledWith('new-user');
  });
  it('keeps the welcome open when saving fails', async () => {
    mocks.complete.mockRejectedValue(new Error('Spara misslyckades'));
    const { result } = renderHook(() => useIntroduction('new-user'), { wrapper });
    await waitFor(() => expect(result.current.pending).toBe(true));
    await act(async () => { await expect(result.current.completion.mutateAsync('new-user')).rejects.toThrow('Spara misslyckades'); });
    expect(result.current.pending).toBe(true);
    await waitFor(() => expect(result.current.completion.error?.message).toBe('Spara misslyckades'));
  });
  it('does not display the welcome for an existing or completed user', async () => {
    mocks.fetch.mockResolvedValue(false);
    const { result } = renderHook(() => useIntroduction('existing-user'), { wrapper });
    await waitFor(() => expect(result.current.query.isSuccess).toBe(true));
    expect(result.current.pending).toBe(false);
  });
  it('does not query an anonymous session', () => {
    const { result } = renderHook(() => useIntroduction(undefined), { wrapper });
    expect(result.current.pending).toBe(false);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it('does not complete a different account through the current session', async () => {
    const { result } = renderHook(() => useIntroduction('new-user'), { wrapper });
    await act(async () => { await expect(result.current.completion.mutateAsync('other-user')).rejects.toThrow('Du behöver vara inloggad'); });
    expect(mocks.complete).not.toHaveBeenCalled();
  });
});