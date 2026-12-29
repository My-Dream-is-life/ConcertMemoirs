import { FC } from 'react';
import { Heart, Music2 } from 'lucide-react';
import BaseLogo from '@/components/atoms/BaseLogo';

interface AuthBrandPanelProps {
  quote: string;
  sub: string;
}

const AuthBrandPanel: FC<AuthBrandPanelProps> = ({ quote, sub }) => (
  <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-primary/30 via-[#2d1a4d] to-[#120a1f] p-10 md:flex">
    <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full border border-white/10" />
    <div className="pointer-events-none absolute -right-10 -top-10 h-52 w-52 rounded-full border border-primary/30" />
    <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-primary/20 blur-3xl" />

    <div className="relative z-10 flex items-center justify-between">
      <BaseLogo />
      <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-medium tracking-[0.18em] text-white/70">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300" />
        JJ20 FINAL LAP
      </span>
    </div>

    <div className="relative z-10 space-y-4">
      <Music2 className="h-10 w-10 text-amber-300/80" />
      <p className="font-display text-4xl font-bold leading-snug text-white/95">
        {quote}
      </p>
      <p className="text-sm tracking-[0.2em] text-white/50">{sub}</p>
    </div>

    <div className="relative z-10 flex items-center gap-2 text-xs text-white/40">
      <Heart className="h-3.5 w-3.5 text-primary" />
      <span>JJ20 · 2026</span>
    </div>
  </div>
);

export default AuthBrandPanel;
