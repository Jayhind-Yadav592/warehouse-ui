import {
  Activity,
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Bot,
  CheckCircle2,
  Compass,
  LayoutGrid,
  Lock,
  MoreHorizontal,
  ShieldCheck,
  Users,
  Warehouse,
} from 'lucide-react';
import { Link } from 'react-router-dom';

import { useAuth } from '../auth/AuthContext';
import styles from './HomePage.module.css';

interface SchematicCell {
  code: string;
  state: 'transfer' | 'free' | 'occupied';
}

const SCHEMATIC_CELLS: SchematicCell[] = [
  { code: 'A1', state: 'transfer' },
  { code: 'B1', state: 'free' },
  { code: 'C1', state: 'occupied' },
  { code: 'D1', state: 'free' },
  { code: 'E1', state: 'free' },
  { code: 'A2', state: 'free' },
  { code: 'B2', state: 'occupied' },
  { code: 'C2', state: 'free' },
  { code: 'D2', state: 'free' },
  { code: 'E2', state: 'occupied' },
  { code: 'A3', state: 'free' },
  { code: 'B3', state: 'free' },
  { code: 'C3', state: 'occupied' },
  { code: 'D3', state: 'free' },
  { code: 'E3', state: 'free' },
  { code: 'A4', state: 'occupied' },
  { code: 'B4', state: 'free' },
  { code: 'C4', state: 'free' },
  { code: 'D4', state: 'occupied' },
  { code: 'E4', state: 'free' },
  { code: 'A5', state: 'free' },
  { code: 'B5', state: 'free' },
  { code: 'C5', state: 'free' },
  { code: 'D5', state: 'free' },
  { code: 'E5', state: 'occupied' },
];

const CAPABILITIES = [
  {
    icon: LayoutGrid,
    title: 'Real-Time 5×5 Storage Grid',
    description:
      'Monitor transfer point A1 and all 24 addressable storage slots (A2–E5) with clear colour and text status indicators synced across active sessions.',
  },
  {
    icon: ArrowLeftRight,
    title: 'Atomic Pallet Workflows',
    description:
      'Execute serialized load and unload transfers through A1 with duplicate pallet, duplicate barcode, and destination conflict validation.',
  },
  {
    icon: BarChart3,
    title: 'Analytics & Shuttle Telemetry',
    description:
      'Track live occupancy metrics, inspect read-only SH-01 shuttle telemetry, review the 7-day occupancy chart, and audit every movement entry.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-Governed Access Control',
    description:
      'Isolate privileges across Admin, Auditor, and Technician roles — enforced consistently at both the REST API boundary and navigation layer.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Inspect Floor and Transfer Point A1',
    detail:
      'Select any coordinate across columns A–E and rows 1–5 to inspect transfer bay rules, slot availability, and stored pallet metadata.',
  },
  {
    step: '02',
    title: 'Execute Verified Load or Unload',
    detail:
      'Technicians and Admins assign unique pallet numbers and barcodes into free storage slots or release occupied pallets through A1.',
  },
  {
    step: '03',
    title: 'Audit Capacity and Shuttle Status',
    detail:
      'Auditors and Admins review live utilization out of 24 slots, historical occupancy snapshots, and chronological pallet movement logs.',
  },
];

const ROLE_TIERS = [
  {
    icon: Users,
    role: 'Administrator',
    badge: 'ADMIN',
    summary: 'Full operational command and user lifecycle governance.',
    permissions: [
      'Execute pallet load & unload transfers',
      'Inspect live 5×5 floor map & shuttle SH-01',
      'Access executive KPIs, chart & audit tables',
      'Provision, edit, reset, and deactivate users',
    ],
  },
  {
    icon: BarChart3,
    role: 'Auditor',
    badge: 'AUDITOR',
    summary: 'Read-only analytical oversight across floor and history.',
    permissions: [
      'Inspect live 5×5 floor map & pallet details',
      'Monitor shuttle SH-01 status & battery health',
      'Review live KPIs, 7-day occupancy chart & logs',
      'Strict read-only enforcement on stock mutations',
    ],
  },
  {
    icon: Bot,
    role: 'Technician',
    badge: 'TECHNICIAN',
    summary: 'Focused floor execution and live slot handling.',
    permissions: [
      'Inspect live 5×5 grid & pallet contents',
      'Load incoming stock via transfer point A1',
      'Confirm unload operations from occupied slots',
      'Monitor live shuttle operational readiness',
    ],
  },
];

function IsometricWarehouseIllustration() {
  return (
    <svg
      className={styles.isoSvg}
      viewBox="0 0 540 390"
      role="img"
      aria-label="Isometric schematic of WareFlow 5 by 5 shuttle paths and transfer nodes"
    >
      <defs>
        <linearGradient id="coralCubeTop" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff8a70" />
          <stop offset="100%" stopColor="#ec5b42" />
        </linearGradient>
        <linearGradient id="coralCubeLeft" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ef684e" />
          <stop offset="100%" stopColor="#c93e26" />
        </linearGradient>
        <linearGradient id="coralCubeRight" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f5836c" />
          <stop offset="100%" stopColor="#d9492f" />
        </linearGradient>
        <filter id="softShadow" x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="14" stdDeviation="12" floodColor="#111827" floodOpacity="0.08" />
        </filter>
      </defs>

      {/* Subtle architectural floor grid lines */}
      <g stroke="#e4e7ec" strokeWidth="1" opacity="0.85">
        <path d="M55 245 L285 115 L485 230 L255 360 Z" fill="none" />
        <path d="M112 278 L342 148" />
        <path d="M170 310 L400 180" />
        <path d="M140 197 L340 312" />
        <path d="M212 156 L412 271" />
      </g>

      {/* Isometric stepped base platform */}
      <g filter="url(#softShadow)">
        {/* Upper deck */}
        <polygon points="315,120 390,163 315,206 240,163" fill="#ffffff" stroke="#e5e7eb" />
        <polygon points="240,163 315,206 315,244 240,201" fill="#edf0f5" />
        <polygon points="315,206 390,163 390,201 315,244" fill="#e2e6ee" />

        {/* Middle transfer deck */}
        <polygon points="260,180 415,269 325,321 170,232" fill="#ffffff" stroke="#e5e7eb" />
        <polygon points="170,232 325,321 325,358 170,269" fill="#eceff4" />
        <polygon points="325,321 415,269 415,306 325,358" fill="#dfe4ec" />

        {/* Front left docking spur */}
        <polygon points="185,242 255,282 175,328 105,288" fill="#ffffff" stroke="#e5e7eb" />
        <polygon points="105,288 175,328 175,356 105,316" fill="#eceff4" />
        <polygon points="175,328 255,282 255,310 175,356" fill="#dfe4ec" />
      </g>

      {/* Neutral white floating architectural block (matches DockSync hero rhythm) */}
      <g transform="translate(150, 26)" filter="url(#softShadow)">
        <polygon points="48,0 96,26 48,52 0,26" fill="#ffffff" stroke="#eef0f4" />
        <polygon points="0,26 48,52 48,104 0,78" fill="#f1f3f7" />
        <polygon points="48,52 96,26 96,78 48,104" fill="#e5e9f0" />
      </g>

      {/* Vibrant floating Coral-Red Isometric Pallet Cube */}
      <g transform="translate(36, 98)" filter="url(#softShadow)">
        <polygon points="56,0 112,30 56,60 0,30" fill="url(#coralCubeTop)" />
        <polygon points="0,30 56,60 56,120 0,90" fill="url(#coralCubeLeft)" />
        <polygon points="56,60 112,30 112,90 56,120" fill="url(#coralCubeRight)" />
        <path d="M28 15 L84 45 M28 45 L84 15" stroke="#ffffff" strokeOpacity="0.32" strokeWidth="1.2" />
      </g>

      {/* Shuttle route connecting path */}
      <g fill="none" stroke="#ec5b42" strokeWidth="2">
        <path d="M175 288 L260 239 L335 282 L378 257" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M295 162 L352 195 L292 230" strokeDasharray="4 4" strokeOpacity="0.7" />
        <path d="M105 322 L152 349" strokeOpacity="0.55" />
      </g>

      {/* Isometric dock stations & shuttle carrier */}
      <g>
        {/* Station A1 */}
        <g transform="translate(274, 128)">
          <polygon points="18,0 36,10 18,20 0,10" fill="#181b22" />
          <polygon points="0,10 18,20 18,40 0,30" fill="#2c313d" />
          <polygon points="18,20 36,10 36,30 18,40" fill="#3f4656" />
        </g>

        {/* Station B */}
        <g transform="translate(390, 178)">
          <polygon points="18,0 36,10 18,20 0,10" fill="#181b22" />
          <polygon points="0,10 18,20 18,38 0,28" fill="#2c313d" />
          <polygon points="18,20 36,10 36,28 18,38" fill="#3f4656" />
        </g>

        {/* Coral Shuttle Carrier */}
        <g transform="translate(302, 224)">
          <polygon points="22,0 44,12 22,24 0,12" fill="#ec5b42" />
          <polygon points="0,12 22,24 22,42 0,30" fill="#c93e26" />
          <polygon points="22,24 44,12 44,30 22,42" fill="#ef684e" />
          <polygon points="8,4 22,12 32,6 18,-2" fill="#ffffff" stroke="#e2e8f0" strokeWidth="0.7" />
        </g>
      </g>

      {/* Coral Drop Pins & Callout Badge */}
      <g>
        <g transform="translate(244, 198)">
          <path
            d="M14 0 C6.3 0 0 6.2 0 13.8 C0 23.6 14 36 14 36 C14 36 28 23.6 28 13.8 C28 6.2 21.7 0 14 0 Z"
            fill="#ec5b42"
          />
          <circle cx="14" cy="13.5" r="5" fill="#ffffff" />
        </g>

        <g transform="translate(432, 126)">
          <path
            d="M12 0 C5.4 0 0 5.3 0 11.8 C0 20.2 12 31 12 31 C12 31 24 20.2 24 11.8 C24 5.3 18.6 0 12 0 Z"
            fill="#ec5b42"
          />
          <circle cx="12" cy="11.5" r="4.5" fill="#ffffff" />
        </g>

        {/* Tiny dark telemetry bubble top-right */}
        <g transform="translate(370, 56)">
          <rect x="0" y="0" width="42" height="28" rx="6" fill="#ec5b42" />
          <polygon points="16,28 22,28 18,35" fill="#ec5b42" />
          <circle cx="12" cy="14" r="2.2" fill="#ffffff" />
          <circle cx="21" cy="14" r="2.2" fill="#ffffff" />
          <circle cx="30" cy="14" r="2.2" fill="#ffffff" />
        </g>
      </g>
    </svg>
  );
}

export function HomePage() {
  const { status, user } = useAuth();
  const isSignedIn = status === 'authenticated' && user !== null;
  const primaryHref = isSignedIn ? '/map' : '/login';

  return (
    <div className={styles.page} data-testid="page-home">
      <a href="#home-main" className="skip-link">
        Skip to main content
      </a>

      <header className={styles.navbar}>
        <div className={styles.navInner}>
          <Link to="/" className={styles.brand}>
            <span className={styles.brandIcon} aria-hidden="true">
              <Warehouse size={20} />
            </span>
            <span className={styles.brandStack}>
              <span className={styles.brandTitleRow}>
                <span className={styles.brandName}>WareFlow</span>
                <span className={styles.brandTag}>WMS</span>
              </span>
              <span className={styles.brandSubcaption}>WAREHOUSE EXECUTION</span>
            </span>
          </Link>

          <nav className={styles.navLinks} aria-label="Public navigation">
            <a href="#preview" className={styles.navAnchor}>
              <span className={styles.navSlash}>/</span> Floor Grid
            </a>
            <a href="#capabilities" className={styles.navAnchor}>
              <span className={styles.navSlash}>/</span> Capabilities
            </a>
            <a href="#architecture" className={styles.navAnchor}>
              <span className={styles.navSlash}>/</span> Workflow
            </a>
            <a href="#roles" className={styles.navAnchor}>
              <span className={styles.navSlash}>/</span> Roles
            </a>
            <span className={styles.navDotsPill} aria-hidden="true">
              <MoreHorizontal size={14} />
            </span>
          </nav>

          <div className={styles.navActions}>
            <a
              href="#capabilities"
              className={styles.navIconBtn}
              aria-label="Explore platform capabilities"
            >
              <Compass size={16} aria-hidden="true" />
            </a>
            <Link
              to={primaryHref}
              className={styles.navCta}
              data-testid="home-nav-login-cta"
            >
              <span>Open Operations Console</span>
            </Link>
          </div>
        </div>
      </header>

      <main id="home-main" className={styles.main}>
        <section className={styles.heroSection}>
          <div className={styles.heroContainer}>
            <div className={styles.heroHeadlineBlock}>
              <h1 className={styles.heroBigTitle}>WAREHOUSE</h1>
              <p className={styles.heroSubHeadline}>Management Systems</p>
            </div>

            <div className={styles.heroSplitGrid}>
              <div className={styles.heroLeftColumn}>
                <p className={styles.heroLead}>
                  WareFlow orchestrates automated 5×5 storage racks, transfer point A1
                  staging, serialized pallet workflows, and role-governed audit visibility
                  in one fast operational workspace.
                </p>

                <div className={styles.heroCtas}>
                  <Link
                    to={primaryHref}
                    className={styles.primaryCta}
                    data-testid="home-login-cta"
                  >
                    <span>Open Operations Console</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <a href="#capabilities" className={styles.secondaryCta}>
                    Explore Capabilities
                  </a>
                </div>

                <div className={styles.impactBlock}>
                  <h2 className={styles.impactHeading}>
                    Built Around Measurable Floor Control
                  </h2>
                  <div className={styles.impactCards}>
                    <div className={styles.impactCard}>
                      <div className={styles.impactTopRow}>
                        <span className={styles.impactNumber}>24+1</span>
                        <span className={styles.impactLabel}>5×5 FLOOR SLOTS</span>
                      </div>
                      <p className={styles.impactDesc}>
                        24 storage slots (A2–E5) paired with dedicated entry/exit transfer
                        point A1.
                      </p>
                    </div>
                    <div className={styles.impactCard}>
                      <div className={styles.impactTopRow}>
                        <span className={styles.impactNumber}>3 Tiers</span>
                        <span className={styles.impactLabel}>RBAC GOVERNANCE</span>
                      </div>
                      <p className={styles.impactDesc}>
                        Strict Admin, Auditor, and Technician privileges enforced across
                        API and UI.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.heroArtColumn}>
                <IsometricWarehouseIllustration />
              </div>
            </div>
          </div>
        </section>

        <section id="preview" className={styles.section}>
          <div className={styles.sectionContainer}>
            <div className={styles.previewSplit}>
              <div className={styles.previewCopySide}>
                <span className={styles.sectionBadgePill}>
                  <Activity size={13} aria-hidden="true" />
                  Warehouse Floor Concept
                </span>
                <h2 className={styles.sectionTitle}>
                  Clear spatial visibility across{' '}
                  <span className={styles.coralAccentText}>all 25 locations</span>
                </h2>
                <p className={styles.sectionSubtitle}>
                  Every coordinate from A1 through E5 follows non-colour-dependent state
                  coding. A1 serves strictly as the transient entry/exit transfer point
                  while A2–E5 hold up to one active pallet each.
                </p>

                <div className={styles.shuttleRouteStrip} aria-hidden="true">
                  <span className={styles.routeNodeTransfer}>A1 Transfer Bay</span>
                  <span className={styles.routeConnector} />
                  <span className={styles.routeNodeRail}>SH-01 Shuttle</span>
                  <span className={styles.routeConnector} />
                  <span className={styles.routeNodeRack}>24 Slots (A2–E5)</span>
                </div>
              </div>

              <div className={styles.previewCard} aria-label="Warehouse floor concept">
                <div className={styles.previewHeader}>
                  <div>
                    <span className={styles.previewEyebrow}>Architectural Preview</span>
                    <h3 className={styles.previewTitle}>5×5 Storage Matrix</h3>
                  </div>
                  <span className={styles.previewShuttlePill}>
                    <Bot size={14} aria-hidden="true" />
                    SH-01 Rail
                  </span>
                </div>

                <div className={styles.schematicGrid} role="presentation">
                  {SCHEMATIC_CELLS.map((cell) => (
                    <div
                      key={cell.code}
                      className={[
                        styles.schematicCell,
                        cell.state === 'transfer'
                          ? styles.schematicTransfer
                          : cell.state === 'occupied'
                            ? styles.schematicOccupied
                            : styles.schematicFree,
                      ].join(' ')}
                    >
                      <span className={styles.schematicCode}>{cell.code}</span>
                      <span className={styles.schematicState}>
                        {cell.state === 'transfer'
                          ? 'Transfer'
                          : cell.state === 'occupied'
                            ? 'Occupied'
                            : 'Free'}
                      </span>
                    </div>
                  ))}
                </div>

                <div className={styles.previewLegend}>
                  <span className={styles.legendChip}>
                    <span className={[styles.swatch, styles.swatchTransfer].join(' ')} />
                    Transfer Point (A1)
                  </span>
                  <span className={styles.legendChip}>
                    <span className={[styles.swatch, styles.swatchFree].join(' ')} />
                    Free Slot (Green)
                  </span>
                  <span className={styles.legendChip}>
                    <span className={[styles.swatch, styles.swatchOccupied].join(' ')} />
                    Occupied Slot (Red)
                  </span>
                </div>

                <div className={styles.previewFooterNote}>
                  <Lock size={14} aria-hidden="true" />
                  <span>
                    Illustrative schematic only — sign in to inspect live inventory and
                    shuttle telemetry.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="capabilities" className={[styles.section, styles.sectionAlt].join(' ')}>
          <div className={styles.sectionContainer}>
            <div className={styles.sectionHeadingBlock}>
              <span className={styles.sectionTag}>Platform Capabilities</span>
              <h2 className={styles.sectionTitle}>Built for deterministic floor control</h2>
              <p className={styles.sectionSubtitle}>
                Unified workflows designed for high-clarity spatial monitoring, atomic
                integrity, and role-governed execution.
              </p>
            </div>

            <div className={styles.featureGrid}>
              {CAPABILITIES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <article key={feature.title} className={styles.featureCard}>
                    <div className={styles.featureIcon}>
                      <Icon size={20} aria-hidden="true" />
                    </div>
                    <h3 className={styles.featureTitle}>{feature.title}</h3>
                    <p className={styles.featureDesc}>{feature.description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section id="architecture" className={styles.section}>
          <div className={styles.sectionContainer}>
            <div className={styles.sectionHeadingBlock}>
              <span className={styles.sectionTag}>Operational Workflow</span>
              <h2 className={styles.sectionTitle}>End-to-end flow around Transfer Point A1</h2>
              <p className={styles.sectionSubtitle}>
                Strict server-enforced rules prevent duplicate pallets, duplicate barcodes,
                and destination conflicts.
              </p>
            </div>

            <div className={styles.stepsGrid}>
              {WORKFLOW_STEPS.map((item) => (
                <article key={item.step} className={styles.stepCard}>
                  <span className={styles.stepNumber}>{item.step}</span>
                  <h3 className={styles.stepTitle}>{item.title}</h3>
                  <p className={styles.stepDesc}>{item.detail}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="roles" className={[styles.section, styles.sectionAlt].join(' ')}>
          <div className={styles.sectionContainer}>
            <div className={styles.sectionHeadingBlock}>
              <span className={styles.sectionTag}>Role Architecture</span>
              <h2 className={styles.sectionTitle}>Clear boundaries for every team member</h2>
              <p className={styles.sectionSubtitle}>
                Three privilege levels map operational responsibilities to backend API
                authorization.
              </p>
            </div>

            <div className={styles.roleGrid}>
              {ROLE_TIERS.map((tier) => {
                const Icon = tier.icon;
                return (
                  <article key={tier.badge} className={styles.roleCard}>
                    <div className={styles.roleHeader}>
                      <span className={styles.roleIcon}>
                        <Icon size={18} aria-hidden="true" />
                      </span>
                      <div>
                        <h3 className={styles.roleTitle}>{tier.role}</h3>
                        <span className={styles.roleCode}>{tier.badge}</span>
                      </div>
                    </div>
                    <p className={styles.roleSummary}>{tier.summary}</p>
                    <ul className={styles.roleList}>
                      {tier.permissions.map((perm) => (
                        <li key={perm} className={styles.roleListItem}>
                          <CheckCircle2 size={15} aria-hidden="true" />
                          <span>{perm}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>

            <div className={styles.ctaBanner}>
              <div>
                <h2 className={styles.ctaBannerTitle}>Ready to inspect live operations?</h2>
                <p className={styles.ctaBannerText}>
                  Open the console with an Admin, Auditor, or Technician account.
                </p>
              </div>
              <Link to={primaryHref} className={styles.primaryCta}>
                <span>Open Operations Console</span>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div className={styles.footerBrand}>
            <span className={styles.footerLogo}>
              <span className={styles.footerLogoDot} aria-hidden="true">
                <Warehouse size={14} />
              </span>
              <strong>WareFlow WMS</strong>
            </span>
            <span className={styles.footerNote}>
              Smart Warehouse Management System · 5×5 Shuttle &amp; Rack Operations
            </span>
          </div>
          <div className={styles.footerLinks}>
            <Link to={primaryHref} className={styles.footerLink}>
              Open Operations Console
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
