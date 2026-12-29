import { FC } from 'react';
import type { LucideIcon } from 'lucide-react';

interface AuthCardHeaderProps {
  icon: LucideIcon;
  badge: string;
  title: string;
  subtitle: string;
}

const AuthCardHeader: FC<AuthCardHeaderProps> = ({
  icon: Icon,
  badge,
  title,
  subtitle,
}) => (
  <>
    <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/15 px-3 py-1.5 text-xs font-medium text-primary">
      <Icon className="h-3.5 w-3.5" />
      {badge}
    </div>

    <h1 className="font-display text-3xl font-bold sm:text-4xl">
      <span className="bg-gradient-to-r from-primary via-purple-200 to-amber-200 bg-clip-text text-transparent drop-shadow-[0_4px_24px_hsl(var(--primary)/0.45)]">
        {title}
      </span>
    </h1>
    <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
  </>
);

export default AuthCardHeader;
