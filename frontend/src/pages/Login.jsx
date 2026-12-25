import { storageKey } from '../utils/orgScope';
import { ActionButton, ActionForm } from '../components/AsyncAction';
import useBrandingStore from '../store/brandingStore';
import { AuthLayout, BrandMark } from '../components/WorkspaceUI';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import apiClient from '../api/apiClient';

const Login = () => {
  const { name, logo, logoShape } = useBrandingStore();
  const fullLogo = logoShape === 'full';
  const [username, setUsername] = useState(() => localStorage.getItem(storageKey('cf_login_username')) || '');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [remainingAttempts, setRemainingAttempts] = useState(null);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);

  // Restore active lockout or attempt state from localStorage and database on page load / refresh
  useEffect(() => {
    try {
      const savedLockedUntil = localStorage.getItem(storageKey('cf_login_locked_until'));
      const savedRemaining = localStorage.getItem(storageKey('cf_login_remaining'));

      if (savedLockedUntil) {
        const lockedUntilMs = Number(savedLockedUntil);
        const now = Date.now();
        if (lockedUntilMs > now) {
          const secs = Math.ceil((lockedUntilMs - now) / 1000);
          setLockoutSeconds(secs);
          setRemainingAttempts(0);
        } else {
          localStorage.removeItem(storageKey('cf_login_locked_until'));
        }
      }

      if (savedRemaining !== null && savedRemaining !== undefined) {
        setRemainingAttempts(Number(savedRemaining));
      }

      checkServerStatus();
    } catch { /* storage unavailable */ }
  }, []);

  // Sync rate limit status with database for this device
  const checkServerStatus = async () => {
    try {
      const res = await apiClient.get('/auth/rate-limit-status?action=login');
      const data = res.data;
      if (data.isLocked && data.retryAfterSeconds) {
        setLockoutSeconds(data.retryAfterSeconds);
        setRemainingAttempts(0);
        if (data.lockedUntil) {
          localStorage.setItem(storageKey('cf_login_locked_until'), String(new Date(data.lockedUntil).getTime()));
        }
      } else {
        if (typeof data.remainingAttempts === 'number') {
          setRemainingAttempts(data.remainingAttempts);
          localStorage.setItem(storageKey('cf_login_remaining'), String(data.remainingAttempts));
        }
        if (!data.isLocked) {
          setLockoutSeconds(0);
          localStorage.removeItem(storageKey('cf_login_locked_until'));
        }
      }
    } catch { /* storage unavailable */ }
  };

  // The status is per device, not per username, so it is checked on page load and after a
  // lockout ends, not while typing. /auth/login enforces the limit on every attempt regardless.
  const handleUsernameChange = (val) => {
    setUsername(val);
    localStorage.setItem(storageKey('cf_login_username'), val);
  };

  // Live timer countdown ticker
  useEffect(() => {
    if (lockoutSeconds <= 0) return;

    const interval = setInterval(() => {
      setLockoutSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          localStorage.removeItem(storageKey('cf_login_locked_until'));
          // re-check server status to get fresh 5 chances
          checkServerStatus(username);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [lockoutSeconds, username]);

  const formatTimer = (totalSecs) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    if (hrs > 0) {
      return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (lockoutSeconds > 0) return;

    localStorage.setItem(storageKey('cf_login_username'), username);
    setIsLoading(true);
    const result = await login(username, password);
    setIsLoading(false);

    if (result.success) {
      setRemainingAttempts(null);
      setLockoutSeconds(0);
      localStorage.removeItem(storageKey('cf_login_locked_until'));
      localStorage.removeItem(storageKey('cf_login_remaining'));
      navigate('/');
    } else {
      if (result.isLocked && result.retryAfterSeconds) {
        setLockoutSeconds(result.retryAfterSeconds);
        setRemainingAttempts(0);
        if (result.lockedUntil) {
          localStorage.setItem(storageKey('cf_login_locked_until'), String(new Date(result.lockedUntil).getTime()));
        } else {
          localStorage.setItem(storageKey('cf_login_locked_until'), String(Date.now() + result.retryAfterSeconds * 1000));
        }
        localStorage.setItem(storageKey('cf_login_remaining'), '0');
      } else if (typeof result.remainingAttempts === 'number') {
        setRemainingAttempts(result.remainingAttempts);
        localStorage.setItem(storageKey('cf_login_remaining'), String(result.remainingAttempts));
      }
    }
  };

  return (
    <AuthLayout>
      <div className="crm-panel w-full max-w-md bg-white rounded-lg shadow-xs border border-stroke p-8 sm:p-10 relative z-10">
        <div className="text-center mb-6">
          {/* An icon is shown only on small screens, where the identity panel (with the same mark) is hidden. */}
          <div className={`crm-auth-card-brand ${fullLogo ? 'has-full-logo' : ''}`}><BrandMark name={name} logo={logo} /><span className={fullLogo ? 'sr-only' : ''}>{name}</span></div>
          <h1 className="text-2xl font-extrabold text-charcoal tracking-tight">Welcome back</h1>
          <p className="mt-1 text-sm text-charcoal-muted">Sign in to your workspace</p>
        </div>

        {/* Lockout Timer Active Banner */}
        {lockoutSeconds > 0 && (
          <div className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-lg text-center animate-pulse">
            <div className="text-xs font-bold text-red-600 uppercase tracking-wider mb-1">
              ⚠️ Device Temporarily Locked
            </div>
            <div className="text-2xl font-mono font-extrabold text-red-700 my-1">
              {formatTimer(lockoutSeconds)}
            </div>
            <div className="text-[11px] text-red-600">
              Please wait until the countdown finishes before trying again.
            </div>
          </div>
        )}

        {/* Remaining Attempts Warning Banner (When not locked out but failed) */}
        {lockoutSeconds === 0 && remainingAttempts !== null && remainingAttempts < 5 && (
          <div className="mb-4 p-2.5 bg-amber-50 border border-amber-200 rounded-lg flex items-center justify-between">
            <span className="text-xs text-amber-800 font-medium">Chances remaining in 1hr:</span>
            <span className={`text-xs font-bold px-2 py-0.5 rounded ${remainingAttempts <= 2 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'}`}>
              {remainingAttempts} / 5
            </span>
          </div>
        )}

        <ActionForm className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="field-login-7541" className="block text-xs font-medium text-charcoal mb-1.5">
              Username
            </label>
            <input  id="field-login-7541"
              type="text"
              value={username}
              onChange={(e) => handleUsernameChange(e.target.value)}
              placeholder="Enter your username"
              disabled={lockoutSeconds > 0}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-stroke rounded-lg text-charcoal placeholder-gray-400 focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all disabled:bg-gray-100 disabled:cursor-not-allowed"
              required
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="field-login-8279" className="block text-xs font-medium text-charcoal mb-1.5">
              Password
            </label>
            <input  id="field-login-8279"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              disabled={lockoutSeconds > 0}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-stroke rounded-lg text-charcoal placeholder-gray-400 focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all disabled:bg-gray-100 disabled:cursor-not-allowed"
              required
            />
          </div>

          <ActionButton showIndicator={false}
            type="submit"
            disabled={isLoading || lockoutSeconds > 0}
            className="w-full py-2.5 px-4 text-xs font-bold text-white bg-brand hover:bg-brand-dark rounded-lg shadow-xs focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-all mt-3"
          >
            {isLoading ? (
              <span className="inline-flex items-center justify-center gap-2">
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                Signing In...
              </span>
            ) : lockoutSeconds > 0 ? (
              `Locked (${formatTimer(lockoutSeconds)})`
            ) : (
              'Sign In'
            )}
          </ActionButton>
        </ActionForm>

        <div className="mt-8 pt-5 border-t border-stroke text-center">
          <p className="text-[11px] text-charcoal-muted">
            {name}
          </p>
        </div>
      </div>
    </AuthLayout>
  );
};

export default Login;
