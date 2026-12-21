import { BookOpen } from 'lucide-react';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { ManualView } from '@/components/help/manual-view';
import { useAuth } from '@/hooks/useAuth';

export default function HelpPage() {
  const { user } = useAuth();
  return (
    <ProtectedPage>
      <div className="space-y-6 fade-in max-w-4xl">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <BookOpen className="h-7 w-7 text-primary" />
            Användarmanual
          </h1>
          <p className="text-muted-foreground mt-1">
            En kort guide som hjälper dig komma igång med tidrapporteringen.
          </p>
        </div>
        <ManualView manual="user" enabled={Boolean(user)} />
      </div>
    </ProtectedPage>
  );
}
