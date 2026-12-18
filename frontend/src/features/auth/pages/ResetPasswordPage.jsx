import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from '../../../components/AuthLayout';
import { useAuth } from '../../../context/useAuth';
import { authApi } from '../../../services/api';
import EyeIcon from '../component/EyeIcon';

export default function ResetPasswordPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { clearSession } = useAuth();
  const token = searchParams.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!token) {
      setError('Token reset password tidak ditemukan. Silakan ajukan tautan reset baru.');
      return;
    }
    if (newPassword.length < 8) {
      setError('Password baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi ulang password baru tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.resetPassword({
        token,
        newPassword,
        confirmPassword,
      });
      const message = res.message || 'Password berhasil diubah. Silakan login dengan password baru Anda.';
      clearSession();
      navigate('/login', {
        replace: true,
        state: { successMessage: message },
      });
    } catch (err) {
      setError(err.message || 'Gagal mengubah password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <header className="auth-header auth-header--left">
        <h1 className="auth-title">Reset Password</h1>
        <p className="auth-subtitle">
          Masukkan password baru Anda untuk mengubah password akun Anda
        </p>
      </header>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {!token && !error && (
          <div className="auth-alert auth-alert--error">
            Tautan reset password tidak valid atau token kosong.
          </div>
        )}
        {error && <div className="auth-alert auth-alert--error">{error}</div>}
        {successMessage && <div className="auth-alert auth-alert--success">{successMessage}</div>}

        <div className="auth-field">
          <label className="auth-label" htmlFor="reset-password">
            Password Baru
          </label>
          <div className="auth-input-wrap">
            <input
              id="reset-password"
              type={showPassword ? 'text' : 'password'}
              className="auth-input auth-input--with-toggle"
              placeholder="************************"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              disabled={submitting || !token}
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

        <div className="auth-field">
          <label className="auth-label" htmlFor="reset-confirm-password">
            Konfirmasi Ulang Password Baru
          </label>
          <div className="auth-input-wrap">
            <input
              id="reset-confirm-password"
              type={showConfirmPassword ? 'text' : 'password'}
              className="auth-input auth-input--with-toggle"
              placeholder="************************"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              disabled={submitting || !token}
              required
            />
            <button
              type="button"
              className="auth-password-toggle"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={showConfirmPassword ? 'Sembunyikan password' : 'Tampilkan password'}
              tabIndex={-1}
            >
              <EyeIcon open={showConfirmPassword} />
            </button>
          </div>
        </div>

        <div className="auth-actions">
          <Link to="/login" className="auth-secondary-btn">
            Kembali
          </Link>
          <button type="submit" className="auth-primary-btn" disabled={submitting || !token}>
            {submitting ? 'Menyimpan...' : 'Simpan Password Baru'}
          </button>
        </div>
      </form>
    </AuthLayout>
  );
}
