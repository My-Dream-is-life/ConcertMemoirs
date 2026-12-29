import { FC, ReactNode } from 'react';
import { Button } from 'antd';

interface AuthSubmitButtonProps {
  loading: boolean;
  disabled: boolean;
  children: ReactNode;
}

const AuthSubmitButton: FC<AuthSubmitButtonProps> = ({ loading, disabled, children }) => (
  <Button
    type="primary"
    htmlType="submit"
    size="large"
    block
    loading={loading}
    disabled={disabled}
    className="!mt-2 !h-12 !rounded-xl !text-base !font-semibold !tracking-[0.2em] shadow-[0_0_28px_hsl(var(--primary)/0.35)]"
  >
    {children}
  </Button>
);

export default AuthSubmitButton;
