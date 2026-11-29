import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Lock, LogIn, Warehouse } from 'lucide-react';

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
      <main className={styles.card} aria-labelledby="login-heading">
        <div className={styles.header}>
          <div className={styles.brandBadge} aria-hidden="true">
            <Warehouse size={24} />
          </div>
          <div>
            <h1 id="login-heading" className={styles.title}>
              WareFlow WMS
            </h1>
            <p className={styles.subtitle}>
              5×5 Automated Warehouse Operations Console
            </p>
          </div>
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
            <input
              ref={passwordRef}
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              className={styles.input}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isSubmitting}
              placeholder="Enter your password"
              required
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={isSubmitting}
            leftIcon={<LogIn size={18} aria-hidden="true" />}
          >
            {isSubmitting ? 'Signing In…' : 'Sign In'}
          </Button>
        </form>

        <footer className={styles.footer}>
          <Lock size={14} aria-hidden="true" className={styles.footerIcon} />
          <span>
            Role-based access enforced by the WareFlow API. First request to a sleeping
            hosted backend may take up to a minute to wake.
          </span>
        </footer>
      </main>
    </div>
  );
}
