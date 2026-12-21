import { ReactNode, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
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
  Clock, Settings, Users, LogOut, Menu, X, BarChart3,
  ChevronDown, Shield, FileCheck, Building2, FolderKanban, FileSpreadsheet, ListChecks, CalendarOff, Timer, CalendarX, BookOpen, HelpCircle, Wrench, History, KeyRound, User as UserIcon, Sun, Moon, Monitor, Briefcase, UserCog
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

const adminNavItems = [
  { href: '/admin/activities', icon: ListChecks, label: 'Aktiviteter' },
  { href: '/admin/users', icon: Users, label: 'Användare' },
  { href: '/admin/absence', icon: CalendarOff, label: 'Frånvaro' },
  { href: '/admin/billing-export', icon: FileSpreadsheet, label: 'Debiteringsexport' },
  { href: '/admin/history', icon: History, label: 'Historik' },
  { href: '/admin/customers', icon: Building2, label: 'Kunder' },
  { href: '/admin/bridge-days', icon: CalendarX, label: 'Klämdagar' },
  { href: '/admin/help', icon: HelpCircle, label: 'Manual (admin)' },
  { href: '/admin/organizations', icon: Building2, label: 'Organisationer' },
  { href: '/admin/projects', icon: FolderKanban, label: 'Projekt' },
  { href: '/admin/time-types', icon: Timer, label: 'Tidstyper' },
];

// Approval and adjustment belong to managers; the administration menu holds system maintenance only.
const managerNavItems = [
  { href: '/admin/approvals', icon: FileCheck, label: 'Godkännanden' },
  { href: '/admin/adjust', icon: Wrench, label: 'Justera tidrapport' },
];

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const { user, signOut, isAdmin, isApprover, isLineManager, isPortfolioManager, canViewPortfolio, canAdjustTimeReports } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { theme, setTheme } = useTheme();

  const canApprove = isAdmin || isApprover || isLineManager;
  const pendingCount = usePendingApprovalCount(user?.id, canApprove);

  const roleLabel = isAdmin ? 'Admin' : isLineManager ? 'Linjechef' : isApprover ? 'Godkännare' : isPortfolioManager ? 'Projektportföljansvarig' : null;
  const managerMenuActive = managerNavItems.some((item) => location.pathname === item.href);
  const pendingBadge = pendingCount > 0 ? (
    <Badge
      variant="default"
      className="h-5 min-w-5 justify-center rounded-full bg-warning px-1.5 text-warning-foreground"
      aria-label={`${pendingCount} väntande godkännanden`}
    >
      {pendingCount}
    </Badge>
  ) : null;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-50 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
        <div className="container flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden p-2 rounded-md hover:bg-muted"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <Link to="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
              <div className="p-2 rounded-lg bg-primary">
                <Clock className="h-5 w-5 text-primary-foreground" />
              </div>
              <span className="font-semibold text-lg hidden sm:block lg:hidden 2xl:block">Tidrapportering</span>
            </Link>
          </div>

          <nav className="hidden lg:flex items-center gap-1">
            {mainNavItems.map((item) => {
              const isActive = location.pathname === item.href;
              return (
                <Link key={item.href} to={item.href}>
                  <Button
                    variant={isActive ? 'secondary' : 'ghost'}
                    className={cn('gap-2', isActive && 'bg-primary/10 text-primary hover:bg-primary/15')}
                  >
                    <item.icon className="h-4 w-4" />
                    {item.label}
                  </Button>
                </Link>
              );
            })}

            {isAdmin ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant={location.pathname === '/reports' ? 'secondary' : 'ghost'}
                    className={cn('gap-2', location.pathname === '/reports' && 'bg-primary/10 text-primary hover:bg-primary/15')}
                  >
                    <BarChart3 className="h-4 w-4" />
                    Rapporter
                    <ChevronDown className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="bg-popover z-50">
                  {reportNavItems.map((item) => (
                    <DropdownMenuItem key={item.href} asChild>
                      <Link to={item.href} className="flex items-center gap-2 cursor-pointer">
                        <item.icon className="h-4 w-4" />
                        {item.label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Link to="/reports?view=week-grid">
                <Button
                  variant={location.pathname === '/reports' ? 'secondary' : 'ghost'}
                  className={cn('gap-2', location.pathname === '/reports' && 'bg-primary/10 text-primary hover:bg-primary/15')}
                >
                  <BarChart3 className="h-4 w-4" />
                  Rapporter
                </Button>
              </Link>
            )}

            {canViewPortfolio && (
              <Link to="/portfolio">
                <Button
                  variant={location.pathname === '/portfolio' ? 'secondary' : 'ghost'}
                  className={cn('gap-2', location.pathname === '/portfolio' && 'bg-primary/10 text-primary hover:bg-primary/15')}
                >
                  <Briefcase className="h-4 w-4" />
                  Projektportfölj
                </Button>
              </Link>
            )}

            {canAdjustTimeReports ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant={managerMenuActive ? 'secondary' : 'ghost'}
                    className={cn('gap-2', managerMenuActive && 'bg-primary/10 text-primary hover:bg-primary/15')}
                  >
                    <UserCog className="h-4 w-4" />
                    Chef
                    {pendingBadge}
                    <ChevronDown className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="bg-popover z-50">
                  {managerNavItems.map((item) => (
                    <DropdownMenuItem key={item.href} asChild>
                      <Link to={item.href} className="flex items-center gap-2 cursor-pointer">
                        <item.icon className="h-4 w-4" />
                        <span className="flex-1">{item.label}</span>
                        {item.href === '/admin/approvals' && pendingBadge}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : isApprover ? (
              <Link to="/admin/approvals">
                <Button
                  variant={location.pathname === '/admin/approvals' ? 'secondary' : 'ghost'}
                  className={cn('gap-2', location.pathname === '/admin/approvals' && 'bg-primary/10 text-primary hover:bg-primary/15')}
                >
                  <FileCheck className="h-4 w-4" />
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
                    className={cn('gap-2', adminNavItems.some(item => location.pathname === item.href) && 'bg-primary/10 text-primary hover:bg-primary/15')}
                  >
                    <Shield className="h-4 w-4" />
                    Administration
                    <ChevronDown className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="bg-popover z-50">
                  {adminNavItems.map((item) => (
                    <DropdownMenuItem key={item.href} asChild>
                      <Link to={item.href} className="flex items-center gap-2 cursor-pointer">
                        <item.icon className="h-4 w-4" />
                        <span className="flex-1">{item.label}</span>
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </nav>

          <div className="flex items-center gap-2 sm:gap-4">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="gap-2 px-2 sm:px-3" aria-label={`Användarmeny för ${user?.email ?? 'inloggad användare'}`}>
                  <UserIcon className="h-4 w-4" />
                  <div className="hidden sm:flex lg:hidden flex-col items-start leading-tight">
                    <span className="text-sm font-medium">{user?.email}</span>
                    {roleLabel && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-accent text-accent-foreground">
                        {roleLabel}
                      </span>
                    )}
                  </div>
                  <ChevronDown className="h-3 w-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="bg-popover z-50">
                <DropdownMenuLabel className="flex flex-col gap-1 font-normal">
                  <span className="font-medium">{user?.email}</span>
                  {roleLabel && <span className="text-xs text-muted-foreground">{roleLabel}</span>}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/change-password" className="flex items-center gap-2 cursor-pointer">
                    <KeyRound className="h-4 w-4" /> Byt lösenord
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="cursor-pointer gap-2">
                    {theme === 'dark' ? <Moon className="h-4 w-4" /> : theme === 'light' ? <Sun className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
                    Tema
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="bg-popover z-50">
                    <DropdownMenuRadioGroup value={theme} onValueChange={(value) => setTheme(value as 'light' | 'dark' | 'system')}>
                      <DropdownMenuRadioItem value="light" className="gap-2 cursor-pointer">
                        <Sun className="h-4 w-4" /> Ljust
                      </DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="dark" className="gap-2 cursor-pointer">
                        <Moon className="h-4 w-4" /> Mörkt
                      </DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="system" className="gap-2 cursor-pointer">
                        <Monitor className="h-4 w-4" /> System
                      </DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={signOut} className="cursor-pointer">
                  <LogOut className="h-4 w-4 mr-2" /> Logga ut
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              variant="outline"
              onClick={signOut}
              className="gap-2"
              aria-label="Logga ut"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline lg:hidden 2xl:inline">Logga ut</span>
            </Button>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 top-16 z-40 bg-background/95 backdrop-blur overflow-y-auto">
          <nav className="flex flex-col p-4 gap-2">
            {mainNavItems.map((item) => {
              const isActive = location.pathname === item.href;
              return (
                <Link key={item.href} to={item.href} onClick={() => setMobileMenuOpen(false)}>
                  <Button
                    variant={isActive ? 'secondary' : 'ghost'}
                    className={cn('w-full justify-start gap-3', isActive && 'bg-primary/10 text-primary')}
                  >
                    <item.icon className="h-5 w-5" />
                    {item.label}
                  </Button>
                </Link>
              );
            })}
            {isAdmin && (
              <>
                <div className="pt-2 mt-2 border-t">
                  <span className="px-4 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                    <BarChart3 className="h-3 w-3" /> Rapporter
                  </span>
                  {reportNavItems.map((item) => (
                    <Link key={item.href} to={item.href} onClick={() => setMobileMenuOpen(false)}>
                      <Button variant="ghost" className="w-full justify-start gap-3">
                        <item.icon className="h-5 w-5" /> {item.label}
                      </Button>
                    </Link>
                  ))}
                </div>
                <div className="pt-2 mt-2 border-t">
                  <span className="px-4 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                    <Shield className="h-3 w-3" /> Administration
                  </span>
                  {adminNavItems.map((item) => {
                    const isActive = location.pathname === item.href;
                    return (
                      <Link key={item.href} to={item.href} onClick={() => setMobileMenuOpen(false)}>
                        <Button
                          variant={isActive ? 'secondary' : 'ghost'}
                          className={cn('w-full justify-start gap-3', isActive && 'bg-primary/10 text-primary')}
                        >
                          <item.icon className="h-5 w-5" />
                          <span className="flex-1 text-left">{item.label}</span>
                        </Button>
                      </Link>
                    );
                  })}
                </div>
              </>
            )}
            {!isAdmin && (
              <Link to="/reports?view=week-grid" onClick={() => setMobileMenuOpen(false)}>
                <Button variant="ghost" className="w-full justify-start gap-3">
                  <BarChart3 className="h-5 w-5" /> Rapporter
                </Button>
              </Link>
            )}
            {canViewPortfolio && (
              <Link to="/portfolio" onClick={() => setMobileMenuOpen(false)}>
                <Button
                  variant={location.pathname === '/portfolio' ? 'secondary' : 'ghost'}
                  className={cn('w-full justify-start gap-3', location.pathname === '/portfolio' && 'bg-primary/10 text-primary')}
                >
                  <Briefcase className="h-5 w-5" /> Projektportfölj
                </Button>
              </Link>
            )}
            {canAdjustTimeReports ? (
              <div className="pt-2 mt-2 border-t">
                <span className="px-4 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                  <UserCog className="h-3 w-3" /> Chef
                </span>
                {managerNavItems.map((item) => {
                  const isActive = location.pathname === item.href;
                  return (
                    <Link key={item.href} to={item.href} onClick={() => setMobileMenuOpen(false)}>
                      <Button
                        variant={isActive ? 'secondary' : 'ghost'}
                        className={cn('w-full justify-start gap-3', isActive && 'bg-primary/10 text-primary')}
                      >
                        <item.icon className="h-5 w-5" />
                        <span className="flex-1 text-left">{item.label}</span>
                        {item.href === '/admin/approvals' && pendingBadge}
                      </Button>
                    </Link>
                  );
                })}
              </div>
            ) : isApprover ? (
              <Link to="/admin/approvals" onClick={() => setMobileMenuOpen(false)}>
                <Button variant="ghost" className="w-full justify-start gap-3">
                  <FileCheck className="h-5 w-5" />
                  <span className="flex-1 text-left">Godkännanden</span>
                  {pendingBadge}
                </Button>
              </Link>
            ) : null}
            <div className="pt-2 mt-2 border-t">
              <Button
                variant="outline"
                onClick={() => {
                  setMobileMenuOpen(false);
                  signOut();
                }}
                className="w-full justify-start gap-3"
              >
                <LogOut className="h-5 w-5" /> Logga ut
              </Button>
            </div>
          </nav>
        </div>
      )}

      <main className="container px-4 py-8 flex-1">{children}</main>
      <Footer />
    </div>
  );
}
