import { FC } from 'react';
import { Navigate, useLocation, Outlet } from 'react-router-dom';
import { ROUTER_PATH } from '@/constants';
import { getAccessToken } from '@/lib/token';

const RequireAuth: FC = () => {
  const location = useLocation();

  if (!getAccessToken()) {
    return <Navigate to={ROUTER_PATH.LOGIN} replace state={{ from: location }} />;
  }

  return <Outlet />;
};

export default RequireAuth;
