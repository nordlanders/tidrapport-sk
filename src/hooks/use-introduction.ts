import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { completeIntroduction, fetchIntroductionPending } from '@/lib/introduction-service';

export function useIntroduction(userId: string | undefined, enabled = true) {
  const client = useQueryClient();
  const queryKey = ['introduction', userId];
  const query = useQuery({
    queryKey,
    queryFn: () => fetchIntroductionPending(userId!),
    enabled: enabled && Boolean(userId),
    refetchOnMount: 'always',
  });
  const completion = useMutation({
    mutationFn: (accountId: string) => {
      if (!userId || accountId !== userId) throw new Error('Du behöver vara inloggad.');
      return completeIntroduction(accountId);
    },
    onSuccess: (_data, accountId) => client.setQueryData(['introduction', accountId], false),
  });
  return { pending: enabled && query.data === true, query, completion };
}