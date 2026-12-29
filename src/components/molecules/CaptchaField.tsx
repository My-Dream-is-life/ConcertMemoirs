import { FC } from 'react';
import { Input } from 'antd';
import { ShieldCheck } from 'lucide-react';
import { CAPTCHA_LENGTH } from '@/constants';
import CaptchaCanvas from './CaptchaCanvas';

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
      onChange={(event) => onChange?.(event.target.value.toUpperCase())}
      prefix={<ShieldCheck className="h-4 w-4 text-primary/70" />}
      placeholder={placeholder}
      maxLength={CAPTCHA_LENGTH}
      autoComplete="off"
      autoCapitalize="characters"
      spellCheck={false}
      className="uppercase !tracking-[0.3em]"
    />
    <CaptchaCanvas code={code} onRefresh={onRefresh} refreshLabel={refreshLabel} />
  </div>
);

export default CaptchaField;
