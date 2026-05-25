import { create } from 'zustand';

interface AuthState {
  token: string | null;
  login: (token: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: typeof window !== 'undefined' ? localStorage.getItem('stee_token') : null,
  login: (token) => {
    localStorage.setItem('stee_token', token);
    set({ token });
  },
  logout: () => {
    localStorage.removeItem('stee_token');
    set({ token: null });
  },
}));
