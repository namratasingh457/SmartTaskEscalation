'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Header from '@/components/Header';
import StatsCards from '@/components/StatsCards';
import EscalationTable from '@/components/EscalationTable';
import { useEscalationHistory } from '@/hooks/useEscalations';

export default function DashboardPage() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setMounted(true);
    if (!localStorage.getItem('stee_token')) {
      router.push('/login');
    }
  }, [router]);

  const { data, isLoading, error } = useEscalationHistory(page);

  // Avoid SSR/hydration mismatch from localStorage read
  if (!mounted) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page heading */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Escalation Dashboard</h1>
          <p className="text-gray-500 text-sm mt-1">
            Real-time view of task escalations · auto-refreshes every 30 s
          </p>
        </div>

        {/* Backend connectivity error */}
        {error && (() => {
          const status = (error as { response?: { status: number } }).response?.status;
          const isServerError = status && status >= 500;
          return (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 mb-6 text-sm">
              {isServerError ? (
                <><strong>Backend error (500).</strong> The API is running but returned an error — PostgreSQL is likely not connected. Start a local database or check the backend logs.</>
              ) : (
                <><strong>Cannot reach backend.</strong> Make sure the API server is running on port 3000 (<code className="bg-red-100 px-1 rounded">npm run dev</code> in the project root).</>
              )}
            </div>
          );
        })()}

        {/* Stats row */}
        <StatsCards escalations={data?.data ?? []} />

        {/* Escalation table */}
        <div className="mt-8">
          <EscalationTable
            escalations={data?.data ?? []}
            meta={data?.meta}
            isLoading={isLoading}
            page={page}
            onPageChange={setPage}
          />
        </div>
      </main>
    </div>
  );
}
