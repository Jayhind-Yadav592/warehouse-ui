import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  Eye,
  EyeOff,
  LayoutGrid,
  Lock,
  LogIn,
  ShieldCheck,
  Warehouse,
} from 'lucide-react';

import { ApiError } from '../api/client';
import { DEFAULT_COLD_START_DELAY_MS, useAuth } from '../auth/AuthContext';
import { Banner } from '../components/Banner';
import { Button } from '../components/Button';
import styles from './LoginPage.module.css';

export interface LoginPageProps {
  coldStartDelayMs?: number;
}

export function LoginPage({
  coldStartDelayMs = DEFAULT_COLD_START_DELAY_MS,
}: LoginPageProps) {
  const {
    isAuthenticated,
    login,
    sessionNotice,
    clearSessionNotice,
  } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSlowRequest, setIsSlowRequest] = useState(false);

  const usernameRef = useRef<HTMLInputElement | null>(null);
  const passwordRef = useRef<HTMLInputElement | null>(null);
  const slowTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (slowTimerRef.current !== null) {
        window.clearTimeout(slowTimerRef.current);
      }
    };
  }, []);

  if (isAuthenticated) {
    return <Navigate to="/map" replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedUsername = username.trim();

    if (!trimmedUsername) {
      setErrorMessage('Username is required.');
      usernameRef.current?.focus();
      return;
    }

    if (!password) {
      setErrorMessage('Password is required.');
      passwordRef.current?.focus();
      return;
    }

    setErrorMessage(null);
    clearSessionNotice();
    setIsSubmitting(true);
    setIsSlowRequest(false);

    if (slowTimerRef.current !== null) {
      window.clearTimeout(slowTimerRef.current);
    }
    slowTimerRef.current = window.setTimeout(() => {
      setIsSlowRequest(true);
    }, coldStartDelayMs);

    try {
      await login(trimmedUsername, password);
      navigate('/map', { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else if (error instanceof Error && error.message) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Sign-in failed. Please verify your credentials and try again.');
      }
    } finally {
      if (slowTimerRef.current !== null) {
        window.clearTimeout(slowTimerRef.current);
        slowTimerRef.current = null;
      }
      setIsSubmitting(false);
      setIsSlowRequest(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.splitShell}>
        <main className={styles.formPane} aria-labelledby="login-heading">
          <div className={styles.formContainer}>
            <div className={styles.topLinksRow}>
              <Link to="/" className={styles.backLink}>
                <ArrowLeft size={15} aria-hidden="true" />
                <span>Back to Overview</span>
              </Link>
              <span className={styles.consoleChip}>WMS Auth</span>
            </div>

            <div className={styles.header}>
              <div className={styles.brandRow}>
                <span className={styles.brandBadgeIcon} aria-hidden="true">
                  <Warehouse size={18} />
                </span>
                <span className={styles.formKicker}>Account Login</span>
              </div>
              <h1 id="login-heading" className={styles.title}>
                Sign in to WareFlow WMS
              </h1>
              <p className={styles.subtitle}>
                Enter your username and password to access the warehouse console.
              </p>
            </div>

            {sessionNotice && (
              <Banner
                variant="warning"
                testId="session-notice"
                onDismiss={clearSessionNotice}
              >
                {sessionNotice}
              </Banner>
            )}

            {errorMessage && (
              <Banner variant="error" testId="login-error">
                {errorMessage}
              </Banner>
            )}

            {isSlowRequest && (
              <Banner variant="info" testId="cold-start-banner">
                Waking up the warehouse API server… Hosted free-tier servers can take up
                to 60 seconds after an idle period.
              </Banner>
            )}

            <form className={styles.form} onSubmit={handleSubmit} noValidate>
              <div className={styles.field}>
                <label htmlFor="login-username" className={styles.label}>
                  Username
                </label>
                <input
                  ref={usernameRef}
                  id="login-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  className={styles.input}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={isSubmitting}
                  placeholder="Enter your username"
                  required
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="login-password" className={styles.label}>
                  Password
                </label>
                <div className={styles.passwordWrap}>
                  <input
                    ref={passwordRef}
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    className={[styles.input, styles.passwordInput].join(' ')}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isSubmitting}
                    placeholder="Enter your password"
                    required
                  />
                  <button
                    type="button"
                    className={styles.passwordToggle}
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide characters' : 'Show characters'}
                    aria-pressed={showPassword}
                    aria-controls="login-password"
                    data-testid="toggle-password-visibility"
                    disabled={isSubmitting}
                  >
                    {showPassword ? (
                      <EyeOff size={18} aria-hidden="true" />
                    ) : (
                      <Eye size={18} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                className={styles.signInBtn}
                loading={isSubmitting}
                leftIcon={<LogIn size={18} aria-hidden="true" />}
              >
                {isSubmitting ? 'Signing In…' : 'Sign In'}
              </Button>
            </form>

            <footer className={styles.footer}>
              <Lock size={14} aria-hidden="true" className={styles.footerIcon} />
              <span>
                Role-based access enforced by the WareFlow API. First request to a
                sleeping hosted backend may take up to a minute to wake.
              </span>
            </footer>
          </div>
        </main>

        <aside className={styles.brandPane} aria-label="Platform overview">
          <div className={styles.waveBackdrop} aria-hidden="true" />
          <div className={styles.waveCrestTop} aria-hidden="true" />
          <div className={styles.waveCrestBottom} aria-hidden="true" />

          <div className={styles.brandInner}>
            <div className={styles.brandCenterMark}>
              <span className={styles.brandHeroIcon} aria-hidden="true">
                <Warehouse size={30} />
              </span>
              <span className={styles.brandWordmark}>WareFlow</span>
              <span className={styles.brandTag}>WMS</span>
            </div>

            <div className={styles.brandDetailsCard}>
              <h2 className={styles.panelHeadline}>
                Smart Warehouse Operations Console
              </h2>
              <p className={styles.panelCopy}>
                Live 5×5 automated storage visibility, atomic pallet transfers, and
                role-governed inspection.
              </p>

              <ul className={styles.highlights}>
                <li className={styles.highlightItem}>
                  <LayoutGrid size={16} aria-hidden="true" />
                  <span>24 storage slots (A2–E5) &amp; A1 transfer point monitoring</span>
                </li>
                <li className={styles.highlightItem}>
                  <ArrowLeftRight size={16} aria-hidden="true" />
                  <span>Atomic load &amp; unload validation across active sessions</span>
                </li>
                <li className={styles.highlightItem}>
                  <ShieldCheck size={16} aria-hidden="true" />
                  <span>Enforced Admin, Auditor &amp; Technician permissions</span>
                </li>
              </ul>

              <span className={styles.rolePill}>
                <CheckCircle2 size={13} aria-hidden="true" />
                Token-Authenticated API
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
