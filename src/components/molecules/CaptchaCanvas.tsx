import { FC, useEffect, useRef } from 'react';
import { CAPTCHA_WIDTH, CAPTCHA_HEIGHT, CHAR_PALETTE, LINE_PALETTE } from '@/constants';

interface CaptchaCanvasProps {
  code: string;
  onRefresh: () => void;
  refreshLabel: string;
}

const drawCaptcha = (canvas: HTMLCanvasElement, code: string) => {
  const ctx = canvas.getContext('2d');

  if (!ctx) return;

  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = CAPTCHA_WIDTH * ratio;
  canvas.height = CAPTCHA_HEIGHT * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  // 深紫渐变底 + 紫色径向光晕
  const background = ctx.createLinearGradient(0, 0, CAPTCHA_WIDTH, CAPTCHA_HEIGHT);
  background.addColorStop(0, '#1a102a');
  background.addColorStop(0.55, '#2d1a4d');
  background.addColorStop(1, '#160d24');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, CAPTCHA_WIDTH, CAPTCHA_HEIGHT);

  const glow = ctx.createRadialGradient(
    CAPTCHA_WIDTH * 0.78,
    CAPTCHA_HEIGHT * 0.2,
    2,
    CAPTCHA_WIDTH * 0.78,
    CAPTCHA_HEIGHT * 0.2,
    CAPTCHA_WIDTH * 0.75
  );
  glow.addColorStop(0, 'rgba(168, 85, 247, 0.38)');
  glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CAPTCHA_WIDTH, CAPTCHA_HEIGHT);

  // 噪点
  for (let i = 0; i < 36; i += 1) {
    ctx.beginPath();
    ctx.fillStyle = `rgba(255, 255, 255, ${0.06 + Math.random() * 0.14})`;
    ctx.arc(
      Math.random() * CAPTCHA_WIDTH,
      Math.random() * CAPTCHA_HEIGHT,
      0.6 + Math.random() * 1.1,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // 干扰线
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath();
    ctx.strokeStyle = LINE_PALETTE[i % LINE_PALETTE.length];
    ctx.lineWidth = 1 + Math.random();
    ctx.moveTo(0, Math.random() * CAPTCHA_HEIGHT);
    ctx.quadraticCurveTo(
      CAPTCHA_WIDTH * 0.5,
      Math.random() * CAPTCHA_HEIGHT,
      CAPTCHA_WIDTH,
      Math.random() * CAPTCHA_HEIGHT
    );
    ctx.stroke();
  }

  // 字符
  const step = CAPTCHA_WIDTH / (code.length + 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  code.split('').forEach((char, index) => {
    const x = step * (index + 1) + (Math.random() - 0.5) * 4;
    const y = CAPTCHA_HEIGHT / 2 + (Math.random() - 0.5) * 8;
    const angle = (Math.random() - 0.5) * 0.6;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.font = `700 ${20 + Math.floor(Math.random() * 4)}px "Noto Sans SC", sans-serif`;
    ctx.fillStyle = CHAR_PALETTE[index % CHAR_PALETTE.length];
    ctx.shadowColor = 'rgba(168, 85, 247, 0.85)';
    ctx.shadowBlur = 6;
    ctx.fillText(char, 0, 0);
    ctx.restore();
  });

  // 覆盖字符的细干扰线
  ctx.beginPath();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1;
  ctx.moveTo(0, CAPTCHA_HEIGHT * (0.3 + Math.random() * 0.4));
  ctx.lineTo(CAPTCHA_WIDTH, CAPTCHA_HEIGHT * (0.3 + Math.random() * 0.4));
  ctx.stroke();
};

const CaptchaCanvas: FC<CaptchaCanvasProps> = ({ code, onRefresh, refreshLabel }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (canvasRef.current) {
      drawCaptcha(canvasRef.current, code);
    }
  }, [code]);

  return (
    <button
      type="button"
      onClick={onRefresh}
      title={refreshLabel}
      aria-label={refreshLabel}
      className="h-11 w-28 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#1a102a] transition-all duration-300 hover:border-primary/60 hover:shadow-[0_0_18px_hsl(var(--primary)/0.3)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
    >
      <canvas
        key={code}
        ref={canvasRef}
        aria-hidden="true"
        className="h-full w-full animate-fade-in"
      />
    </button>
  );
};

export default CaptchaCanvas;
