import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bot,
  ExternalLink,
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
  sectionLabel: string;
  testId: string;
  icon: typeof LayoutGrid;
  visible: (role: Role | undefined | null) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/map',
    label: 'Warehouse Map',
    sectionLabel: 'Floor Control',
    testId: 'nav-map',
    icon: LayoutGrid,
    visible: canViewMap,
  },
  {
    to: '/shuttle',
    label: 'Shuttle',
    sectionLabel: 'Hardware Telemetry',
    testId: 'nav-shuttle',
    icon: Bot,
    visible: canViewShuttle,
  },
  {
    to: '/dashboard',
    label: 'Dashboard',
    sectionLabel: 'Operational Analytics',
    testId: 'nav-dashboard',
    icon: BarChart3,
    visible: canViewDashboard,
  },
  {
    to: '/users',
    label: 'Users',
    sectionLabel: 'Access Governance',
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

function getInitials(username: string): string {
  const parts = username.trim().split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return username.trim().slice(0, 2).toUpperCase() || 'WF';
}

export function AppShell() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const visibleNavItems = NAV_ITEMS.filter((item) => item.visible(user?.role));
  const activeNavItem = NAV_ITEMS.find((item) =>
    location.pathname.startsWith(item.to),
  );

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
    <div className={styles.shell} data-page={activeNavItem?.to ?? ''}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {mobileMenuOpen && (
        <div
          className={styles.drawerBackdrop}
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        id="primary-navigation"
        className={[
          styles.sidebar,
          mobileMenuOpen ? styles.sidebarOpen : '',
        ]
          .filter(Boolean)
          .join(' ')}
        aria-label="Primary sidebar"
      >
        <div className={styles.sidebarBrandRow}>
          <NavLink to="/map" className={styles.brandLink}>
            <span className={styles.brandIcon} aria-hidden="true">
              <Warehouse size={20} />
            </span>
            <span className={styles.brandText}>
              <span className={styles.brandName}>WareFlow</span>
              <span className={styles.brandTag}>WMS</span>
            </span>
          </NavLink>
        </div>

        <div className={styles.sidebarScroll}>
          <p className={styles.navSectionTitle}>Operations Workspace</p>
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
                  <Icon size={18} aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className={styles.sidebarFooter}>
          <div className={styles.facilityMeta}>
            <span className={styles.facilityLabel}>Facility Grid</span>
            <span className={styles.facilityValue}>5×5 Matrix · A1 Transfer</span>
          </div>
          <NavLink to="/" className={styles.overviewLink}>
            <span>Public Overview</span>
            <ExternalLink size={14} aria-hidden="true" />
          </NavLink>
        </div>
      </aside>

      <div className={styles.workspace}>
        <header className={styles.topHeader}>
          <div className={styles.headerInner}>
            <div className={styles.headerLeft}>
              <button
                type="button"
                className={styles.menuButton}
                aria-expanded={mobileMenuOpen}
                aria-controls="primary-navigation"
                aria-label={
                  mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'
                }
                onClick={() => setMobileMenuOpen((prev) => !prev)}
              >
                {mobileMenuOpen ? (
                  <X size={20} aria-hidden="true" />
                ) : (
                  <Menu size={20} aria-hidden="true" />
                )}
              </button>

              <NavLink to="/map" className={styles.mobileBrandLink}>
                <span className={styles.brandIconCompact} aria-hidden="true">
                  <Warehouse size={18} />
                </span>
                <span className={styles.mobileBrandName}>WareFlow</span>
              </NavLink>

              <div className={styles.desktopContext}>
                <span className={styles.contextSection}>
                  {activeNavItem?.sectionLabel ?? 'WareFlow Console'}
                </span>
                <span className={styles.contextTitle}>
                  {activeNavItem?.label ?? 'Workspace'}
                </span>
              </div>
            </div>

            <div className={styles.userArea}>
              {user && (
                <div className={styles.identity}>
                  <span className={styles.userAvatar} aria-hidden="true">
                    {getInitials(user.username)}
                  </span>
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
                leftIcon={<LogOut size={15} aria-hidden="true" />}
              >
                Log Out
              </Button>
            </div>
          </div>
        </header>

        <main id="main-content" className={styles.main} tabIndex={-1}>
          <div className={styles.container}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
