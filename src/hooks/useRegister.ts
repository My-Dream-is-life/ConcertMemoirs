import { useCallback, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Form } from 'antd';
import type { FormRule } from 'antd';
import { useTranslation } from 'react-i18next';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_PATTERN,
  ROUTER_PATH,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
} from '@/constants';
import { getAccessToken } from '@/lib/token';
import { getAuthApi } from '@/services/apis';
import { useAuthSubmit } from './useAuthSubmit';

export interface RegisterFormValues {
  username: string;
  password: string;
  confirmPassword: string;
  captcha: string;
}

export const useRegister = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [form] = Form.useForm<RegisterFormValues>();

  const submit = useCallback(async (values: RegisterFormValues) => {
    await getAuthApi().registerApiAuthRegisterPost({
      user_name: values.username.trim(),
      password: values.password,
    });
  }, []);

  const { captchaCode, submitting, success, errorMessage, refreshCaptcha, handleFinish } =
    useAuthSubmit<RegisterFormValues>({
      form,
      scope: 'Register',
      redirectTo: ROUTER_PATH.LOGIN,
      submit,
    });

  useEffect(() => {
    if (getAccessToken()) {
      navigate(ROUTER_PATH.HOME, { replace: true });
    }
  }, [navigate]);

  const rules = useMemo<{
    username: FormRule[];
    password: FormRule[];
    confirmPassword: FormRule[];
    captcha: FormRule[];
  }>(
    () => ({
      username: [
        {
          validator: (_, value?: string) => {
            const username = value?.trim() ?? '';
            if (!username) {
              return Promise.reject(new Error(t('Register.Error.UsernameRequired')));
            }
            if (
              username.length < USERNAME_MIN_LENGTH ||
              username.length > USERNAME_MAX_LENGTH
            ) {
              return Promise.reject(new Error(t('Register.Error.UsernameLength')));
            }
            return Promise.resolve();
          },
        },
      ],
      password: [
        { required: true, message: t('Register.Error.PasswordRequired') },
        {
          validator: (_, value?: string) => {
            if (!value) return Promise.resolve();
            if (
              value.length < PASSWORD_MIN_LENGTH ||
              value.length > PASSWORD_MAX_LENGTH
            ) {
              return Promise.reject(new Error(t('Register.Error.PasswordLength')));
            }
            if (!PASSWORD_PATTERN.test(value)) {
              return Promise.reject(new Error(t('Register.Error.PasswordFormat')));
            }
            return Promise.resolve();
          },
        },
      ],
      confirmPassword: [
        { required: true, message: t('Register.Error.ConfirmPasswordRequired') },
        ({ getFieldValue }) => ({
          validator: (_, value?: string) => {
            if (!value || value === getFieldValue('password')) {
              return Promise.resolve();
            }
            return Promise.reject(new Error(t('Register.Error.ConfirmPasswordMismatch')));
          },
        }),
      ],
      captcha: [{ required: true, message: t('Register.Error.CaptchaRequired') }],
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
    refreshCaptcha,
    handleFinish,
  };
};
