import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Auth from './Auth';

const { signInWithOAuth, toast, signIn } = vi.hoisted(() => ({
  signInWithOAuth: vi.fn(), toast: vi.fn(), signIn: vi.fn(),
}));
vi.mock('@/integrations/lovable', () => ({ lovable: { auth: { signInWithOAuth } } }));
vi.mock('@/hooks/useAuth', () => ({
  REMEMBER_ME_KEY: 'remember_me',
  useAuth: () => ({ user: null, signIn, signUp: vi.fn() }),
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
});

describe('Microsoft sign-in', () => {
  it('starts Microsoft independently of email fields with a public same-origin return URL', async () => {
    signInWithOAuth.mockResolvedValue({ redirected: true });
    render(<MemoryRouter><Auth /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Logga in med Microsoft' }));
    await waitFor(() => expect(signInWithOAuth).toHaveBeenCalledWith('microsoft', {
      redirect_uri: `${window.location.origin}/auth`,
    }));
    expect(signIn).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Ansluter till Microsoft…' })).toBeDisabled();
    expect(toast).not.toHaveBeenCalled();
  });

  it('shows a safe error and allows retry after cancellation or failure', async () => {
    signInWithOAuth.mockResolvedValueOnce({ error: new Error('provider failure') })
      .mockRejectedValueOnce(new Error('popup closed'));
    render(<MemoryRouter><Auth /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Logga in med Microsoft' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith({
      title: 'Inloggning misslyckades',
      description: 'Det gick inte att logga in med Microsoft. Försök igen.',
      variant: 'destructive',
    }));
    const button = screen.getByRole('button', { name: 'Logga in med Microsoft' });
    expect(button).toBeEnabled();
    fireEvent.click(button);
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(2));
    expect(button).toBeEnabled();
  });
});