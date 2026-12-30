import { useEffect, ReactNode } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Loader2 } from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { IntroductionWelcome } from '@/components/help/introduction-welcome';
import { introductionMedia } from '@/lib/introduction-media';

interface Props {
  children: ReactNode;
  requireAdmin?: boolean;
  requireApproverOrAdmin?: boolean;
  /** Administrators and line managers. */
  requireManagerOrAdmin?: boolean;
  /** Administrators, line managers and portfolio managers. */
  requirePortfolio?: boolean;
  /** Administrators, line managers and the economy role. */
  requireApprovalReport?: boolean;
  /** Administrators, approvers and line managers: those who may appoint a deputy. */
  requireDeputyAdmin?: boolean;
}

export default function ProtectedPage({ children, requireAdmin, requireApproverOrAdmin, requireManagerOrAdmin, requirePortfolio, requireApprovalReport, requireDeputyAdmin }: Props) {
  const { user, loading, isAdmin, isApprover, isLineManager, canViewPortfolio, canViewApprovalReport, canAdjustTimeReports, isDeputy, mustChangePassword, mustChooseOrganization } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!loading && !user) navigate('/', { replace: true });
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!loading && user && mustChangePassword && location.pathname !== '/change-password') {
      navigate('/change-password', { replace: true });
    }
  }, [loading, user, mustChangePassword, location.pathname, navigate]);

  useEffect(() => {
    if (!loading && user && !mustChangePassword && mustChooseOrganization) {
      navigate('/choose-organization', { replace: true });
    }
  }, [loading, user, mustChangePassword, mustChooseOrganization, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  if (!user) return null;
  if (mustChangePassword || mustChooseOrganization) return null;
  const denied =
    (requireAdmin && !isAdmin) ||
    (requireApproverOrAdmin && !isAdmin && !isApprover && !isLineManager && !isDeputy) ||
    (requireDeputyAdmin && !isAdmin && !isApprover && !isLineManager) ||
    (requireManagerOrAdmin && !canAdjustTimeReports) ||
    (requirePortfolio && !canViewPortfolio) ||
    (requireApprovalReport && !canViewApprovalReport);
  if (denied) {
    return (
      <DashboardLayout>
        <div className="text-center py-16">
          <h1 className="text-2xl font-bold">Åtkomst nekad</h1>
          <p className="text-muted-foreground mt-2">Du har inte behörighet för denna sida.</p>
        </div>
      </DashboardLayout>
    );
  }
  return (
    <DashboardLayout>
      <IntroductionWelcome userId={user.id} {...introductionMedia} />
      {children}
    </DashboardLayout>
  );
}
