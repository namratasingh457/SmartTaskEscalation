'use client';

import { useState } from 'react';
import { StatusBadge, LevelBadge } from './StatusBadge';
import type { Escalation } from '@/hooks/useEscalations';
import { useUpdateEscalationStatus } from '@/hooks/useEscalations';

interface Meta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface Props {
  escalations: Escalation[];
  meta?: Meta;
  isLoading: boolean;
  page: number;
  onPageChange: (page: number) => void;
}

const VALID_NEXT_STATUSES: Record<string, string[]> = {
  open: ['acknowledged', 'resolved'],
  acknowledged: ['resolved', 'closed'],
  resolved: ['closed'],
  closed: [],
};

export default function EscalationTable({
  escalations,
  meta,
  isLoading,
  page,
  onPageChange,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newStatus, setNewStatus] = useState('');
  const [note, setNote] = useState('');
  const { mutate: updateStatus, isPending } = useUpdateEscalationStatus();

  const startEdit = (e: Escalation) => {
    setEditingId(e.id);
    setNewStatus(VALID_NEXT_STATUSES[e.status]?.[0] ?? '');
    setNote('');
  };

  const handleSave = (id: string) => {
    updateStatus(
      { id, status: newStatus, resolutionNote: note || undefined },
      { onSuccess: () => setEditingId(null) },
    );
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-gray-400 animate-pulse">
        Loading escalations...
      </div>
    );
  }

  if (!escalations.length) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
        <p className="text-gray-500 font-medium">No escalations found</p>
        <p className="text-gray-400 text-sm mt-1">
          Escalations appear here when tasks become overdue.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      {/* Table header */}
      <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
        <h2 className="font-semibold text-gray-900">Escalation History</h2>
        {meta && <span className="text-sm text-gray-500">{meta.total} total</span>}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {['Task ID', 'Level', 'Status', 'Reason', 'Triggered', 'Actions'].map((h) => (
                <th
                  key={h}
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {escalations.map((e) => {
              const nextStatuses = VALID_NEXT_STATUSES[e.status] ?? [];
              const isEditing = editingId === e.id;

              return (
                <tr key={e.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 font-mono text-xs text-gray-600">
                    {e.taskId.slice(0, 8)}…
                  </td>
                  <td className="px-6 py-4">
                    <LevelBadge level={e.level} />
                  </td>
                  <td className="px-6 py-4">
                    {isEditing ? (
                      <select
                        value={newStatus}
                        onChange={(ev) => setNewStatus(ev.target.value)}
                        className="border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        {nextStatuses.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <StatusBadge status={e.status} />
                    )}
                  </td>
                  <td className="px-6 py-4 max-w-xs truncate text-gray-600" title={e.reason}>
                    {e.reason}
                  </td>
                  <td className="px-6 py-4 text-gray-500 whitespace-nowrap">
                    {new Date(e.triggeredAt).toLocaleString()}
                  </td>
                  <td className="px-6 py-4">
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder="Note (optional)"
                          value={note}
                          onChange={(ev) => setNote(ev.target.value)}
                          className="border border-gray-300 rounded px-2 py-1 text-xs w-28 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <button
                          onClick={() => handleSave(e.id)}
                          disabled={isPending || !newStatus}
                          className="text-xs bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 disabled:opacity-50"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="text-xs text-gray-500 hover:text-gray-800"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      nextStatuses.length > 0 && (
                        <button
                          onClick={() => startEdit(e)}
                          className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                        >
                          Update Status
                        </button>
                      )
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {meta && meta.totalPages > 1 && (
        <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
          <span className="text-sm text-gray-500">
            Page {meta.page} of {meta.totalPages}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
              className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50"
            >
              Previous
            </button>
            <button
              onClick={() => onPageChange(page + 1)}
              disabled={page >= meta.totalPages}
              className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
