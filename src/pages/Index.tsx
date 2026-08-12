import { Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import Auth from './Auth';
import TimePage from './TimePage';

/**
 * Startsidan visar inloggningsformuläret direkt när ingen är inloggad,
 * utan omdirigering till /auth.
 */
export function Index() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return user ? <TimePage /> : <Auth />;
}
