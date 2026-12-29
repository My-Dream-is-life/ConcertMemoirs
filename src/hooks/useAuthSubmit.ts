import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { FormInstance } from 'antd';
import { AUTH_REDIRECT_DELAY } from '@/constants';
import { resolveAuthError } from '@/lib/auth';
import type { AuthScope } from '@/lib/auth';
import { isCaptchaValid, useCaptcha } from './useCaptcha';

interface AuthFormValues {
  captcha: string;
}

interface UseAuthSubmitOptions<T extends AuthFormValues> {
  form: FormInstance<T>;
  scope: AuthScope;
  redirectTo: string;
  submit: (values: T) => Promise<void>;
  /** 接口提交失败时的额外处理（如登录失败清空密码） */
  onError?: (error: unknown, form: FormInstance<T>) => void;
}

export const useAuthSubmit = <T extends AuthFormValues>({
  form,
  scope,
  redirectTo,
  submit,
  onError,
}: UseAuthSubmitOptions<T>) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const { captchaCode, refreshCaptcha } = useCaptcha();

  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const submittingRef = useRef(false);
  const mountedRef = useRef(true);
  const redirectTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      window.clearTimeout(redirectTimer.current);
    };
  }, []);

  const resetCaptchaField = useCallback(
    (errors: string[] = []) => {
      (form as unknown as FormInstance<AuthFormValues>).setFields([
        { name: 'captcha', value: '', errors },
      ]);
    },
    [form]
  );

  const handleFinish = useCallback(
    async (values: T) => {
      if (submittingRef.current || success) return;

      if (!isCaptchaValid(values.captcha, captchaCode)) {
        resetCaptchaField([t(`${scope}.Error.CaptchaWrong`)]);
        refreshCaptcha();
        return;
      }

      submittingRef.current = true;
      setErrorMessage('');
      setSubmitting(true);

      try {
        await submit(values);
        if (!mountedRef.current) return;

        setSuccess(true);
        redirectTimer.current = window.setTimeout(
          () => navigate(redirectTo, { replace: true }),
          AUTH_REDIRECT_DELAY
        );
      } catch (error) {
        if (!mountedRef.current) return;

        setErrorMessage(resolveAuthError(error, t, scope));
        onError?.(error, form);
        resetCaptchaField();
        refreshCaptcha();
      } finally {
        submittingRef.current = false;
        if (mountedRef.current) setSubmitting(false);
      }
    },
    [
      captchaCode,
      form,
      navigate,
      onError,
      redirectTo,
      refreshCaptcha,
      resetCaptchaField,
      scope,
      submit,
      success,
      t,
    ]
  );

  return {
    captchaCode,
    submitting,
    success,
    errorMessage,
    refreshCaptcha,
    handleFinish,
  };
};
