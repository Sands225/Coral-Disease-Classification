// ============================================================
// useAuth hook — auth state dengan React Query
// ============================================================

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getMe } from '../lib/api';
import { isAuthenticated, clearToken, setToken } from '../lib/auth';
import type { User } from '../lib/types';

export function useAuth() {
  const queryClient = useQueryClient();

  const {
    data: user,
    isLoading,
    error,
  } = useQuery<User>({
    queryKey: ['me'],
    queryFn: getMe,
    enabled: isAuthenticated(),
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 menit
  });

  function logout() {
    clearToken();
    queryClient.clear();
    window.location.href = '/login';
  }

  function logoutAdmin() {
    clearToken();
    queryClient.clear();
    window.location.href = '/admin/login';
  }

  function saveToken(token: string) {
    setToken(token);
    queryClient.invalidateQueries({ queryKey: ['me'] });
  }

  return {
    user,
    isLoading,
    error,
    isAuthenticated: isAuthenticated(),
    logout,
    logoutAdmin,
    saveToken,
  };
}
