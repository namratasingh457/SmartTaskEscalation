type EscalationStatus = 'open' | 'acknowledged' | 'resolved' | 'closed';
type EscalationLevel = 'L1' | 'L2' | 'L3';

const STATUS_STYLES: Record<EscalationStatus, string> = {
  open: 'bg-red-100 text-red-700',
  acknowledged: 'bg-yellow-100 text-yellow-700',
  resolved: 'bg-green-100 text-green-700',
  closed: 'bg-gray-100 text-gray-600',
};

const LEVEL_STYLES: Record<EscalationLevel, string> = {
  L1: 'bg-blue-100 text-blue-700',
  L2: 'bg-orange-100 text-orange-700',
  L3: 'bg-red-100 text-red-800',
};

export function StatusBadge({ status }: { status: EscalationStatus }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}

export function LevelBadge({ level }: { level: EscalationLevel }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${LEVEL_STYLES[level]}`}
    >
      {level}
    </span>
  );
}
