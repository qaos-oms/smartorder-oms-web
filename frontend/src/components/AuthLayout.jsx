import { motion } from 'framer-motion';
import PageTransition from './common/PageTransition';
import { item } from './common/pageTransitionVariants';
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
      <PageTransition>
        <motion.section variants={item} className="auth-card">
          {showBrand && (
            <motion.div variants={item} className="auth-brand">
              <div className="auth-brand-badge">
                <BrandLogo size={44} />
              </div>
              <div className="brand-info auth-brand-info">
                <h2>
                  QA&apos;OS <span className="brand-oms">SmartOrder</span>
                </h2>
              </div>
            </motion.div>
          )}
          {children}
        </motion.section>
      </PageTransition>
    </main>
  );
}