import { FC } from 'react';
import { Link } from 'react-router-dom';
import { Form, Input, Button } from 'antd';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  CircleAlert,
  CircleCheck,
  Heart,
  Lock,
  Music2,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import BaseLogo from '@/components/atoms/BaseLogo';
import BaseParticles from '@/components/atoms/BaseParticles';
import CaptchaCanvas from '@/components/molecules/CaptchaCanvas';
import { CAPTCHA_LENGTH, ROUTER_PATH } from '@/constants';
import { useLogin } from '@/hooks/useLogin';
import type { LoginFormValues } from '@/hooks/useLogin';

interface CaptchaFieldProps {
  id?: string;
  value?: string;
  onChange?: (value: string) => void;
  code: string;
  placeholder: string;
  refreshLabel: string;
  onRefresh: () => void;
}

const CaptchaField: FC<CaptchaFieldProps> = ({
  id,
  value,
  onChange,
  code,
  placeholder,
  refreshLabel,
  onRefresh,
}) => (
  <div className="flex items-center gap-2">
    <Input
      id={id}
      size="large"
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
      prefix={<ShieldCheck className="h-4 w-4 text-primary/70" />}
      placeholder={placeholder}
      maxLength={CAPTCHA_LENGTH}
      autoComplete="off"
      autoCapitalize="characters"
      className="uppercase !tracking-[0.3em]"
    />
    <CaptchaCanvas code={code} onRefresh={onRefresh} refreshLabel={refreshLabel} />
  </div>
);

const LoginBrandPanel: FC = () => {
  const { t } = useTranslation();

  return (
    <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-primary/30 via-[#2d1a4d] to-[#120a1f] p-10 md:flex">
      <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full border border-white/10" />
      <div className="pointer-events-none absolute -right-10 -top-10 h-52 w-52 rounded-full border border-primary/30" />
      <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-primary/20 blur-3xl" />

      <div className="relative z-10 flex items-center justify-between">
        <BaseLogo />
        <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-medium tracking-[0.18em] text-white/70">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300" />
          JJ20 FINAL LAP
        </span>
      </div>

      <div className="relative z-10 space-y-4">
        <Music2 className="h-10 w-10 text-amber-300/80" />
        <p className="font-display text-4xl font-bold leading-snug text-white/95">
          {t('Login.Brand.Quote')}
        </p>
        <p className="text-sm tracking-[0.2em] text-white/50">{t('Login.Brand.Sub')}</p>
      </div>

      <div className="relative z-10 flex items-center gap-2 text-xs text-white/40">
        <Heart className="h-3.5 w-3.5 text-primary" />
        <span>JJ20 · 2026</span>
      </div>
    </div>
  );
};

const Login: FC = () => {
  const { t } = useTranslation();
  const {
    form,
    captchaCode,
    submitting,
    success,
    errorMessage,
    fromProtected,
    refreshCaptcha,
    handleFinish,
  } = useLogin();

  return (
    <div className="relative flex h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-[#1a102a] via-[#2d1a4d] to-black px-4 py-14 sm:px-6">
      <BaseParticles />

      <div className="animate-pulse-slow pointer-events-none absolute -top-32 left-1/4 z-0 h-[520px] w-[520px] rounded-full bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-primary/30 via-primary/10 to-transparent opacity-70 blur-3xl" />
      <div
        className="animate-pulse-slow pointer-events-none absolute -bottom-24 right-1/4 z-0 h-96 w-96 rounded-full bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-amber-300/20 via-primary/10 to-transparent opacity-50 blur-3xl"
        style={{ animationDelay: '1.2s' }}
      />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-4xl"
      >
        <div className="grid overflow-hidden rounded-[28px] border border-primary/25 bg-card/70 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.85)] backdrop-blur-xl md:grid-cols-[1.05fr_1fr]">
          <LoginBrandPanel />

          <div className="p-7 sm:p-10">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/15 px-3 py-1.5 text-xs font-medium text-primary">
              <ShieldCheck className="h-3.5 w-3.5" />
              {t('Login.Badge')}
            </div>

            <h1 className="font-display text-3xl font-bold sm:text-4xl">
              <span className="bg-gradient-to-r from-primary via-purple-200 to-amber-200 bg-clip-text text-transparent drop-shadow-[0_4px_24px_hsl(var(--primary)/0.45)]">
                {t('Login.Title')}
              </span>
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">{t('Login.Subtitle')}</p>

            {fromProtected && !errorMessage && !success && (
              <div
                role="status"
                className="mt-5 flex items-start gap-2 rounded-xl border border-primary/35 bg-primary/10 px-3 py-2.5 text-sm text-primary"
              >
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary/80" />
                <span>{t('Login.AuthRequired')}</span>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-red-200"
              >
                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
                <span>{errorMessage}</span>
              </div>
            )}

            {success && (
              <div
                role="status"
                className="mt-5 flex items-start gap-2 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-3 py-2.5 text-sm text-emerald-200"
              >
                <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                <span>{t('Login.Success')}</span>
              </div>
            )}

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
                rules={[
                  {
                    required: true,
                    whitespace: true,
                    message: t('Login.Error.UsernameRequired'),
                  },
                ]}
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
                rules={[{ required: true, message: t('Login.Error.PasswordRequired') }]}
              >
                <Input.Password
                  size="large"
                  prefix={<Lock className="h-4 w-4 text-primary/70" />}
                  placeholder={t('Login.Password.Placeholder')}
                  autoComplete="current-password"
                />
              </Form.Item>

              <Form.Item
                name="captcha"
                label={t('Login.Captcha.Label')}
                rules={[{ required: true, message: t('Login.Error.CaptchaRequired') }]}
              >
                <CaptchaField
                  code={captchaCode}
                  placeholder={t('Login.Captcha.Placeholder')}
                  refreshLabel={t('Login.Captcha.Refresh')}
                  onRefresh={refreshCaptcha}
                />
              </Form.Item>

              <Button
                type="primary"
                htmlType="submit"
                size="large"
                block
                loading={submitting}
                disabled={success}
                className="!mt-2 !h-12 !rounded-xl !text-base !font-semibold !tracking-[0.2em] shadow-[0_0_28px_hsl(var(--primary)/0.35)]"
              >
                {t('Login.Submit')}
              </Button>
            </Form>

            <div className="mt-5 flex flex-col items-start justify-between gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center">
              <Link
                to={ROUTER_PATH.HOME}
                className="inline-flex items-center gap-1 text-primary/80 transition-colors hover:text-primary"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {t('Login.BackHome')}
              </Link>
              <span>{t('Login.RegisterHint')}</span>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default Login;
