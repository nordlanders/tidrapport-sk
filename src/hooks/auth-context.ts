import { createContext } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { DeputyAssignment } from '@/lib/deputy-service';

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  isApprover: boolean;
  isLineManager: boolean;
  isPortfolioManager: boolean;
  isEconomy: boolean;
  /** Administrators, line managers and the economy role may open the monthly approval report. */
  canViewApprovalReport: boolean;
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

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

