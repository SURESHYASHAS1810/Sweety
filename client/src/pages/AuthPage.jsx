import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import DayDial from '../components/DayDial';
import { AlertIcon, Logo } from '../components/Icons';
import { SAMPLE_SLOTS } from '../utils/slots';

const SAMPLE = {
  MORNING_FASTING: { value: 96 },
  AFTER_BREAKFAST: { value: 148 },
  AFTER_LUNCH: { value: 191 },
};

const COPY = {
  login: {
    title: 'Log in',
    subtitle: 'Pick up where you left off.',
    submit: 'Log in',
    busy: 'Logging in…',
    switchText: 'New to Sweety?',
    switchLink: '/register',
    switchLabel: 'Create an account',
  },
  register: {
    title: 'Create your account',
    subtitle: 'It takes a minute. Your readings stay private to you.',
    submit: 'Create account',
    busy: 'Creating account…',
    switchText: 'Already have an account?',
    switchLink: '/login',
    switchLabel: 'Log in',
  },
};

export default function AuthPage({ mode }) {
  const copy = COPY[mode];
  const isRegister = mode === 'register';
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    if (error) setError('');
  };

  function check() {
    if (isRegister && !form.name.trim()) return 'Please enter your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return 'Please enter a valid email address.';
    if (!form.password) return isRegister ? 'Password must be at least 8 characters.' : 'Please enter your password.';
    if (isRegister && form.password.length < 8) return 'Password must be at least 8 characters.';
    return '';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (busy) return;
    const message = check();
    if (message) {
      setError(message);
      return;
    }
    setBusy(true);
    try {
      if (isRegister) await register({ name: form.name, email: form.email, password: form.password });
      else await login({ email: form.email, password: form.password });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <aside className="auth-hero on-dark">
        <div className="brand">
          <Logo size={32} />
          <span>Sweety</span>
        </div>
        <div className="auth-hero-body">
          <h1>Four readings a day. One clear picture.</h1>
          <p>
            Log your fasting, after-breakfast, after-lunch and after-dinner readings. Sweety shows how the day,
            the month and last month add up.
          </p>
        </div>
        <div className="auth-dial">
          <DayDial slots={SAMPLE_SLOTS} bySlot={SAMPLE} />
        </div>
      </aside>

      <main className="auth-main">
        <form className="auth-card" onSubmit={handleSubmit} noValidate>
          <div className="brand brand-compact">
            <Logo size={28} />
            <span>Sweety</span>
          </div>
          <h2>{copy.title}</h2>
          <p className="muted">{copy.subtitle}</p>

          {isRegister && (
            <div className="field">
              <label htmlFor="name">Name</label>
              <input id="name" autoComplete="name" value={form.name} onChange={set('name')} data-autofocus />
            </div>
          )}

          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={set('email')}
              autoFocus={!isRegister}
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <div className="password-input">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                value={form.password}
                onChange={set('password')}
                aria-describedby={isRegister ? 'password-hint' : undefined}
              />
              <button type="button" className="link-btn" onClick={() => setShowPassword((s) => !s)} aria-pressed={showPassword}>
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            {isRegister && (
              <p className="hint" id="password-hint">
                At least 8 characters.
              </p>
            )}
          </div>

          {error && (
            <div className="alert" role="alert">
              <AlertIcon />
              <span>{error}</span>
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? copy.busy : copy.submit}
          </button>

          <p className="auth-switch">
            {copy.switchText} <Link to={copy.switchLink}>{copy.switchLabel}</Link>
          </p>
        </form>
      </main>
    </div>
  );
}
