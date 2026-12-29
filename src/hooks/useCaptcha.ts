import { useCallback, useState } from 'react';
import { CAPTCHA_CHARS, CAPTCHA_LENGTH } from '@/constants';

const createCaptchaCode = () =>
  Array.from(
    { length: CAPTCHA_LENGTH },
    () => CAPTCHA_CHARS[Math.floor(Math.random() * CAPTCHA_CHARS.length)]
  ).join('');

export const normalizeCaptcha = (value: string) => value.trim().toUpperCase();

export const isCaptchaValid = (input: string, code: string) =>
  normalizeCaptcha(input) === code;

export const useCaptcha = () => {
  const [captchaCode, setCaptchaCode] = useState(createCaptchaCode);

  const refreshCaptcha = useCallback(() => {
    setCaptchaCode(createCaptchaCode());
  }, []);

  return { captchaCode, refreshCaptcha };
};
