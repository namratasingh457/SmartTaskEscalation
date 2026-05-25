'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

const DEV_TOKEN = 'dev-admin-token';

export default function LoginPage() {
  const [token, setToken] = useState('');
  const router = useRouter();

  useEffect(() => {
    if (localStorage.getItem('stee_token')) {
      router.push('/dashboard');
    }
  }, [router]);

  const handleLogin = (t: string) => {
    const cleaned = t.replace(/^Bearer\s+/i, '').trim();
    if (!cleaned) return;
    localStorage.setItem('stee_token', cleaned);
    router.push('/dashboard');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 w-full max-w-md">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center">
            <span className="text-white font-bold">SE</span>
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900 leading-tight">
              Task Escalation Engine
            </h1>
            <p className="text-xs text-gray-500">Smart escalation dashboard</p>
          </div>
        </div>

        <p className="text-sm text-gray-600 mb-5">
          Paste your JWT Bearer token to sign in.
        </p>

        <div className="space-y-3">
          <textarea
            className="w-full border border-gray-300 rounded-lg p-3 text-sm font-mono resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            rows={4}
            placeholder="eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9..."
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />

          <button
            onClick={() => handleLogin(token)}
            disabled={!token.trim()}
            className="w-full bg-blue-600 text-white py-2.5 rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Sign In
          </button>

          {process.env.NODE_ENV === 'development' && (
            <button
              onClick={() => handleLogin(DEV_TOKEN)}
              className="w-full border border-gray-300 text-gray-700 py-2.5 rounded-lg font-medium hover:bg-gray-50 transition-colors text-sm"
            >
              Dev Login (admin · no JWT needed)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
