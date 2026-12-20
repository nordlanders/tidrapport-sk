import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { fetchPendingApprovalCount } from '@/lib/pending-approvals-service';

/** Refresh on relevant writes, connection recovery and returning to the app. */
export function useTimeEntryRefresh(userId: string | undefined, enabled: boolean, refresh: () => void) {
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  useEffect(() => {
    if (!enabled || !userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => refreshRef.current(), 200);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') schedule();
    };
    const channel = supabase.channel(`approval-updates-${userId}-${crypto.randomUUID()}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'time_entries', filter: 'status=eq.submitted',
      }, schedule);
    // Include transitions out of submitted, not only new submissions.
    for (const status of ['submitted', 'approved', 'returned', 'draft']) {
      channel.on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'time_entries', filter: `status=eq.${status}`,
      }, schedule);
    }
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') schedule();
    });
    window.addEventListener('focus', schedule);
    document.addEventListener('visibilitychange', onVisibility);
    // Recovery fallback, including deletions which cannot be RLS-filtered in Realtime.
    const interval = window.setInterval(schedule, 60_000);
    return () => {
      clearTimeout(timer);
      window.clearInterval(interval);
      window.removeEventListener('focus', schedule);
      document.removeEventListener('visibilitychange', onVisibility);
      void supabase.removeChannel(channel);
    };
  }, [enabled, userId]);
}

export function usePendingApprovalCount(userId: string | undefined, canApprove: boolean) {
  const enabled = !!userId && canApprove;
  const query = useQuery({
    queryKey: ['pending-approval-count', userId],
    queryFn: fetchPendingApprovalCount,
    enabled,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  });
  useTimeEntryRefresh(userId, enabled, () => { void query.refetch(); });
  return enabled ? query.data ?? 0 : 0;
}