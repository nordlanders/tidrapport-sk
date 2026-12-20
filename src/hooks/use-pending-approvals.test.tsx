import { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePendingApprovalCount, useTimeEntryRefresh } from './use-pending-approvals';
import { fetchPendingApprovalCount } from '@/lib/pending-approvals-service';

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  removeChannel: vi.fn(),
  callbacks: [] as Array<() => void>,
  subscriptions: [] as Array<(status: string) => void>,
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: mocks.rpc,
    removeChannel: mocks.removeChannel,
    channel: vi.fn(() => {
      const channel = {
        on: vi.fn((_event: string, _filter: unknown, callback: () => void) => {
          mocks.callbacks.push(callback);
          return channel;
        }),
        subscribe: vi.fn((callback: (status: string) => void) => {
          mocks.subscriptions.push(callback);
          return channel;
        }),
      };
      return channel;
    }),
  },
}));

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.callbacks.length = 0;
  mocks.subscriptions.length = 0;
  mocks.rpc.mockResolvedValue({ data: 2, error: null });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('pending approvals', () => {
  it('fetches immediately when approval permissions arrive without navigation', async () => {
    const { result, rerender } = renderHook(
      ({ canApprove }) => usePendingApprovalCount('reviewer', canApprove),
      { initialProps: { canApprove: false }, wrapper },
    );
    expect(mocks.rpc).not.toHaveBeenCalled();
    rerender({ canApprove: true });
    await waitFor(() => expect(result.current).toBe(2));
    expect(mocks.rpc).toHaveBeenCalledWith('count_pending_approval_weeks');
  });

  it('updates the badge after a submission or approval without navigation', async () => {
    const { result } = renderHook(() => usePendingApprovalCount('reviewer', true), { wrapper });
    await waitFor(() => expect(result.current).toBe(2));
    mocks.rpc.mockResolvedValue({ data: 3, error: null });
    act(() => mocks.callbacks[0]());
    await waitFor(() => expect(result.current).toBe(3));
    mocks.rpc.mockResolvedValue({ data: 0, error: null });
    act(() => mocks.callbacks[2]());
    await waitFor(() => expect(result.current).toBe(0));
  });

  it('coalesces bulk changes, refreshes on connection and focus, and cleans up', () => {
    vi.useFakeTimers();
    const refresh = vi.fn();
    const { unmount } = renderHook(() => useTimeEntryRefresh('reviewer', true, refresh));
    act(() => { for (let i = 0; i < 50; i++) mocks.callbacks[0](); vi.advanceTimersByTime(200); });
    expect(refresh).toHaveBeenCalledTimes(1);
    act(() => { mocks.subscriptions[0]('SUBSCRIBED'); vi.advanceTimersByTime(200); });
    expect(refresh).toHaveBeenCalledTimes(2);
    act(() => { window.dispatchEvent(new Event('focus')); vi.advanceTimersByTime(200); });
    expect(refresh).toHaveBeenCalledTimes(3);
    unmount();
    act(() => { window.dispatchEvent(new Event('focus')); vi.advanceTimersByTime(60_200); });
    expect(refresh).toHaveBeenCalledTimes(3);
    expect(mocks.removeChannel).toHaveBeenCalledTimes(1);
  });

  it('uses the latest callback and pauses during edits', () => {
    vi.useFakeTimers();
    const first = vi.fn();
    const latest = vi.fn();
    const { rerender } = renderHook(
      ({ enabled, refresh }) => useTimeEntryRefresh('reviewer', enabled, refresh),
      { initialProps: { enabled: true, refresh: first } },
    );
    rerender({ enabled: true, refresh: latest });
    act(() => { mocks.callbacks[0](); vi.advanceTimersByTime(200); });
    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledOnce();
    rerender({ enabled: false, refresh: latest });
    act(() => { window.dispatchEvent(new Event('focus')); vi.advanceTimersByTime(60_200); });
    expect(latest).toHaveBeenCalledOnce();
  });

  it('does not report failed requests as zero pending weeks', async () => {
    const error = new Error('Request failed');
    mocks.rpc.mockResolvedValue({ data: null, error });
    await expect(fetchPendingApprovalCount()).rejects.toThrow('Request failed');
  });
});
