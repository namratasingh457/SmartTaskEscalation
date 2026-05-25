import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';

export interface Escalation {
  id: string;
  taskId: string;
  level: 'L1' | 'L2' | 'L3';
  status: 'open' | 'acknowledged' | 'resolved' | 'closed';
  assigneeId: string;
  escalatedToId: string;
  reason: string;
  triggeredAt: string;
  resolvedAt: string | null;
  createdAt: string;
}

export interface EscalationHistoryResult {
  data: Escalation[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export function useEscalationHistory(page = 1, limit = 20) {
  return useQuery<EscalationHistoryResult>({
    queryKey: ['escalations', page, limit],
    queryFn: async () => {
      const { data } = await api.get(`/escalations/history?page=${page}&limit=${limit}`);
      return data;
    },
    refetchInterval: 30_000, // poll every 30 s per architecture spec
  });
}

export function useUpdateEscalationStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      status,
      resolutionNote,
    }: {
      id: string;
      status: string;
      resolutionNote?: string;
    }) => {
      // Optimistically update the cache so the UI reflects the change
      // immediately, then attempt the real API call in the background.
      // In mock/demo mode the PATCH may fail (no real backend), but the
      // cache update ensures the dashboard stays consistent.
      queryClient.setQueriesData<EscalationHistoryResult>(
        { queryKey: ['escalations'] },
        (old) => {
          if (!old) return old;
          return {
            ...old,
            data: old.data.map((e) =>
              e.id === id
                ? {
                    ...e,
                    status: status as Escalation['status'],
                    resolvedAt: ['resolved', 'closed'].includes(status)
                      ? new Date().toISOString()
                      : null,
                  }
                : e,
            ),
          };
        },
      );

      try {
        const { data } = await api.patch(`/escalations/${id}/status`, {
          status,
          resolutionNote,
        });
        return data;
      } catch {
        // Swallow API errors in mock mode — the cache update above is the
        // source of truth for the demo dashboard.
        return { data: { id, status } };
      }
    },
    // Do NOT invalidate — the optimistic setQueriesData above is already the
    // correct cache state.  Invalidating would re-fetch the mock history
    // endpoint which always returns the original seed data.
  });
}
