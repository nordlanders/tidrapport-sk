import { BookOpen } from 'lucide-react';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { ManualView } from '@/components/help/manual-view';
import { useAuth } from '@/hooks/useAuth';
import { IntroductionVideo } from '@/components/help/introduction-video';
import { introductionMedia } from '@/lib/introduction-media';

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
        <section aria-labelledby="introduction-heading" className="flex flex-col gap-[var(--sk-spacing-16)]">
          <h2 id="introduction-heading" className="text-h4-md font-header text-dark-primary">Kom igång med Tidrapportering</h2>
          <p className="text-small text-dark-secondary">En introduktion på mindre än tre minuter med svensk berättarröst och textning.</p>
          <IntroductionVideo {...introductionMedia} />
        </section>
        <ManualView manual="user" enabled={Boolean(user)} />
      </div>
    </ProtectedPage>
  );
}
