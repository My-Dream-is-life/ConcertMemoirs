import { FC } from 'react';
import { Form, Input } from 'antd';
import { Lock, ShieldCheck, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import AuthLayout from '@/components/layout/AuthLayout';
import AuthCardHeader from '@/components/molecules/AuthCardHeader';
import AuthFooter from '@/components/molecules/AuthFooter';
import AuthNotice from '@/components/molecules/AuthNotice';
import AuthSubmitButton from '@/components/molecules/AuthSubmitButton';
import CaptchaField from '@/components/molecules/CaptchaField';
import { ROUTER_PATH } from '@/constants';
import { useLogin } from '@/hooks/useLogin';
import type { LoginFormValues } from '@/hooks/useLogin';

const Login: FC = () => {
  const { t } = useTranslation();
  const {
    form,
    rules,
    captchaCode,
    submitting,
    success,
    errorMessage,
    fromProtected,
    refreshCaptcha,
    handleFinish,
  } = useLogin();

  return (
    <AuthLayout quote={t('Login.Brand.Quote')} sub={t('Login.Brand.Sub')}>
      <AuthCardHeader
        icon={ShieldCheck}
        badge={t('Login.Badge')}
        title={t('Login.Title')}
        subtitle={t('Login.Subtitle')}
      />

      {fromProtected && !errorMessage && !success && (
        <AuthNotice tone="info">{t('Login.AuthRequired')}</AuthNotice>
      )}
      {errorMessage && <AuthNotice tone="error">{errorMessage}</AuthNotice>}
      {success && <AuthNotice tone="success">{t('Login.Success')}</AuthNotice>}

      <Form<LoginFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        onFinish={handleFinish}
        className="mt-6"
      >
        <Form.Item
          name="username"
          label={t('Login.Username.Label')}
          rules={rules.username}
        >
          <Input
            size="large"
            prefix={<User className="h-4 w-4 text-primary/70" />}
            placeholder={t('Login.Username.Placeholder')}
            autoComplete="username"
          />
        </Form.Item>

        <Form.Item
          name="password"
          label={t('Login.Password.Label')}
          rules={rules.password}
        >
          <Input.Password
            size="large"
            prefix={<Lock className="h-4 w-4 text-primary/70" />}
            placeholder={t('Login.Password.Placeholder')}
            autoComplete="current-password"
          />
        </Form.Item>

        <Form.Item name="captcha" label={t('Login.Captcha.Label')} rules={rules.captcha}>
          <CaptchaField
            code={captchaCode}
            placeholder={t('Login.Captcha.Placeholder')}
            refreshLabel={t('Login.Captcha.Refresh')}
            onRefresh={refreshCaptcha}
          />
        </Form.Item>

        <AuthSubmitButton loading={submitting} disabled={success}>
          {t('Login.Submit')}
        </AuthSubmitButton>
      </Form>

      <AuthFooter
        backHomeLabel={t('Login.BackHome')}
        secondaryTo={ROUTER_PATH.REGISTER}
        secondaryLabel={t('Login.RegisterHint')}
      />
    </AuthLayout>
  );
};

export default Login;
