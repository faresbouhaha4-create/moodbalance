import { useMutation, useQuery } from '@tanstack/react-query';

import { meApi } from '@/api/endpoints';
import type { Preferences } from '@/api/types';
import { toast } from '@/components/ui';
import { useAuth } from '@/state/auth';
import { invalidateTracking, qk, queryClient } from '@/state/queryClient';
import { DEFAULT_EMOTIONS, DEFAULT_FACTORS } from '@/utils/format';

export function usePreferences() {
  const setReduceMotion = useAuth((s) => s.setReduceMotion);
  const q = useQuery({
    queryKey: qk.preferences,
    queryFn: async () => {
      const p = await meApi.preferences();
      setReduceMotion(p.reduce_motion);
      return p;
    },
  });
  const mutation = useMutation({
    mutationFn: (body: Partial<Preferences>) => meApi.updatePreferences(body),
    onSuccess: (p) => {
      queryClient.setQueryData(qk.preferences, p);
      setReduceMotion(p.reduce_motion);
      invalidateTracking();
    },
    onError: toast.error,
  });
  const prefs = q.data;
  return {
    query: q,
    prefs,
    update: mutation.mutateAsync,
    saving: mutation.isPending,
    emotions: Array.from(new Set([...DEFAULT_EMOTIONS, ...(prefs?.custom_emotions ?? [])])),
    factors: Array.from(new Set([...DEFAULT_FACTORS, ...(prefs?.custom_factors ?? [])])),
    hidden: new Set(prefs?.hidden_metrics ?? []),
  };
}
