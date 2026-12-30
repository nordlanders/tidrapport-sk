import { useSearchParams } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { ManualView } from '@/components/help/manual-view';
import { IntroductionVideo } from '@/components/help/introduction-video';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/hooks/useAuth';
import { manualFilms } from '@/lib/introduction-media';
import { readableManuals, type ManualKind } from '@/lib/manual-access';

const MANUAL_TEXTS: Record<ManualKind, { tab: string; title: string; description: string }> = {
  user: { tab: 'Användare', title: 'Användarmanual', description: 'Så registrerar, skickar in och följer du upp din egen tid.' },
  manager: { tab: 'Chef', title: 'Manual för chefer', description: 'Så granskar du tid, följer upp medarbetare och lägger upp vikarier.' },
  economy: { tab: 'Ekonomi', title: 'Manual för ekonomi', description: 'Så ser du vilka tidrapporter som saknas innan månaden är klar.' },
  portfolio: { tab: 'Projektportfölj', title: 'Manual för projektportfölj', description: 'Så följer du utvecklingsprojektens timbudget, tid och kostnad.' },
  admin: { tab: 'Administratör', title: 'Administratörsmanual', description: 'Så underhåller du användare, projekt och konfigurationsdata.' },
};

export default function HelpPage() {
  const { user, isAdmin, isLineManager, isApprover, isEconomy, isPortfolioManager, isDeputy } = useAuth();
  const [params, setParams] = useSearchParams();
  const roles = [
    ...(isAdmin ? ['admin'] : []),
    ...(isLineManager ? ['line_manager'] : []),
    ...(isApprover ? ['approver'] : []),
    ...(isEconomy ? ['economy'] : []),
    ...(isPortfolioManager ? ['portfolio_manager'] : []),
  ];
  const manuals = readableManuals({ roles, isDeputy });
  const selected = manuals.find((manual) => manual === params.get('manual')) ?? 'user';
  const { title, description } = MANUAL_TEXTS[selected];
  const film = manualFilms[selected];

  function selectManual(value: string) {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value === 'user') next.delete('manual');
      else next.set('manual', value);
      return next;
    }, { replace: true });
  }

  const content = (
    <div className="space-y-6">
      {film && (
        <section aria-labelledby="manual-film-heading" className="flex flex-col gap-[var(--sk-spacing-16)]">
          <h2 id="manual-film-heading" className="text-h4-md font-header text-dark-primary">{film.heading}</h2>
          <p className="text-small text-dark-secondary">{film.description}</p>
          <IntroductionVideo key={selected} source={film.source} captions={film.captions} poster={film.poster} label={film.heading} />
        </section>
      )}
      <ManualView manual={selected} enabled={Boolean(user)} />
    </div>
  );

  return (
    <ProtectedPage>
      <div className="space-y-6 fade-in max-w-4xl">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-3">
            <BookOpen className="h-7 w-7 shrink-0 text-primary" />
            {title}
          </h1>
          <p className="text-muted-foreground mt-1">{description}</p>
        </div>
        {manuals.length > 1 ? (
          <Tabs value={selected} onValueChange={selectManual}>
            <TabsList aria-label="Välj manual" className="h-auto flex-wrap justify-start">
              {manuals.map((manual) => <TabsTrigger key={manual} value={manual}>{MANUAL_TEXTS[manual].tab}</TabsTrigger>)}
            </TabsList>
            <TabsContent value={selected} className="mt-6">{content}</TabsContent>
          </Tabs>
        ) : content}
      </div>
    </ProtectedPage>
  );
}
