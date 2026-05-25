import { NextResponse } from 'next/server';

// Valid status state machine (mirrors the backend)
const VALID_TRANSITIONS: Record<string, string[]> = {
  open: ['acknowledged', 'resolved'],
  acknowledged: ['resolved', 'closed'],
  resolved: ['closed'],
  closed: [],
};

// In-memory store: pre-seeded with the dummy data initial statuses
const overrides: Record<string, { status: string; resolvedAt: string | null }> = {
  'esc-001': { status: 'open',         resolvedAt: null },
  'esc-002': { status: 'open',         resolvedAt: null },
  'esc-003': { status: 'open',         resolvedAt: null },
  'esc-004': { status: 'acknowledged', resolvedAt: null },
  'esc-005': { status: 'acknowledged', resolvedAt: null },
  'esc-006': { status: 'resolved',     resolvedAt: null },
  'esc-007': { status: 'resolved',     resolvedAt: null },
  'esc-008': { status: 'closed',       resolvedAt: null },
  'esc-009': { status: 'closed',       resolvedAt: null },
  'esc-010': { status: 'closed',       resolvedAt: null },
};

// Handles PATCH /api/v1/escalations/[id]/status
// catchAll receives the path segments after /escalations/
// e.g. ['esc-006', 'status']
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ catchAll: string[] }> },
) {
  const segments = (await params).catchAll;

  // Only handle paths of the form /<id>/status
  if (segments.length !== 2 || segments[1] !== 'status') {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const id = segments[0];
  const body = await request.json();
  const { status } = body as { status: string; resolutionNote?: string };

  if (!status) {
    return NextResponse.json({ error: 'status is required' }, { status: 400 });
  }

  const current = overrides[id]?.status ?? 'open';
  const allowed = VALID_TRANSITIONS[current] ?? [];

  if (!allowed.includes(status)) {
    return NextResponse.json(
      { error: `Invalid transition from "${current}" to "${status}"` },
      { status: 422 },
    );
  }

  overrides[id] = {
    status,
    resolvedAt: ['resolved', 'closed'].includes(status) ? new Date().toISOString() : null,
  };

  return NextResponse.json({ data: { id, ...overrides[id] } });
}
