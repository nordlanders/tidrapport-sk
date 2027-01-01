import { ReactNode, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { canChangeLocalPassword } from '@/lib/password-identity';
import { useTheme } from '@/hooks/useTheme';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import Footer from '@/components/layout/Footer';
import { usePendingApprovalCount } from '@/hooks/use-pending-approvals';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from '@/components/ui/dropdown-menu';
import {
  Banknote, Clock, Settings, Users, UsersRound, LogOut, Menu, X, BarChart3,
  ChevronDown, Shield, FileCheck, Building2, FolderKanban, FileSpreadsheet, ListChecks, CalendarOff, Timer, CalendarX, BookOpen, HelpCircle, Wrench, History, KeyRound, User as UserIcon, Sun, Moon, Monitor, Briefcase, UserCog, UserCheck, ScrollText, Server, Mail
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface DashboardLayoutProps { children: ReactNode; }

const mainNavItems = [
  { href: '/', icon: Clock, label: 'Tidregistrering' },
  { href: '/help', icon: BookOpen, label: 'Manual' },
];

const reportNavItems = [
  { href: '/reports?view=export', label: 'Export', icon: FileSpreadsheet },
  { href: '/reports?view=customer', label: 'Per kund', icon: Building2 },
  { href: '/reports?view=project', label: 'Per projekt', icon: FolderKanban },
  { href: '/reports?view=user', label: 'Per användare', icon: Users },
  { href: '/reports?view=overview', label: 'Översikt', icon: BarChart3 },
];

const portfolioReportNavItem = { href: '/portfolio', label: 'Projektportfölj', icon: Briefcase };
const monthlyApprovalReportNavItem = { href: '/reports/monthly-approval', label: 'Månadsuppföljning', icon: FileCheck };

const adminNavItems = [
  { href: '/admin/users', icon: Users, label: 'Användare' },
  { href: '/admin/billing-export', icon: FileSpreadsheet, label: 'Debiteringsexport' },
  { href: '/admin/history', icon: History, label: 'Historik' },
  { href: '/admin/projects', icon: FolderKanban, label: 'Projekt' },
  { href: '/admin/audit-log', icon: ScrollText, label: 'Revisionslogg' },
];

const configurationNavItems = [
  { href: '/admin/activities', icon: ListChecks, label: 'Aktiviteter' },
  { href: '/admin/object-activities', icon: ListChecks, label: 'Aktiviteter giltiga för objekt' },
  { href: '/admin/activity-types', icon: ListChecks, label: 'Aktivitetstyper' },
  { href: '/admin/service-type-mappings', icon: ListChecks, label: 'Tjänstetypskopplingar' },
  { href: '/admin/email-settings', icon: Mail, label: 'E-postserver' },
  { href: '/admin/absence', icon: CalendarOff, label: 'Frånvaro' },
  { href: '/admin/customers', icon: Building2, label: 'Kunder' },
  { href: '/admin/bridge-days', icon: CalendarX, label: 'Klämdagar' },
  { href: '/admin/help', icon: HelpCircle, label: 'Manual (admin)' },
  { href: '/admin/objects', icon: Server, label: 'Objekt och CI' },
  { href: '/admin/organizations', icon: Building2, label: 'Organisationer' },
  { href: '/admin/teams', icon: UsersRound, label: 'Team' },
  { href: '/admin/time-types', icon: Timer, label: 'Tidstyper' },
  { href: '/admin/hourly-rates', icon: Banknote, label: 'Timpriser' },
];

// Approval and adjustment belong to managers; the administration menu holds system maintenance only.
const managerNavItems = [
  { href: '/admin/approvals', icon: FileCheck, label: 'Godkännanden' },
  { href: '/admin/adjust', icon: Wrench, label: 'Justera tidrapport' },
  { href: '/admin/employees', icon: Users, label: 'Mina anställda' },
  { href: '/admin/deputies', icon: UserCheck, label: 'Vikarier' },
];
// Administrators already have Projekt in the administration menu.
const managerProjectNavItem = { href: '/admin/projects', icon: FolderKanban, label: 'Projekt' };

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const { user, signOut, isAdmin, isApprover, isLineManager, isPortfolioManager, isEconomy, canViewPortfolio, canViewApprovalReport, canAdjustTimeReports, isDeputy } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { theme, setTheme } = useTheme();

  const canApprove = isAdmin || isApprover || isLineManager || isDeputy;
  const pendingCount = usePendingApprovalCount(user?.id, canApprove);
  const reportItems = [
    ...(isAdmin ? reportNavItems : [{ href: '/reports?view=week-grid', label: 'Min rapport', icon: BarChart3 }]),
    ...(canViewApprovalReport ? [monthlyApprovalReportNavItem] : []),
    ...(canViewPortfolio ? [portfolioReportNavItem] : []),
  ];
  const hasReportMenu = isAdmin || canViewPortfolio || canViewApprovalReport;
  const reportsActive = location.pathname === '/reports' || location.pathname === '/reports/monthly-approval' || location.pathname === '/portfolio';

  const roleLabel = isAdmin ? 'Admin' : isLineManager ? 'Linjechef' : isApprover ? 'Godkännare' : isPortfolioManager ? 'Projektportföljansvarig' : isEconomy ? 'Ekonomi' : isDeputy ? 'Vikarie' : null;
  const managerItems = isAdmin
    ? managerNavItems
    : [...managerNavItems.slice(0, 2), managerProjectNavItem, ...managerNavItems.slice(2)];
  const managerMenuActive = managerItems.some((item) => location.pathname === item.href);
  const pendingBadge = pendingCount > 0 ? (
    <Badge
      variant="default"
      className="h-[var(--sk-spacing-20)] min-w-[var(--sk-spacing-20)] justify-center rounded-full bg-warning px-[var(--sk-spacing-6)] text-warning-foreground"
      aria-label={`${pendingCount} väntande godkännanden`}
    >
      {pendingCount}
    </Badge>
  ) : null;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-50 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
        <div className="container flex h-[var(--sk-spacing-64)] items-center justify-between px-[var(--sk-spacing-16)]">
          <div className="flex items-center gap-[var(--sk-spacing-12)]">
            <button
              className="lg:hidden p-[var(--sk-spacing-8)] rounded-md hover:bg-muted"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="h-[var(--sk-spacing-20)] w-[var(--sk-spacing-20)]" /> : <Menu className="h-[var(--sk-spacing-20)] w-[var(--sk-spacing-20)]" />}
            </button>
            <Link to="/" className="flex items-center gap-[var(--sk-spacing-8)] hover:opacity-80 transition-opacity">
              <div className="p-[var(--sk-spacing-8)] rounded-lg bg-primary">
                <Clock className="h-[var(--sk-spacing-20)] w-[var(--sk-spacing-20)] text-primary-foreground" />
              </div>
              <span className="font-semibold text-large hidden sm:block lg:hidden 2xl:block">Tidrapportering</span>
            </Link>
          </div>

          <nav className="hidden lg:flex items-center gap-[var(--sk-spacing-4)]">
            {mainNavItems.map((item) => {
              const isActive = location.pathname === item.href;
              return (
                <Link key={item.href} to={item.href}>
                  <Button
                    variant={isActive ? 'secondary' : 'ghost'}
                    className={cn('gap-[var(--sk-spacing-8)] font-normal', isActive && 'bg-primary/10 text-primary hover:bg-primary/15')}
                  >
                    <item.icon className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)]" />
                    {item.label}
                  </Button>
                </Link>
              );
            })}

            {hasReportMenu ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant={reportsActive ? 'secondary' : 'ghost'}
                    className={cn('gap-[var(--sk-spacing-8)] font-normal', reportsActive && 'bg-primary/10 text-primary hover:bg-primary/15')}
                  >
                    <BarChart3 className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)]" />
                    Rapporter
                    <ChevronDown className="h-[var(--sk-spacing-12)] w-[var(--sk-spacing-12)]" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="bg-popover z-50">
                  {reportItems.map((item) => (
                    <DropdownMenuItem key={item.href} asChild>
                      <Link to={item.href} className="flex items-center gap-[var(--sk-spacing-8)] cursor-pointer">
                        <item.icon className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)]" />
                        {item.label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Link to="/reports?view=week-grid">
                <Button
                  variant={reportsActive ? 'secondary' : 'ghost'}
                  className={cn('gap-[var(--sk-spacing-8)] font-normal', reportsActive && 'bg-primary/10 text-primary hover:bg-primary/15')}
                >
                  <BarChart3 className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)]" />
                  Rapporter
                </Button>
              </Link>
            )}

            {canAdjustTimeReports ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant={managerMenuActive ? 'secondary' : 'ghost'}
                    className={cn('gap-[var(--sk-spacing-8)] font-normal', managerMenuActive && 'bg-primary/10 text-primary hover:bg-primary/15')}
                  >
                    <UserCog className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)]" />
                    Chef
                    {pendingBadge}
                    <ChevronDown className="h-[var(--sk-spacing-12)] w-[var(--sk-spacing-12)]" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="bg-popover z-50">
                  {managerItems.map((item) => (
                    <DropdownMenuItem key={item.href} asChild>
                      <Link to={item.href} className="flex items-center gap-[var(--sk-spacing-8)] cursor-pointer">
                        <item.icon className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)]" />
                        <span className="flex-1">{item.label}</span>
                        {item.href === '/admin/approvals' && pendingBadge}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : isApprover || isDeputy ? (
              <Link to="/admin/approvals">
                <Button
                  variant={location.pathname === '/admin/approvals' ? 'secondary' : 'ghost'}
                  className={cn('gap-[var(--sk-spacing-8)] font-normal', location.pathname === '/admin/approvals' && 'bg-primary/10 text-primary hover:bg-primary/15')}
                >
                  <FileCheck className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)]" />
                  Godkännanden
                  {pendingBadge}
                </Button>
              </Link>
            ) : null}

            {isAdmin && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant={adminNavItems.some(item => location.pathname === item.href) ? 'secondary' : 'ghost'}
                    className={cn('gap-[var(--sk-spacing-8)] font-normal', adminNavItems.some(item => location.pathname === item.href) && 'bg-primary/10 text-primary hover:bg-primary/15')}
                  >
                    <Shield className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)]" />
                    Administration
                    <ChevronDown className="h-[var(--sk-spacing-12)] w-[var(--sk-spacing-12)]" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="bg-popover z-50">
                  {adminNavItems.map((item) => (
                    <DropdownMenuItem key={item.href} asChild>
                      <Link to={item.href} className="flex items-center gap-[var(--sk-spacing-8)] cursor-pointer">
                        <item.icon className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)]" />
                        <span className="flex-1">{item.label}</span>
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {isAdmin && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant={configurationNavItems.some((item) => location.pathname === item.href) ? 'secondary' : 'ghost'}
                    className="gap-[var(--sk-spacing-8)] font-normal"
                  >
                    <Settings className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)]" />
                    Konfigurationsdata
                    <ChevronDown className="h-[var(--sk-spacing-12)] w-[var(--sk-spacing-12)]" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {configurationNavItems.map((item) => (
                    <DropdownMenuItem key={item.href} asChild>
                      <Link to={item.href} className="flex items-center gap-[var(--sk-spacing-8)]">
                        <item.icon className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)]" />
                        {item.label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </nav>

          <div className="flex items-center gap-[var(--sk-spacing-8)] sm:gap-[var(--sk-spacing-16)]">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="gap-[var(--sk-spacing-8)] px-[var(--sk-spacing-8)] sm:px-[var(--sk-spacing-12)] font-normal" aria-label={`Användarmeny för ${user?.email ?? 'inloggad användare'}`}>
                  <UserIcon className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)]" />
                  <div className="hidden sm:flex lg:hidden flex-col items-start leading-[var(--sk-lineHeight-small)]">
                    <span className="text-small font-normal">{user?.email}</span>
                    {roleLabel && (
                      <span className="text-small px-[var(--sk-spacing-6)] py-[var(--sk-spacing-2)] rounded-full bg-accent text-accent-foreground">
                        {roleLabel}
                      </span>
                    )}
                  </div>
                  <ChevronDown className="h-[var(--sk-spacing-12)] w-[var(--sk-spacing-12)]" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="bg-popover z-50">
                <DropdownMenuLabel className="flex flex-col gap-[var(--sk-spacing-4)] font-normal">
                  <span className="font-normal">{user?.email}</span>
                  {roleLabel && <span className="text-small text-dark-secondary">{roleLabel}</span>}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {canChangeLocalPassword(user) && <DropdownMenuItem asChild>
                  <Link to="/change-password" className="flex items-center gap-[var(--sk-spacing-8)] cursor-pointer">
                    <KeyRound className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)]" /> Byt lösenord
                  </Link>
                </DropdownMenuItem>}
                {canChangeLocalPassword(user) && <DropdownMenuSeparator />}
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="cursor-pointer gap-[var(--sk-spacing-8)]">
                    {theme === 'dark' ? <Moon className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)]" /> : theme === 'light' ? <Sun className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)]" /> : <Monitor className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)]" />}
                    Tema
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="bg-popover z-50">
                    <DropdownMenuRadioGroup value={theme} onValueChange={(value) => setTheme(value as 'light' | 'dark' | 'system')}>
                      <DropdownMenuRadioItem value="light" className="gap-[var(--sk-spacing-8)] cursor-pointer">
                        <Sun className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)]" /> Ljust
                      </DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="dark" className="gap-[var(--sk-spacing-8)] cursor-pointer">
                        <Moon className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)]" /> Mörkt
                      </DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="system" className="gap-[var(--sk-spacing-8)] cursor-pointer">
                        <Monitor className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)]" /> System
                      </DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={signOut} className="cursor-pointer">
                  <LogOut className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)] mr-[var(--sk-spacing-8)]" /> Logga ut
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              variant="outline"
              onClick={signOut}
              className="gap-[var(--sk-spacing-8)] font-normal"
              aria-label="Logga ut"
            >
              <LogOut className="h-[var(--sk-spacing-16)] w-[var(--sk-spacing-16)]" />
              <span className="hidden sm:inline lg:hidden 2xl:inline">Logga ut</span>
            </Button>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 top-[var(--sk-spacing-64)] z-40 bg-background/95 backdrop-blur overflow-y-auto">
          <nav className="flex flex-col p-[var(--sk-spacing-16)] gap-[var(--sk-spacing-8)]">
            {mainNavItems.map((item) => {
              const isActive = location.pathname === item.href;
              return (
                <Link key={item.href} to={item.href} onClick={() => setMobileMenuOpen(false)}>
                  <Button
                    variant={isActive ? 'secondary' : 'ghost'}
                    className={cn('w-full justify-start gap-[var(--sk-spacing-12)] font-normal', isActive && 'bg-primary/10 text-primary')}
                  >
                    <item.icon className="h-[var(--sk-spacing-20)] w-[var(--sk-spacing-20)]" />
                    {item.label}
                  </Button>
                </Link>
              );
            })}
            {hasReportMenu ? (
              <div className="pt-[var(--sk-spacing-8)] mt-[var(--sk-spacing-8)] border-t">
                <span className="px-[var(--sk-spacing-16)] py-[var(--sk-spacing-8)] text-small font-normal text-dark-secondary flex items-center gap-[var(--sk-spacing-8)]">
                  <BarChart3 className="h-[var(--sk-spacing-12)] w-[var(--sk-spacing-12)]" /> Rapporter
                </span>
                {reportItems.map((item) => (
                  <Link key={item.href} to={item.href} onClick={() => setMobileMenuOpen(false)}>
                    <Button variant="ghost" className="w-full justify-start gap-[var(--sk-spacing-12)] font-normal">
                      <item.icon className="h-[var(--sk-spacing-20)] w-[var(--sk-spacing-20)]" /> {item.label}
                    </Button>
                  </Link>
                ))}
              </div>
            ) : (
              <Link to="/reports?view=week-grid" onClick={() => setMobileMenuOpen(false)}>
                <Button variant="ghost" className="w-full justify-start gap-[var(--sk-spacing-12)] font-normal">
                  <BarChart3 className="h-[var(--sk-spacing-20)] w-[var(--sk-spacing-20)]" /> Rapporter
                </Button>
              </Link>
            )}
            {isAdmin && (
              <div className="pt-[var(--sk-spacing-8)] mt-[var(--sk-spacing-8)] border-t">
                <span className="px-[var(--sk-spacing-16)] py-[var(--sk-spacing-8)] text-small font-normal text-dark-secondary flex items-center gap-[var(--sk-spacing-8)]">
                  <Shield className="h-[var(--sk-spacing-12)] w-[var(--sk-spacing-12)]" /> Administration
                </span>
                {adminNavItems.map((item) => {
                  const isActive = location.pathname === item.href;
                  return (
                    <Link key={item.href} to={item.href} onClick={() => setMobileMenuOpen(false)}>
                      <Button
                        variant={isActive ? 'secondary' : 'ghost'}
                        className={cn('w-full justify-start gap-[var(--sk-spacing-12)] font-normal', isActive && 'bg-primary/10 text-primary')}
                      >
                        <item.icon className="h-[var(--sk-spacing-20)] w-[var(--sk-spacing-20)]" />
                        <span className="flex-1 text-left">{item.label}</span>
                      </Button>
                    </Link>
                  );
                })}
              </div>
            )}
            {isAdmin && (
              <section aria-label="Konfigurationsdata" className="flex flex-col gap-[var(--sk-spacing-8)] mt-[var(--sk-spacing-8)]">
                <span className="text-small text-dark-secondary font-normal flex items-center gap-[var(--sk-spacing-8)]">
                  <Settings className="h-[var(--sk-spacing-12)] w-[var(--sk-spacing-12)]" /> Konfigurationsdata
                </span>
                {configurationNavItems.map((item) => (
                  <Link key={item.href} to={item.href} onClick={() => setMobileMenuOpen(false)}>
                    <Button
                      variant={location.pathname === item.href ? 'secondary' : 'ghost'}
                      className="w-full justify-start gap-[var(--sk-spacing-12)] font-normal"
                    >
                      <item.icon className="h-[var(--sk-spacing-20)] w-[var(--sk-spacing-20)]" />
                      {item.label}
                    </Button>
                  </Link>
                ))}
              </section>
            )}
            {canAdjustTimeReports ? (
              <div className="pt-[var(--sk-spacing-8)] mt-[var(--sk-spacing-8)] border-t">
                <span className="px-[var(--sk-spacing-16)] py-[var(--sk-spacing-8)] text-small font-normal text-dark-secondary flex items-center gap-[var(--sk-spacing-8)]">
                  <UserCog className="h-[var(--sk-spacing-12)] w-[var(--sk-spacing-12)]" /> Chef
                </span>
                {managerItems.map((item) => {
                  const isActive = location.pathname === item.href;
                  return (
                    <Link key={item.href} to={item.href} onClick={() => setMobileMenuOpen(false)}>
                      <Button
                        variant={isActive ? 'secondary' : 'ghost'}
                        className={cn('w-full justify-start gap-[var(--sk-spacing-12)] font-normal', isActive && 'bg-primary/10 text-primary')}
                      >
                        <item.icon className="h-[var(--sk-spacing-20)] w-[var(--sk-spacing-20)]" />
                        <span className="flex-1 text-left">{item.label}</span>
                        {item.href === '/admin/approvals' && pendingBadge}
                      </Button>
                    </Link>
                  );
                })}
              </div>
            ) : isApprover || isDeputy ? (
              <Link to="/admin/approvals" onClick={() => setMobileMenuOpen(false)}>
                <Button variant="ghost" className="w-full justify-start gap-[var(--sk-spacing-12)] font-normal">
                  <FileCheck className="h-[var(--sk-spacing-20)] w-[var(--sk-spacing-20)]" />
                  <span className="flex-1 text-left">Godkännanden</span>
                  {pendingBadge}
                </Button>
              </Link>
            ) : null}
            <div className="pt-[var(--sk-spacing-8)] mt-[var(--sk-spacing-8)] border-t">
              <Button
                variant="outline"
                onClick={() => {
                  setMobileMenuOpen(false);
                  signOut();
                }}
                className="w-full justify-start gap-[var(--sk-spacing-12)] font-normal"
              >
                <LogOut className="h-[var(--sk-spacing-20)] w-[var(--sk-spacing-20)]" /> Logga ut
              </Button>
            </div>
          </nav>
        </div>
      )}

      <main className="container px-[var(--sk-spacing-16)] py-[var(--sk-spacing-32)] flex-1">{children}</main>
      <Footer />
    </div>
  );
}
