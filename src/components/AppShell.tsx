import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bot,
  LayoutGrid,
  LogOut,
  Menu,
  Users,
  Warehouse,
  X,
} from 'lucide-react';

import { useAuth } from '../auth/AuthContext';
import {
  canManageUsers,
  canViewDashboard,
  canViewMap,
  canViewShuttle,
  ROLE_LABELS,
} from '../auth/permissions';
import type { Role } from '../types/api';
import { Badge, type BadgeVariant } from './Badge';
import { Button } from './Button';
import styles from './AppShell.module.css';

interface NavItem {
  to: string;
  label: string;
  testId: string;
  icon: typeof LayoutGrid;
  visible: (role: Role | undefined | null) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/map',
    label: 'Warehouse Map',
    testId: 'nav-map',
    icon: LayoutGrid,
    visible: canViewMap,
  },
  {
    to: '/shuttle',
    label: 'Shuttle',
    testId: 'nav-shuttle',
    icon: Bot,
    visible: canViewShuttle,
  },
  {
    to: '/dashboard',
    label: 'Dashboard',
    testId: 'nav-dashboard',
    icon: BarChart3,
    visible: canViewDashboard,
  },
  {
    to: '/users',
    label: 'Users',
    testId: 'nav-users',
    icon: Users,
    visible: canManageUsers,
  },
];

const ROLE_BADGE_VARIANT: Record<Role, BadgeVariant> = {
  ADMIN: 'primary',
  AUDITOR: 'warning',
  TECHNICIAN: 'success',
};

export function AppShell() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const visibleNavItems = NAV_ITEMS.filter((item) => item.visible(user?.role));

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <div className={styles.shell}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className={styles.header}>
        <div className={styles.headerInner}>
          <div className={styles.brandRow}>
            <NavLink to="/map" className={styles.brandLink}>
              <span className={styles.brandIcon} aria-hidden="true">
                <Warehouse size={20} />
              </span>
              <span className={styles.brandName}>WareFlow</span>
              <span className={styles.brandTag}>WMS</span>
            </NavLink>

            <button
              type="button"
              className={styles.menuButton}
              aria-expanded={mobileMenuOpen}
              aria-controls="primary-navigation"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              {mobileMenuOpen ? (
                <X size={22} aria-hidden="true" />
              ) : (
                <Menu size={22} aria-hidden="true" />
              )}
            </button>
          </div>

          <div
            id="primary-navigation"
            className={[
              styles.navCluster,
              mobileMenuOpen ? styles.navClusterOpen : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <nav className={styles.nav} aria-label="Main navigation">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    data-testid={item.testId}
                    className={({ isActive }) =>
                      [styles.navLink, isActive ? styles.navLinkActive : '']
                        .filter(Boolean)
                        .join(' ')
                    }
                  >
                    <Icon size={17} aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>

            <div className={styles.userArea}>
              {user && (
                <div className={styles.identity}>
                  <span className={styles.username} data-testid="current-user">
                    {user.username}
                  </span>
                  <Badge
                    variant={ROLE_BADGE_VARIANT[user.role]}
                    testId="current-role"
                  >
                    {ROLE_LABELS[user.role]}
                  </Badge>
                </div>
              )}

              <Button
                variant="secondary"
                size="sm"
                className={styles.logoutButton}
                onClick={handleLogout}
                loading={isLoggingOut}
                leftIcon={<LogOut size={16} aria-hidden="true" />}
              >
                Log Out
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main id="main-content" className={styles.main} tabIndex={-1}>
        <div className={styles.container}>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
