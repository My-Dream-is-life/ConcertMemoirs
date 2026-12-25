import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Form } from 'antd';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { CAPTCHA_CHARS, CAPTCHA_LENGTH, ROUTER_PATH } from '@/constants';
import { getAccessToken, setAccessToken } from '@/lib/token';
import { getAuthApi } from '@/services/apis';
import BaseError from '@/services/errors/baseError.ts';
import NetworkError from '@/services/errors/networkError.ts';
import ServerError from '@/services/errors/serverError.ts';
import UnauthorizedError from '@/services/errors/unauthorizedError.ts';

export interface LoginFormValues {
  username: string;
  password: string;
  captcha: string;
}

interface LoginLocationState {
  from?: {
    pathname?: string;
    search?: string;
    hash?: string;
  };
}

const REDIRECT_DELAY = 700;

const createCaptchaCode = () =>
  Array.from(
    { length: CAPTCHA_LENGTH },
    () => CAPTCHA_CHARS[Math.floor(Math.random() * CAPTCHA_CHARS.length)]
  ).join('');

const resolveRedirectPath = (state: unknown): string => {
  const from = (state as LoginLocationState | null)?.from;
  const pathname = from?.pathname;

  if (!pathname || !pathname.startsWith('/') || pathname.startsWith('//')) {
    return ROUTER_PATH.HOME;
  }

  return `${pathname}${from?.search ?? ''}${from?.hash ?? ''}`;
};

const resolveLoginError = (error: unknown, t: TFunction): string => {
  if (error instanceof UnauthorizedError) {
    return error.message && error.message !== 'Unauthorized'
      ? error.message
      : t('Login.Error.Unauthorized');
  }
  if (error instanceof ServerError) return t('Login.Error.Server');
  if (error instanceof NetworkError) return t('Login.Error.Network');
  if (error instanceof BaseError) return error.message || t('Login.Error.Unknown');
  return t('Login.Error.Unknown');
};

export const useLogin = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [form] = Form.useForm<LoginFormValues>();

  const redirectPath = resolveRedirectPath(location.state);
  const fromProtected = Boolean((location.state as LoginLocationState | null)?.from);

  const [captchaCode, setCaptchaCode] = useState(createCaptchaCode);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const redirectTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (getAccessToken()) {
      navigate(redirectPath, { replace: true });
    }
  }, [navigate, redirectPath]);

  useEffect(
    () => () => {
      window.clearTimeout(redirectTimer.current);
    },
    []
  );

  const refreshCaptcha = useCallback(() => {
    setCaptchaCode(createCaptchaCode());
  }, []);

  const handleFinish = useCallback(
    async (values: LoginFormValues) => {
      if (submitting || success) return;

      if (values.captcha.trim().toUpperCase() !== captchaCode) {
        form.setFields([
          { name: 'captcha', value: '', errors: [t('Login.Error.CaptchaWrong')] },
        ]);
        refreshCaptcha();
        return;
      }

      setErrorMessage('');
      setSubmitting(true);

      try {
        const { data } = await getAuthApi().loginApiAuthLoginPost(
          values.username.trim(),
          values.password
        );

        setAccessToken(data.access_token);
        setSuccess(true);
        redirectTimer.current = window.setTimeout(
          () => navigate(redirectPath, { replace: true }),
          REDIRECT_DELAY
        );
      } catch (error) {
        setErrorMessage(resolveLoginError(error, t));
        form.setFields([{ name: 'captcha', value: '', errors: [] }]);
        refreshCaptcha();
      } finally {
        setSubmitting(false);
      }
    },
    [captchaCode, form, navigate, redirectPath, refreshCaptcha, submitting, success, t]
  );

  return {
    form,
    captchaCode,
    submitting,
    success,
    errorMessage,
    fromProtected,
    refreshCaptcha,
    handleFinish,
  };
};
