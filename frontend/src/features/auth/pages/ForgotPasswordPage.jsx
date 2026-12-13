import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from '../../../components/AuthLayout';
import { authApi } from '../../../services/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Masukkan alamat email terdaftar.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.forgotPassword(trimmedEmail);
      setSuccessMessage(
        res.message || 'Jika email terdaftar, tautan reset password telah dikirim.'
      );
    } catch (err) {
      setError(err.message || 'Gagal mengirim tautan reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <header className="auth-header auth-header--left">
        <h1 className="auth-title">Lupa Password?</h1>
        <p className="auth-subtitle">
          Masukkan email terdaftar untuk menerima tautan reset password
        </p>
      </header>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {error && <div className="auth-alert auth-alert--error">{error}</div>}
        {successMessage && <div className="auth-alert auth-alert--success">{successMessage}</div>}

        <div className="auth-field">
          <label className="auth-label" htmlFor="forgot-email">
            Email
          </label>
          <input
            id="forgot-email"
            type="email"
            className="auth-input"
            placeholder="admin@qaoskreasi.id"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            disabled={submitting}
            required
          />
        </div>

        <div className="auth-actions">
          <Link to="/login" className="auth-secondary-btn">
            Kembali
          </Link>
          <button type="submit" className="auth-primary-btn" disabled={submitting}>
            {submitting ? 'Mengirim...' : 'Kirim Link Reset'}
          </button>
        </div>
      </form>
    </AuthLayout>
  );
}
