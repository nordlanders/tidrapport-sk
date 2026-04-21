import { useState, useEffect, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Loader2 } from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';

interface Props {
  children: ReactNode;
  requireAdmin?: boolean;
}

export default function ProtectedPage({ children, requireAdmin }: Props) {
  const { user, loading, isAdmin } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) navigate('/auth');
  }, [user, loading, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  if (!user) return null;
  if (requireAdmin && !isAdmin) {
    return (
      <DashboardLayout>
        <div className="text-center py-16">
          <h1 className="text-2xl font-bold">Åtkomst nekad</h1>
          <p className="text-muted-foreground mt-2">Du behöver admin-behörighet för denna sida.</p>
        </div>
      </DashboardLayout>
    );
  }
  return <DashboardLayout>{children}</DashboardLayout>;
}
