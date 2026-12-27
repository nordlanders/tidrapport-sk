import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { canAdjustTimeReports, canViewPortfolio } from '@/lib/portfolio';
import { fetchActiveDeputyAssignments, type DeputyAssignment } from '@/lib/deputy-service';
import { getProjectToday } from '@/lib/project-dates';
import { requiresOrganizationChoice } from '@/lib/organization-choice';

const INACTIVITY_TIMEOUT_MS = 4 * 60 * 60 * 1000;
const MAX_SESSION_DURATION_MS = 8 * 60 * 60 * 1000;
const SESSION_START_KEY = 'session_start_time';
const LAST_ACTIVITY_KEY = 'last_activity_time';
export const REMEMBER_ME_KEY = 'remember_me';

export function isRememberMeEnabled(): boolean {
  try {
    return localStorage.getItem(REMEMBER_ME_KEY) === 'true';
  } catch {
    return false;
  }
}

function isSessionExpiredByPolicy(): boolean {
  try {
    if (isRememberMeEnabled()) return false;
    const now = Date.now();
    const last = localStorage.getItem(LAST_ACTIVITY_KEY);
    if (last && now - parseInt(last, 10) >= INACTIVITY_TIMEOUT_MS) return true;
    const start = localStorage.getItem(SESSION_START_KEY);
    if (start && now - parseInt(start, 10) >= MAX_SESSION_DURATION_MS) return true;
    return false;
  } catch {
    return false;
  }
}

async function enforceSessionPolicy(): Promise<boolean> {
  if (isSessionExpiredByPolicy()) {
    localStorage.removeItem(SESSION_START_KEY);
    localStorage.removeItem(LAST_ACTIVITY_KEY);
    await supabase.auth.signOut();
    return true;
  }
  return false;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  isApprover: boolean;
  isLineManager: boolean;
  isPortfolioManager: boolean;
  /** Administrators, line managers and portfolio managers may open the portfolio overview. */
  canViewPortfolio: boolean;
  /** Administrators and line managers may adjust other people's time reports. */
  canAdjustTimeReports: boolean;
  /** Managers the user reviews time for today as their deputy. Access itself is decided in the database. */
  deputyFor: DeputyAssignment[];
  isDeputy: boolean;
  fullName: string | null;
  mustChangePassword: boolean;
  /** A user created through single sign-on who has not yet said which organization they belong to. */
  mustChooseOrganization: boolean;
  refreshUserMeta: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isApprover, setIsApprover] = useState(false);
  const [isLineManager, setIsLineManager] = useState(false);
  const [isPortfolioManager, setIsPortfolioManager] = useState(false);
  const [deputyFor, setDeputyFor] = useState<DeputyAssignment[]>([]);
  const [fullName, setFullName] = useState<string | null>(null);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [mustChooseOrganization, setMustChooseOrganization] = useState(false);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, sess) => {
      if (sess && isSessionExpiredByPolicy()) {
        // Session är förfallen enligt vår policy – kasta ut direkt
        enforceSessionPolicy();
        setSession(null);
        setUser(null);
        setIsAdmin(false);
        setIsApprover(false);
        setIsLineManager(false);
        setIsPortfolioManager(false);
        setDeputyFor([]);
        setFullName(null);
        setMustChangePassword(false);
        setMustChooseOrganization(false);
        return;
      }
      setSession(sess);
      setUser(sess?.user ?? null);
      if (sess?.user) {
        setTimeout(() => loadUserMeta(sess.user), 0);
      } else {
        setIsAdmin(false);
        setIsApprover(false);
        setIsLineManager(false);
        setIsPortfolioManager(false);
        setDeputyFor([]);
        setFullName(null);
        setMustChangePassword(false);
        setMustChooseOrganization(false);
      }
    });

    (async () => {
      const expired = await enforceSessionPolicy();
      if (expired) {
        setSession(null);
        setUser(null);
        setLoading(false);
        return;
      }
      const { data: { session: sess } } = await supabase.auth.getSession();
      setSession(sess);
      setUser(sess?.user ?? null);
      if (sess?.user) await loadUserMeta(sess.user);
      setLoading(false);
    })();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') enforceSessionPolicy();
    };
    window.addEventListener('focus', onVisibility);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      subscription.unsubscribe();
      window.removeEventListener('focus', onVisibility);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  async function loadUserMeta(account: User) {
    const userId = account.id;
    // The password flag is read through a function that answers only for the caller, never from the profile row.
    const [{ data: roles }, { data: profile }, { data: passwordChangePending }] = await Promise.all([
      supabase.from('user_roles').select('role').eq('user_id', userId),
      supabase
        .from('profiles')
        .select('full_name, organization_id, requested_organization_id')
        .eq('id', userId)
        .maybeSingle(),
      supabase.rpc('password_change_pending'),
    ]);
    setIsAdmin(!!roles?.some((r) => r.role === 'admin'));
    setIsApprover(!!roles?.some((r) => r.role === 'approver'));
    setIsLineManager(!!roles?.some((r) => r.role === 'line_manager'));
    setIsPortfolioManager(!!roles?.some((r) => r.role === 'portfolio_manager'));
    setFullName(profile?.full_name ?? null);
    setMustChangePassword(passwordChangePending === true);
    setMustChooseOrganization(!!profile && requiresOrganizationChoice({
      signUpProvider: account.app_metadata?.provider,
      organizationId: profile.organization_id,
      requestedOrganizationId: profile.requested_organization_id,
      roles: (roles ?? []).map((r) => r.role),
    }));
    // A failed lookup only hides the deputy menu entry; it never grants or removes access.
    setDeputyFor(await fetchActiveDeputyAssignments(userId, getProjectToday()).catch(() => []));
  }

  const roleNames = [isAdmin && 'admin', isLineManager && 'line_manager', isPortfolioManager && 'portfolio_manager']
    .filter((role): role is string => Boolean(role));

  const refreshUserMeta = async () => {
    if (user) await loadUserMeta(user);
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error };
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/`,
        data: { full_name: fullName },
      },
    });
    return { error };
  };

  const signOut = async () => {
    localStorage.removeItem(REMEMBER_ME_KEY);
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        isAdmin,
        isApprover,
        isLineManager,
        isPortfolioManager,
        canViewPortfolio: canViewPortfolio(roleNames),
        canAdjustTimeReports: canAdjustTimeReports(roleNames),
        deputyFor,
        isDeputy: deputyFor.length > 0,
        fullName,
        mustChangePassword,
        mustChooseOrganization,
        refreshUserMeta,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
