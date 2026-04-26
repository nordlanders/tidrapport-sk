import { useEffect } from 'react';

/**
 * Varnar användaren om det finns osparade ändringar.
 * - Hanterar tab close / refresh via `beforeunload`.
 * - Hanterar in-app navigering genom att fånga klick på <a>-länkar
 *   och visa en confirm-dialog innan navigering sker.
 */
export function useUnsavedChangesWarning(
  enabled: boolean,
  message = 'Du har osparade ändringar. Vill du lämna sidan ändå?'
) {
  useEffect(() => {
    if (!enabled) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      // Vissa webbläsare kräver att returnValue sätts
      e.returnValue = message;
      return message;
    };

    const handleClickCapture = (e: MouseEvent) => {
      // Bara vänsterklick utan modifier-tangenter
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const anchor = target.closest('a') as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href) return;
      // Hoppa över rena hash-länkar och externa download-länkar utan navigering
      if (href.startsWith('#')) return;
      // Tillåt target=_blank
      if (anchor.target && anchor.target !== '_self') return;

      // Om vi redan är på samma path, ingen navigering — släpp igenom
      try {
        const url = new URL(href, window.location.href);
        if (
          url.origin === window.location.origin &&
          url.pathname === window.location.pathname &&
          url.search === window.location.search
        ) {
          return;
        }
      } catch {
        // ignorera ogiltiga URL:er
      }

      const ok = window.confirm(message);
      if (!ok) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const handlePopState = (_e: PopStateEvent) => {
      const ok = window.confirm(message);
      if (!ok) {
        // Tryck tillbaka användaren framåt igen för att avbryta back-navigeringen
        history.pushState(null, '', window.location.href);
      }
    };

    // Skjut in en history-entry så popstate triggas vid Back
    history.pushState(null, '', window.location.href);

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('click', handleClickCapture, true);
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('click', handleClickCapture, true);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [enabled, message]);
}
