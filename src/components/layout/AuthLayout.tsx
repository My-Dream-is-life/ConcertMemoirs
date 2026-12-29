import { FC, ReactNode } from 'react';
import { motion } from 'framer-motion';
import BaseParticles from '@/components/atoms/BaseParticles';
import AuthBrandPanel from '@/components/molecules/AuthBrandPanel';

interface AuthLayoutProps {
  quote: string;
  sub: string;
  children: ReactNode;
}

const AuthLayout: FC<AuthLayoutProps> = ({ quote, sub, children }) => (
  <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-[#1a102a] via-[#2d1a4d] to-black px-4 py-6 sm:px-6">
    <BaseParticles />

    <div className="animate-pulse-slow pointer-events-none absolute -top-32 left-1/4 z-0 h-[520px] w-[520px] rounded-full bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-primary/30 via-primary/10 to-transparent opacity-70 blur-3xl" />
    <div
      className="animate-pulse-slow pointer-events-none absolute -bottom-24 right-1/4 z-0 h-96 w-96 rounded-full bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-amber-300/20 via-primary/10 to-transparent opacity-50 blur-3xl"
      style={{ animationDelay: '1.2s' }}
    />

    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: 'easeOut' }}
      className="relative z-10 w-full max-w-4xl"
    >
      <div className="grid overflow-hidden rounded-[28px] border border-primary/25 bg-card/70 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.85)] backdrop-blur-xl md:grid-cols-[1.05fr_1fr]">
        <AuthBrandPanel quote={quote} sub={sub} />
        <div className="p-7 sm:p-10">{children}</div>
      </div>
    </motion.div>
  </div>
);

export default AuthLayout;
