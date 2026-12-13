import '../styles/auth.css';
import logoQaos from '../assets/logo-qaos.png';

export function BrandLogo({ size = 24 }) {
  return (
    <img
      src={logoQaos}
      width={size}
      height={size}
      alt="Logo PT QA'OS Kreasi Indonesia"
      style={{ objectFit: 'contain' }}
    />
  );
}

export default function AuthLayout({ children, showBrand = false }) {
  return (
    <main className="auth-page">
      <section className="auth-card">
        {showBrand && (
          <div className="auth-brand">
            <div className="auth-brand-badge">
              <BrandLogo size={44} />
            </div>
            <div className="auth-brand-wordmark">
              <span className="auth-brand-primary">smartorder</span>
              <span className="auth-brand-accent">.oms</span>
            </div>
          </div>
        )}
        {children}
      </section>
    </main>
  );
}
