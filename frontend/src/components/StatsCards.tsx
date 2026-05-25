import type { Escalation } from '@/hooks/useEscalations';

const STAT_CONFIG = [
  { label: 'Total', filter: () => true, color: 'text-gray-900' },
  { label: 'Open', filter: (e: Escalation) => e.status === 'open', color: 'text-red-600' },
  {
    label: 'Acknowledged',
    filter: (e: Escalation) => e.status === 'acknowledged',
    color: 'text-yellow-600',
  },
  {
    label: 'Resolved',
    filter: (e: Escalation) => e.status === 'resolved',
    color: 'text-green-600',
  },
] as const;

export default function StatsCards({ escalations }: { escalations: Escalation[] }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
      {STAT_CONFIG.map(({ label, filter, color }) => (
        <div key={label} className="bg-white rounded-xl border border-gray-200 p-5">
          <p className="text-sm text-gray-500">{label}</p>
          <p className={`text-3xl font-bold mt-1 ${color}`}>
            {escalations.filter(filter).length}
          </p>
        </div>
      ))}
    </div>
  );
}
