import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../../../components/AuthLayout';
import { useAuth } from '../../../context/useAuth';
import EyeIcon from '../component/EyeIcon';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const successMessage = location.state?.successMessage || '';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!identifier.trim() || !password) {
      setError('Email atau Username dan password wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      await login(identifier.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Gagal login. Periksa kembali kredensial Anda.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout showBrand>
      <header className="auth-header auth-header--center">
        <h1 className="auth-title">Login</h1>
        <p className="auth-subtitle">Silahkan login untuk mengakses aplikasi</p>
      </header>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {successMessage && !error && (
          <div className="auth-alert auth-alert--success">{successMessage}</div>
        )}
        {error && <div className="auth-alert auth-alert--error">{error}</div>}

        <div className="auth-field">
          <label className="auth-label" htmlFor="login-identifier">
            Email atau Username
          </label>
          <input
            id="login-identifier"
            type="text"
            className="auth-input"
            placeholder="admin@gmail.com"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            autoComplete="username"
            disabled={submitting}
            required
          />
        </div>

        <div className="auth-field">
          <label className="auth-label" htmlFor="login-password">
            Password
          </label>
          <div className="auth-input-wrap">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              className="auth-input auth-input--with-toggle"
              placeholder="****************"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              disabled={submitting}
              required
            />
            <button
              type="button"
              className="auth-password-toggle"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
              tabIndex={-1}
            >
              <EyeIcon open={showPassword} />
            </button>
          </div>
        </div>

        <div className="auth-forgot-row">
          <Link to="/forgot-password" className="auth-link">
            Lupa Password?
          </Link>
        </div>

        <div className="auth-actions">
          <button type="submit" className="auth-primary-btn" disabled={submitting}>
            {submitting ? 'Memproses...' : 'Login'}
          </button>
        </div>
      </form>
    </AuthLayout>
  );
}
