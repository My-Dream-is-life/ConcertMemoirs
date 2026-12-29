import { useCallback, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Form } from 'antd';
import type { FormInstance, FormRule } from 'antd';
import { useTranslation } from 'react-i18next';
import { ROUTER_PATH } from '@/constants';
import { getAccessToken, setAccessToken } from '@/lib/token';
import { getAuthApi } from '@/services/apis';
import UnauthorizedError from '@/services/errors/unauthorizedError.ts';
import { useAuthSubmit } from './useAuthSubmit';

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

const resolveRedirectPath = (state: unknown): string => {
  const from = (state as LoginLocationState | null)?.from;
  const pathname = from?.pathname;

  if (!pathname || !pathname.startsWith('/') || pathname.startsWith('//')) {
    return ROUTER_PATH.HOME;
  }

  return `${pathname}${from?.search ?? ''}${from?.hash ?? ''}`;
};

export const useLogin = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [form] = Form.useForm<LoginFormValues>();

  const redirectPath = resolveRedirectPath(location.state);
  const fromProtected = Boolean((location.state as LoginLocationState | null)?.from);

  const submit = useCallback(async (values: LoginFormValues) => {
    const { data } = await getAuthApi().loginApiAuthLoginPost(
      values.username.trim(),
      values.password
    );
    setAccessToken(data.access_token);
  }, []);

  const handleAuthError = useCallback(
    (error: unknown, loginForm: FormInstance<LoginFormValues>) => {
      if (error instanceof UnauthorizedError) {
        loginForm.setFieldValue('password', '');
      }
    },
    []
  );

  const { captchaCode, submitting, success, errorMessage, refreshCaptcha, handleFinish } =
    useAuthSubmit<LoginFormValues>({
      form,
      scope: 'Login',
      redirectTo: redirectPath,
      submit,
      onError: handleAuthError,
    });

  useEffect(() => {
    if (getAccessToken()) {
      navigate(redirectPath, { replace: true });
    }
  }, [navigate, redirectPath]);

  const rules = useMemo<{
    username: FormRule[];
    password: FormRule[];
    captcha: FormRule[];
  }>(
    () => ({
      username: [
        { required: true, whitespace: true, message: t('Login.Error.UsernameRequired') },
      ],
      password: [{ required: true, message: t('Login.Error.PasswordRequired') }],
      captcha: [{ required: true, message: t('Login.Error.CaptchaRequired') }],
    }),
    [t]
  );

  return {
    form,
    rules,
    captchaCode,
    submitting,
    success,
    errorMessage,
    fromProtected,
    refreshCaptcha,
    handleFinish,
  };
};
