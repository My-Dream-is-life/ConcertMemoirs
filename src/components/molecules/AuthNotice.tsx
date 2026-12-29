import { FC, ReactNode } from 'react';
import { CircleAlert, CircleCheck, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';

export type AuthNoticeTone = 'info' | 'error' | 'success';

interface AuthNoticeProps {
  tone: AuthNoticeTone;
  children: ReactNode;
}

const NOTICE_TONES: Record<
  AuthNoticeTone,
  { wrapper: string; icon: string; Icon: typeof Lock }
> = {
  info: {
    wrapper: 'border-primary/35 bg-primary/10 text-primary',
    icon: 'text-primary/80',
    Icon: Lock,
  },
  error: {
    wrapper: 'border-destructive/40 bg-destructive/10 text-red-200',
    icon: 'text-red-300',
    Icon: CircleAlert,
  },
  success: {
    wrapper: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200',
    icon: 'text-emerald-300',
    Icon: CircleCheck,
  },
};

const AuthNotice: FC<AuthNoticeProps> = ({ tone, children }) => {
  const { wrapper, icon, Icon } = NOTICE_TONES[tone];

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'mt-5 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm',
        wrapper
      )}
    >
      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', icon)} />
      <span>{children}</span>
    </div>
  );
};

export default AuthNotice;
