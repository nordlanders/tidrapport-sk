import { Link } from 'react-router-dom';
import { ConfirmDialog } from '@/design-system/sundsvall-design-system-e0288b';
import { useIntroduction } from '@/hooks/use-introduction';
import { IntroductionVideo } from './introduction-video';

interface IntroductionWelcomeProps {
  userId: string;
  source: string;
  captions: string;
  poster?: string;
}

export function IntroductionWelcome({ userId, source, captions, poster }: IntroductionWelcomeProps) {
  const { pending, query, completion } = useIntroduction(userId);
  if (query.error) return <p role="alert">Introduktionen kunde inte hämtas. Du hittar filmen under <Link to="/help">Manual</Link>.</p>;
  if (!pending) return null;
  const finish = () => {
    if (!completion.isPending) completion.mutate(userId);
  };
  return (
    <ConfirmDialog
      show
      title="Välkommen till Tidrapportering"
      confirmLabel="Fortsätt"
      cancelLabel="Se senare"
      loading={completion.isPending}
      onConfirm={finish}
      onCancel={finish}
      message={
        <div className="flex flex-col gap-[var(--sk-spacing-16)]">
          <p>Se den korta introduktionen och lär dig registrera och skicka in din tid. Starta filmen när du är redo.</p>
          <IntroductionVideo source={source} captions={captions} poster={poster} />
          <p>Filmen finns alltid kvar under Manual. Det här välkomstfönstret visas bara en gång.</p>
          {completion.error && <p role="alert">{completion.error.message}</p>}
        </div>
      }
    />
  );
}