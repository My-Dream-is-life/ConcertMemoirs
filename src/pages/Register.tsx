import { FC } from 'react';
import { Form, Input } from 'antd';
import { Lock, User, UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import AuthLayout from '@/components/layout/AuthLayout';
import AuthCardHeader from '@/components/molecules/AuthCardHeader';
import AuthFooter from '@/components/molecules/AuthFooter';
import AuthNotice from '@/components/molecules/AuthNotice';
import AuthSubmitButton from '@/components/molecules/AuthSubmitButton';
import CaptchaField from '@/components/molecules/CaptchaField';
import { PASSWORD_MAX_LENGTH, ROUTER_PATH, USERNAME_MAX_LENGTH } from '@/constants';
import { useRegister } from '@/hooks/useRegister';
import type { RegisterFormValues } from '@/hooks/useRegister';

const Register: FC = () => {
  const { t } = useTranslation();
  const {
    form,
    rules,
    captchaCode,
    submitting,
    success,
    errorMessage,
    refreshCaptcha,
    handleFinish,
  } = useRegister();

  return (
    <AuthLayout quote={t('Register.Brand.Quote')} sub={t('Register.Brand.Sub')}>
      <AuthCardHeader
        icon={UserPlus}
        badge={t('Register.Badge')}
        title={t('Register.Title')}
        subtitle={t('Register.Subtitle')}
      />

      {errorMessage && <AuthNotice tone="error">{errorMessage}</AuthNotice>}
      {success && <AuthNotice tone="success">{t('Register.Success')}</AuthNotice>}

      <Form<RegisterFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        onFinish={handleFinish}
        className="mt-6"
      >
        <Form.Item
          name="username"
          label={t('Register.Username.Label')}
          rules={rules.username}
        >
          <Input
            size="large"
            prefix={<User className="h-4 w-4 text-primary/70" />}
            placeholder={t('Register.Username.Placeholder')}
            maxLength={USERNAME_MAX_LENGTH}
            autoComplete="username"
          />
        </Form.Item>

        <Form.Item
          name="password"
          label={t('Register.Password.Label')}
          rules={rules.password}
        >
          <Input.Password
            size="large"
            prefix={<Lock className="h-4 w-4 text-primary/70" />}
            placeholder={t('Register.Password.Placeholder')}
            maxLength={PASSWORD_MAX_LENGTH}
            autoComplete="new-password"
          />
        </Form.Item>

        <Form.Item
          name="confirmPassword"
          label={t('Register.ConfirmPassword.Label')}
          dependencies={['password']}
          rules={rules.confirmPassword}
        >
          <Input.Password
            size="large"
            prefix={<Lock className="h-4 w-4 text-primary/70" />}
            placeholder={t('Register.ConfirmPassword.Placeholder')}
            maxLength={PASSWORD_MAX_LENGTH}
            autoComplete="new-password"
          />
        </Form.Item>

        <Form.Item
          name="captcha"
          label={t('Register.Captcha.Label')}
          rules={rules.captcha}
        >
          <CaptchaField
            code={captchaCode}
            placeholder={t('Register.Captcha.Placeholder')}
            refreshLabel={t('Register.Captcha.Refresh')}
            onRefresh={refreshCaptcha}
          />
        </Form.Item>

        <AuthSubmitButton loading={submitting} disabled={success}>
          {t('Register.Submit')}
        </AuthSubmitButton>
      </Form>

      <AuthFooter
        backHomeLabel={t('Register.BackHome')}
        secondaryTo={ROUTER_PATH.LOGIN}
        secondaryLabel={t('Register.LoginHint')}
      />
    </AuthLayout>
  );
};

export default Register;
