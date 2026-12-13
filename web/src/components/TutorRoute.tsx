import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { homePath } from '../lib/homePath';

export function TutorRoute({ children }: { children: ReactNode }) {
  const { session, user, loading } = useAuth();
  if (loading) return <p className="p-8 text-center text-[var(--mute)]">Memuat...</p>;
  if (!session || !user) return <Navigate to="/login" replace />;
  if (user.role !== 'tutor') return <Navigate to={homePath(user.role) ?? '/login'} replace />;
  return <>{children}</>;
}
