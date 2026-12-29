import { FC } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { ROUTER_PATH } from '@/constants';

interface AuthFooterProps {
  backHomeLabel: string;
  secondaryTo: string;
  secondaryLabel: string;
}

const AuthFooter: FC<AuthFooterProps> = ({
  backHomeLabel,
  secondaryTo,
  secondaryLabel,
}) => (
  <div className="mt-5 flex flex-col items-start justify-between gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center">
    <Link
      to={ROUTER_PATH.HOME}
      className="inline-flex items-center gap-1 text-primary/80 transition-colors hover:text-primary"
    >
      <ArrowLeft className="h-3.5 w-3.5" />
      {backHomeLabel}
    </Link>
    <Link
      to={secondaryTo}
      className="text-primary/80 transition-colors hover:text-primary"
    >
      {secondaryLabel}
    </Link>
  </div>
);

export default AuthFooter;
