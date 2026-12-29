import type { TFunction } from 'i18next';
import BaseError from '@/services/errors/baseError.ts';
import NetworkError from '@/services/errors/networkError.ts';
import ServerError from '@/services/errors/serverError.ts';
import UnauthorizedError from '@/services/errors/unauthorizedError.ts';

export type AuthScope = 'Login' | 'Register';

export const resolveAuthError = (
  error: unknown,
  t: TFunction,
  scope: AuthScope
): string => {
  if (error instanceof UnauthorizedError) {
    if (error.message && error.message !== 'Unauthorized') return error.message;
    return scope === 'Login'
      ? t('Login.Error.Unauthorized')
      : t('Register.Error.Unknown');
  }
  if (error instanceof ServerError) return t(`${scope}.Error.Server`);
  if (error instanceof NetworkError) return t(`${scope}.Error.Network`);
  if (error instanceof BaseError) return error.message || t(`${scope}.Error.Unknown`);
  return t(`${scope}.Error.Unknown`);
};
