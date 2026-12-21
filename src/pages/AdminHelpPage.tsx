import { Shield } from 'lucide-react';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { ManualView } from '@/components/help/manual-view';
import { useAuth } from '@/hooks/useAuth';

export default function AdminHelpPage() {
  const { user, isAdmin } = useAuth();
  return (
    <ProtectedPage requireAdmin>
      <div className="space-y-6 fade-in max-w-4xl">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Shield className="h-7 w-7 text-primary" />
            Administratörsmanual
          </h1>
          <p className="text-muted-foreground mt-1">
            Översikt av administrationsfunktionerna i tidrapporteringen.
          </p>
        </div>
        <ManualView manual="admin" enabled={Boolean(user) && isAdmin} />
      </div>
    </ProtectedPage>
  );
}
