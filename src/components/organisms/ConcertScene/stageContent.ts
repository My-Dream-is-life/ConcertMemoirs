import type {
  ChapterStyle,
  LiveSceneScreens,
  ScenePalette,
  SceneVisualTheme,
} from '@/types';

type Ctx = CanvasRenderingContext2D;

/** 左右两侧小屏（33.6 × 8.4 米，4:1） */
export const OUTER_CANVAS_W = 1344;
export const OUTER_CANVAS_H = 336;
/** 中间大屏（16.8 × 8.4 米，2:1） */
export const CENTER_CANVAS_W = 1008;
export const CENTER_CANVAS_H = 504;

const createCanvas = (width: number, height: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** 图片缓存：曲目来回切换时复用已加载素材，避免待机画面闪白 */
const imageCache = new Map<string, HTMLImageElement>();

const loadImage = (src?: string) => {
  if (!src) return null;
  const cached = imageCache.get(src);
  if (cached) return cached;
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  imageCache.set(src, img);
  return img;
};

const isReady = (img: HTMLImageElement | null): img is HTMLImageElement =>
  Boolean(img && img.complete && img.naturalWidth > 0);

/** 径向光晕贴图（用于舞台泛光、灯珠光斑） */
export const createGlowTexture = () => {
  const canvas = createCanvas(128, 128);
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.25, 'rgba(255,255,255,0.65)');
  gradient.addColorStop(0.6, 'rgba(255,255,255,0.18)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return canvas;
};

/** 应援棒贴图：白色 JJ20 灯牌 + 手柄，实例颜色染色后叠加发光 */
export const createStickTexture = () => {
  const canvas = createCanvas(128, 96);
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 96);

  // 手柄
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.roundRect(56, 62, 16, 34, 6);
  ctx.fill();

  // 发光灯头
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(10, 4, 108, 62, 14);
  ctx.fill();

  // 镂空 JJ20 字样
  ctx.globalCompositeOperation = 'destination-out';
  ctx.font = 'italic 900 38px "Arial Black", "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('JJ20', 64, 36);
  ctx.globalCompositeOperation = 'source-over';
  return canvas;
};

/** 舞台顶部 JJ20 灯牌箱 */
export const createSignTexture = () => {
  const canvas = createCanvas(384, 160);
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 384, 160);

  ctx.fillStyle = '#0c0a17';
  ctx.beginPath();
  ctx.roundRect(6, 6, 372, 148, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(168,130,255,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(6, 6, 372, 148, 14);
  ctx.stroke();

  const gradient = ctx.createLinearGradient(0, 36, 384, 124);
  gradient.addColorStop(0, '#ffe9b0');
  gradient.addColorStop(0.5, '#ffffff');
  gradient.addColorStop(1, '#e8b56a');
  ctx.fillStyle = gradient;
  ctx.font = 'italic 900 96px "Arial Black", "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('JJ20', 192, 84);
  return canvas;
};

/** 看台人群贴图：深紫底 + 成排的座位光点，平铺在碗形看台上 */
export const createCrowdTexture = () => {
  const size = 512;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0d0818';
  ctx.fillRect(0, 0, size, size);

  const colors = [
    '#ffd9a0',
    '#ffb066',
    '#c9b8ff',
    '#8fd8ff',
    '#ffffff',
    '#ff8a5c',
    '#b794f6',
  ];

  // 纵向过道
  for (let x = 0; x < size; x += 128) {
    ctx.fillStyle = 'rgba(4,2,10,0.75)';
    ctx.fillRect(x, 0, 8, size);
  }

  // 成排的座位光点
  for (let row = 0; row < 64; row++) {
    const y = row * 8 + 4;
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(0, row * 8, size, 1);
    for (let col = 0; col < 64; col++) {
      if (Math.random() < 0.18) continue;
      const x = col * 8 + 4 + (row % 2) * 3 + (Math.random() - 0.5) * 2;
      const r = 0.9 + Math.random() * 1.5;
      ctx.globalAlpha = 0.3 + Math.random() * 0.65;
      ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  return canvas;
};
const drawParticles = (
  ctx: Ctx,
  w: number,
  h: number,
  t: number,
  color: string,
  count: number,
  rise = true
) => {
  for (let i = 0; i < count; i++) {
    const seed = i * 12.9898;
    const x = ((Math.sin(seed) * 0.5 + 0.5) * w + Math.sin(t * 0.4 + i) * 14 + w) % w;
    const baseY = (Math.cos(seed * 1.7) * 0.5 + 0.5) * h;
    const speed = 10 + (i % 7) * 6;
    const y = rise
      ? (((baseY - t * speed) % h) + h) % h
      : (((baseY + t * speed) % h) + h) % h;
    const radius = 1 + (i % 4) * 0.9;
    ctx.globalAlpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.6 + i));
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};

const drawRays = (
  ctx: Ctx,
  cx: number,
  cy: number,
  length: number,
  count: number,
  t: number,
  color: string,
  alpha: number
) => {
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + t * 0.12;
    const gradient = ctx.createLinearGradient(
      0,
      0,
      Math.cos(angle) * length,
      Math.sin(angle) * length
    );
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha * (0.55 + 0.45 * Math.sin(t * 1.2 + i * 1.9));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(angle - 0.025) * length, Math.sin(angle - 0.025) * length);
    ctx.lineTo(Math.cos(angle + 0.025) * length, Math.sin(angle + 0.025) * length);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
};

const drawScanlines = (ctx: Ctx, w: number, h: number, alpha = 0.05) => {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#000';
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1.5);
  }
  ctx.globalAlpha = 1;
};

// ---------------------------------------------------------------- 待机 / 序幕

/** 序幕极光背景：紫蓝色流动光带 + 星点（对应关屏时的 JJ20 待机画面） */

/** 从整屏素材中按 0~1 比例截取横向切片绘制到画布 */
const drawSlice = (
  ctx: Ctx,
  img: HTMLImageElement,
  w: number,
  h: number,
  sx: number,
  sw: number
) => {
  ctx.drawImage(
    img,
    sx * img.naturalWidth,
    0,
    sw * img.naturalWidth,
    img.naturalHeight,
    0,
    0,
    w,
    h
  );
};

interface ScreenAssets {
  standbyLogo: HTMLImageElement | null;
  standbyPoem: HTMLImageElement | null;
}

/** 关屏待机：真实整屏素材按 40% / 20% / 40% 切给左右小屏与中间大屏 */
const STANDBY_SPLIT = { outerX: 0, outerW: 0.4, centerX: 0.4, centerW: 0.2 } as const;

const paintStandbyImage = (
  ctx: Ctx,
  w: number,
  h: number,
  assets: ScreenAssets,
  part: 'outer' | 'center',
  standbyMix: number,
  t: number
) => {
  const logo = assets.standbyLogo;
  const poem = assets.standbyPoem;
  const sx = part === 'outer' ? STANDBY_SPLIT.outerX : STANDBY_SPLIT.centerX;
  const sw = part === 'outer' ? STANDBY_SPLIT.outerW : STANDBY_SPLIT.centerW;

  const logoReady = isReady(logo);
  const poemReady = isReady(poem);

  if (!logoReady && !poemReady) {
    ctx.fillStyle = '#07040f';
    ctx.fillRect(0, 0, w, h);
    return;
  }

  if (logoReady && standbyMix < 1) {
    ctx.save();
    ctx.globalAlpha = 1 - standbyMix;
    drawSlice(ctx, logo, w, h, sx, sw);
    // 素材本身是一帧画面，叠加极缓慢的呼吸亮度让待机屏保持“活着”
    ctx.fillStyle = `rgba(120,90,255,${0.04 + 0.04 * Math.sin(t * 1.2)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  if (poemReady && standbyMix > 0) {
    ctx.save();
    ctx.globalAlpha = standbyMix;
    drawSlice(ctx, poem, w, h, sx, sw);
    // 雾气缓慢横向漂移
    const drift = ctx.createLinearGradient(0, 0, w, 0);
    const phase = (Math.sin(t * 0.25) + 1) / 2;
    drift.addColorStop(0, 'rgba(170,205,205,0)');
    drift.addColorStop(clamp(phase, 0.05, 0.95), 'rgba(170,205,205,0.05)');
    drift.addColorStop(1, 'rgba(170,205,205,0)');
    ctx.fillStyle = drift;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
};

const THEME_STANDBY: Record<
  SceneVisualTheme,
  { top: string; mid: string; bottom: string; glow: string; accent: string }
> = {
  arch: {
    top: '#0b0203',
    mid: '#3a0b06',
    bottom: '#0b0203',
    glow: '255,120,60',
    accent: '#ffd27a',
  },
  battle: {
    top: '#0a0202',
    mid: '#3a0a06',
    bottom: '#0c0202',
    glow: '255,90,45',
    accent: '#ffb07a',
  },
  jiangnan: {
    top: '#05141a',
    mid: '#12393c',
    bottom: '#071a1e',
    glow: '120,220,210',
    accent: '#bfe9e2',
  },
  petals: {
    top: '#0b0524',
    mid: '#2a1358',
    bottom: '#12082e',
    glow: '200,150,255',
    accent: '#f9c4e2',
  },
  piano: {
    top: '#040b1c',
    mid: '#0d2242',
    bottom: '#050c1a',
    glow: '120,180,255',
    accent: '#cfe4ff',
  },
  starlight: {
    top: '#140a03',
    mid: '#3a1c05',
    bottom: '#0b0602',
    glow: '255,190,90',
    accent: '#ffe0a8',
  },
};

const hexToRgb = (hex: string): [number, number, number] => {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const value = parseInt(full, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

const rgba = (hex: string, alpha: number) => {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${clamp(alpha, 0, 1)})`;
};

/** 无待机素材的曲目：按曲目视觉主题生成待机画面（主视觉 ↔ 诗句交叉淡化） */
const paintProceduralStandby = (
  ctx: Ctx,
  w: number,
  h: number,
  part: 'outer' | 'center',
  theme: SceneVisualTheme,
  t: number,
  title: string,
  subtitle: string,
  quote: string,
  standbyMix: number
) => {
  const p = THEME_STANDBY[theme];
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, p.top);
  bg.addColorStop(0.55, p.mid);
  bg.addColorStop(1, p.bottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h * 0.5;
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.55);
  glow.addColorStop(0, `rgba(${p.glow},${0.34 + 0.06 * Math.sin(t * 1.1)})`);
  glow.addColorStop(0.5, `rgba(${p.glow},0.1)`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // 细线装饰框
  ctx.strokeStyle = rgba(p.accent, 0.28);
  ctx.lineWidth = 1;
  for (let i = 0; i < 2; i++) {
    const inset = h * (0.1 + i * 0.06);
    ctx.strokeRect(inset * 0.5, inset * 0.5, w - inset, h - inset);
  }

  // 漂浮微尘
  ctx.fillStyle = p.accent;
  for (let i = 0; i < 36; i++) {
    const seed = i * 12.9898;
    const x = (Math.sin(seed) * 0.5 + 0.5) * w;
    const y =
      ((((Math.cos(seed * 1.7) * 0.5 + 0.5) * h - t * (6 + (i % 4) * 3)) % h) + h) % h;
    ctx.globalAlpha = 0.16 + 0.22 * (0.5 + 0.5 * Math.sin(t * 1.3 + i));
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + (i % 3) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const drawTitleBlock = (alpha: number) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (part === 'center') {
      const size = Math.min(w * 0.105, h * 0.2);
      ctx.shadowColor = `rgba(${p.glow},0.85)`;
      ctx.shadowBlur = size * 0.5;
      ctx.font = `700 ${size}px "Noto Serif SC", "Songti SC", serif`;
      ctx.fillStyle = '#fff8ec';
      ctx.fillText(title, cx, h * 0.46);
      ctx.shadowBlur = 0;
      if (subtitle) {
        ctx.font = `400 ${Math.max(
          12,
          size * 0.2
        )}px "Noto Sans SC", "PingFang SC", sans-serif`;
        ctx.fillStyle = rgba('#ffffff', 0.68);
        ctx.fillText(subtitle, cx, h * 0.46 + size * 0.72);
      }
    } else {
      const size = Math.min(h * 0.34, w * 0.09);
      ctx.shadowColor = `rgba(${p.glow},0.85)`;
      ctx.shadowBlur = size * 0.45;
      ctx.font = `700 ${size}px "Noto Serif SC", "Songti SC", serif`;
      ctx.fillStyle = '#fff8ec';
      ctx.fillText(title, cx, h * 0.5);
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  };

  const drawQuoteBlock = (alpha: number) => {
    if (!quote) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const size =
      part === 'center' ? Math.min(w * 0.062, h * 0.13) : Math.min(h * 0.24, w * 0.055);
    ctx.shadowColor = `rgba(${p.glow},0.8)`;
    ctx.shadowBlur = size * 0.45;
    ctx.font = `600 ${size}px "Noto Serif SC", "Songti SC", serif`;
    ctx.fillStyle = rgba(p.accent, 0.95);
    ctx.fillText(quote, cx, h * (part === 'center' ? 0.48 : 0.5));
    ctx.restore();
  };

  if (standbyMix < 1) drawTitleBlock(1 - standbyMix);
  if (standbyMix > 0) drawQuoteBlock(standbyMix);

  drawScanlines(ctx, w, h, 0.045);
  ctx.fillStyle = `rgba(255,255,255,${0.015 + 0.015 * Math.sin(t * 1.6)})`;
  ctx.fillRect(0, 0, w, h);
};

interface ArchPalette {
  bgTop: string;
  bgMid: string;
  bgBot: string;
  glow: string;
  line: string;
  core: string;
  ray: string;
  curtain: string;
}

const WARM_ARCH: ArchPalette = {
  bgTop: '#0b0203',
  bgMid: '#3a0b06',
  bgBot: '#0b0203',
  glow: '255,120,60',
  line: '255,196,120',
  core: '255,242,210',
  ray: '255,150,80',
  curtain: '255,170,90',
};

const BLUE_ARCH: ArchPalette = {
  bgTop: '#020714',
  bgMid: '#082450',
  bgBot: '#020714',
  glow: '60,150,255',
  line: '150,220,255',
  core: '230,246,255',
  ray: '90,180,255',
  curtain: '120,200,255',
};

/** 尖拱轮廓：底边在 baseY，两侧内收成尖顶 */
const traceArch = (ctx: Ctx, cx: number, baseY: number, halfW: number, topY: number) => {
  const shoulderY = baseY - (baseY - topY) * 0.5;
  const rise = baseY - topY;
  ctx.beginPath();
  ctx.moveTo(cx - halfW, baseY);
  ctx.lineTo(cx - halfW, shoulderY);
  ctx.bezierCurveTo(cx - halfW, topY + rise * 0.16, cx - halfW * 0.42, topY, cx, topY);
  ctx.bezierCurveTo(
    cx + halfW * 0.42,
    topY,
    cx + halfW,
    topY + rise * 0.16,
    cx + halfW,
    shoulderY
  );
  ctx.lineTo(cx + halfW, baseY);
};

/** 层叠拱门 + 侧幕光柱 + 余烬，作为开场与主歌的主视觉（内屏与宽屏共用） */
const paintArch = (
  ctx: Ctx,
  w: number,
  h: number,
  t: number,
  opts: {
    blue?: boolean;
    /** 底部标题（仅宽屏序幕使用） */
    title?: boolean;
    /** 底部标题主文案 / 副文案 */
    titleText?: string;
    subtitleText?: string;
    /** 拱心人物剪影（内嵌舞台屏使用） */
    figure?: boolean;
    /** 拱门占画面宽度比例 */
    spread?: number;
    /** 压暗系数（外屏作为氛围延展时使用） */
    dim?: number;
  }
) => {
  const p = opts.blue ? BLUE_ARCH : WARM_ARCH;
  const cx = w / 2;
  const baseY = h * 0.985;
  const topY = h * 0.05;
  const spread = opts.spread ?? 0.38;

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, p.bgTop);
  bg.addColorStop(0.55, p.bgMid);
  bg.addColorStop(1, p.bgBot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 大范围暖光
  const glow = ctx.createRadialGradient(cx, h * 0.72, 8, cx, h * 0.72, w * 0.6);
  glow.addColorStop(0, `rgba(${p.core},0.7)`);
  glow.addColorStop(0.35, `rgba(${p.glow},0.42)`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  drawRays(ctx, cx, h * 0.62, Math.max(w, h) * 0.9, 26, t, `rgba(${p.ray},0.45)`, 0.3);

  // 两侧垂落的帷幕光柱
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 7; i++) {
      const x = cx + side * (w * (spread * 0.72 + i * 0.045));
      if (x < 0 || x > w) continue;
      const top = h * (0.08 + ((i + 1) % 3) * 0.06);
      const grad = ctx.createLinearGradient(0, top, 0, h);
      grad.addColorStop(0, `rgba(${p.curtain},0)`);
      grad.addColorStop(0.22, `rgba(${p.curtain},${0.52 - i * 0.06})`);
      grad.addColorStop(1, `rgba(${p.glow},0.04)`);
      ctx.fillStyle = grad;
      ctx.fillRect(x - 4, top, 8, h - top);
    }
  }

  // 层叠尖拱：由外向内收束
  const layers = 9;
  for (let i = layers - 1; i >= 0; i--) {
    const k = i / (layers - 1);
    const halfW = w * (0.04 * spread * 2.2 + k * spread);
    const archTop = topY + k * h * 0.15;
    const pulse = 1 + Math.sin(t * 1.1 - i * 0.55) * 0.012;
    const alpha = 0.95 - k * 0.68;
    const grad = ctx.createLinearGradient(0, archTop, 0, baseY);
    grad.addColorStop(0, `rgba(${p.line},${alpha * 0.65})`);
    grad.addColorStop(0.6, `rgba(${p.core},${alpha})`);
    grad.addColorStop(1, `rgba(${p.glow},${alpha * 0.55})`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(1.5, (w / 1344) * (10 - k * 7.2));
    traceArch(ctx, cx, baseY, halfW * pulse, archTop);
    ctx.stroke();
  }

  // 拱心亮面
  traceArch(ctx, cx, baseY, w * 0.045 * (spread / 0.38), topY + h * 0.15);
  const core = ctx.createLinearGradient(0, topY + h * 0.15, 0, baseY);
  core.addColorStop(0, `rgba(${p.glow},0.35)`);
  core.addColorStop(0.55, `rgba(${p.core},0.92)`);
  core.addColorStop(1, `rgba(${p.core},0.55)`);
  ctx.fillStyle = core;
  ctx.fill();

  // 中央光缝
  const slit = ctx.createLinearGradient(0, h * 0.12, 0, baseY);
  slit.addColorStop(0, 'rgba(255,255,255,0)');
  slit.addColorStop(0.4, `rgba(255,250,235,${0.82 + 0.1 * Math.sin(t * 2)})`);
  slit.addColorStop(1, 'rgba(255,240,210,0.5)');
  ctx.fillStyle = slit;
  const slitW = 8 + Math.sin(t * 1.6) * 2.4;
  ctx.fillRect(cx - slitW / 2, h * 0.14, slitW, baseY - h * 0.14);

  // 拱心人物剪影（逆光下的深色身影，边缘带一圈暖色轮廓光）
  if (opts.figure) {
    const figH = h * 0.44;
    const sway = Math.sin(t * 0.7) * figH * 0.012;
    const fx = cx + sway;
    const shoulder = baseY - figH * 0.72;
    const headY = baseY - figH * 0.85;
    const hem = figH * 0.2;
    ctx.save();
    ctx.shadowColor = `rgba(${p.core},0.95)`;
    ctx.shadowBlur = figH * 0.1;
    ctx.fillStyle = 'rgba(30,5,4,0.94)';
    // 长裙
    ctx.beginPath();
    ctx.moveTo(fx - figH * 0.045, shoulder);
    ctx.quadraticCurveTo(fx - hem * 0.5, baseY - figH * 0.28, fx - hem, baseY);
    ctx.lineTo(fx + hem, baseY);
    ctx.quadraticCurveTo(
      fx + hem * 0.5,
      baseY - figH * 0.28,
      fx + figH * 0.045,
      shoulder
    );
    ctx.closePath();
    ctx.fill();
    // 上身与头部
    ctx.beginPath();
    ctx.ellipse(fx, shoulder + figH * 0.08, figH * 0.05, figH * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(fx, headY, figH * 0.068, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawParticles(ctx, w, h, t, opts.blue ? '#bfe9ff' : '#ffd27a', 70, true);

  // 底部标题
  if (opts.title) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = `rgba(${p.glow},0.9)`;
    ctx.shadowBlur = 18;
    ctx.font = '700 34px "Noto Serif SC", "Songti SC", serif';
    ctx.fillStyle = 'rgba(255,246,228,0.96)';
    ctx.fillText(opts.titleText ?? '', cx, h * 0.9);
    ctx.shadowBlur = 0;
    ctx.font = '400 13px "Noto Sans SC", "PingFang SC", sans-serif';
    ctx.fillStyle = 'rgba(255,224,190,0.75)';
    ctx.fillText(opts.subtitleText ?? '', cx, h * 0.975);
    ctx.restore();
  }

  // 外屏作为氛围延展时整体压暗，突出门洞里的内嵌舞台
  if (opts.dim) {
    ctx.fillStyle = `rgba(6,2,8,${opts.dim})`;
    ctx.fillRect(0, 0, w, h);
  }
};

/** 副歌 · 金色黄昏与落日 */
const drawChorus = (ctx: Ctx, w: number, h: number, t: number) => {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#180603');
  bg.addColorStop(0.42, '#7a2810');
  bg.addColorStop(0.74, '#c06a2c');
  bg.addColorStop(1, '#e0a660');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const sunX = w / 2;
  const sunY = h * 0.6;
  drawRays(ctx, sunX, sunY, w * 0.42, 22, t, 'rgba(255,206,140,0.5)', 0.24);

  const sun = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, h * 0.44);
  sun.addColorStop(0, '#ffe9bd');
  sun.addColorStop(0.3, 'rgba(255,186,96,0.9)');
  sun.addColorStop(0.65, 'rgba(255,120,50,0.32)');
  sun.addColorStop(1, 'rgba(255,110,40,0)');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, h * 0.44, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 7; i++) {
    const y = h * (0.14 + i * 0.075);
    const offset = ((t * (10 + i * 4) + i * 240) % (w + 520)) - 260;
    const gradient = ctx.createLinearGradient(offset - 240, y, offset + 240, y);
    gradient.addColorStop(0, 'rgba(0,0,0,0)');
    gradient.addColorStop(
      0.5,
      i % 2 === 0 ? 'rgba(60,14,4,0.5)' : 'rgba(255,235,190,0.3)'
    );
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, y - 12, w, 24);
  }

  ctx.fillStyle = 'rgba(40,8,4,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 24) {
    const y = h * 0.82 + Math.sin(x * 0.006 + 1.2) * 16 + Math.sin(x * 0.017) * 7;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  drawParticles(ctx, w, h, t, '#fff1cc', 80, true);
};

/** 尾奏 · 红色黄昏沙漠与金色余晖 */
const drawClimax = (ctx: Ctx, w: number, h: number, t: number) => {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#1a0303');
  bg.addColorStop(0.4, '#8a1a0c');
  bg.addColorStop(0.72, '#ff4b3e');
  bg.addColorStop(1, '#ffcf6b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const sunX = w * 0.5;
  const sunY = h * 0.56;
  drawRays(ctx, sunX, sunY, w * 0.46, 26, t, 'rgba(255,207,107,0.6)', 0.55);

  const sun = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, h * 0.46);
  sun.addColorStop(0, '#fff7dd');
  sun.addColorStop(0.3, '#ffcf6b');
  sun.addColorStop(0.7, 'rgba(255,75,62,0.65)');
  sun.addColorStop(1, 'rgba(255,75,62,0)');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, h * 0.46, 0, Math.PI * 2);
  ctx.fill();

  for (let layer = 0; layer < 3; layer++) {
    ctx.fillStyle =
      layer === 0
        ? 'rgba(96,14,8,0.75)'
        : layer === 1
          ? 'rgba(58,8,5,0.88)'
          : 'rgba(24,3,2,0.96)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 20) {
      const base = h * (0.72 + layer * 0.075);
      const y =
        base + Math.sin(x * 0.006 + layer * 2.4) * 20 + Math.sin(x * 0.018 + t * 0.2) * 5;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  drawParticles(ctx, w, h, t, '#ffd27a', 100, true);
};

// ---------------------------------------------------------------- 外屏叠加

// ---------------------------------------------------------------- 歌词 / 视频 / 叠加

const drawScreenBadge = (ctx: Ctx, x: number, y: number, badge: string) => {
  if (!badge) return;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 6;
  ctx.font = 'italic 800 16px "Arial Black", "Noto Sans SC", sans-serif';
  ctx.fillStyle = '#ffe1a6';
  ctx.fillText(badge, x, y);
  const width = ctx.measureText(badge).width;
  ctx.fillStyle = '#ff5a4a';
  ctx.beginPath();
  ctx.arc(x + width + 12, y, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

/** 大屏歌词字幕：底部居中白字黑边 */
const drawScreenLyric = (ctx: Ctx, w: number, h: number, lyric: string) => {
  if (!lyric) return;
  const barY = h * 0.72;
  const bar = ctx.createLinearGradient(0, barY, 0, h);
  bar.addColorStop(0, 'rgba(0,0,0,0)');
  bar.addColorStop(0.5, 'rgba(0,0,0,0.42)');
  bar.addColorStop(1, 'rgba(0,0,0,0.72)');
  ctx.fillStyle = bar;
  ctx.fillRect(0, barY, w, h - barY);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${lyric.length > 12 ? 26 : 30}px "Noto Sans SC", "PingFang SC", sans-serif`;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.strokeText(lyric, w / 2, h - 38, w - 120);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(lyric, w / 2, h - 38, w - 120);
};

/** 两侧小屏播放现场直拍视频：模糊铺底 + 2.6:1 前景完整高度居中 */
const paintVideo = (
  ctx: Ctx,
  w: number,
  h: number,
  video: HTMLVideoElement,
  lyric: string,
  badge: string
) => {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return;

  // 背景：横幅放大模糊铺满
  const bgSrcH = Math.min(vh, vw / (w / h));
  const bgSy = (vh - bgSrcH) * 0.4;
  ctx.save();
  ctx.filter = 'blur(18px) brightness(0.42) saturate(1.1)';
  ctx.drawImage(video, 0, bgSy, vw, bgSrcH, -w * 0.05, -h * 0.08, w * 1.1, h * 1.16);
  ctx.restore();

  // 前景：2.6:1 裁切，保留人物上半身，提亮并增加对比
  const fgAspect = 2.6;
  const fgW = h * fgAspect;
  const fgX = (w - fgW) / 2;
  const srcH = Math.min(vh, vw / fgAspect);
  const srcY = (vh - srcH) * 0.32;
  ctx.save();
  ctx.filter = 'brightness(1.08) contrast(1.12) saturate(1.08)';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 24;
  ctx.drawImage(video, 0, srcY, vw, srcH, fgX, 0, fgW, h);
  ctx.restore();

  // 前景两侧柔化过渡到背景
  const fadeW = 84;
  const leftFade = ctx.createLinearGradient(fgX, 0, fgX + fadeW, 0);
  leftFade.addColorStop(0, 'rgba(6,4,12,0.55)');
  leftFade.addColorStop(1, 'rgba(6,4,12,0)');
  ctx.fillStyle = leftFade;
  ctx.fillRect(fgX, 0, fadeW, h);
  const rightFade = ctx.createLinearGradient(fgX + fgW, 0, fgX + fgW - fadeW, 0);
  rightFade.addColorStop(0, 'rgba(6,4,12,0.55)');
  rightFade.addColorStop(1, 'rgba(6,4,12,0)');
  ctx.fillStyle = rightFade;
  ctx.fillRect(fgX + fgW - fadeW, 0, fadeW, h);

  drawScreenBadge(ctx, 30, 22, badge);
  drawScreenLyric(ctx, w, h, lyric);
};

// ---------------------------------------------------------------- 曲目主题视觉

interface ThemeVisualOptions {
  part: 'outer' | 'center';
  style: ChapterStyle;
  /** 序幕阶段是否显示歌曲标题 */
  introTitle: boolean;
  title: string;
  subtitle: string;
  palette?: ScenePalette;
}

const drawThemeTitle = (
  ctx: Ctx,
  w: number,
  h: number,
  title: string,
  subtitle: string,
  color: string,
  glow: string,
  y = 0.5
) => {
  if (!title) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const size = Math.min(w * 0.12, h * 0.2);
  ctx.shadowColor = glow;
  ctx.shadowBlur = size * 0.5;
  ctx.font = `700 ${size}px "Noto Serif SC", "Songti SC", serif`;
  ctx.fillStyle = color;
  ctx.fillText(title, w / 2, h * y);
  ctx.shadowBlur = 0;
  if (subtitle) {
    ctx.font = `400 ${Math.max(12, size * 0.22)}px "Noto Sans SC", "PingFang SC", sans-serif`;
    ctx.fillStyle = rgba('#ffffff', 0.72);
    ctx.fillText(subtitle, w / 2, h * y + size * 0.72);
  }
  ctx.restore();
};

const drawRain = (
  ctx: Ctx,
  w: number,
  h: number,
  t: number,
  count: number,
  color: string,
  alpha: number,
  slant = 0.32
) => {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  for (let i = 0; i < count; i++) {
    const seed = i * 12.9898;
    const speed = 380 + (i % 5) * 110;
    const x =
      (((Math.sin(seed) * 0.5 + 0.5) * w * 1.3 + t * speed * slant + i * 37) %
        (w * 1.3)) -
      w * 0.15;
    const y = ((Math.cos(seed * 1.7) * 0.5 + 0.5) * h + t * speed) % h;
    const len = h * (0.05 + (i % 4) * 0.018);
    ctx.globalAlpha = alpha * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(seed + t * 2.2)));
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * slant, y + len);
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
};

/** 战马剪影（面向右，奔跑循环） */
const drawHorse = (
  ctx: Ctx,
  x: number,
  groundY: number,
  size: number,
  phase: number,
  color: string,
  rim: string
) => {
  const s = size;
  const bob = Math.sin(phase * 2) * s * 0.03;
  ctx.save();
  ctx.translate(x, groundY + bob);
  ctx.shadowColor = rim;
  ctx.shadowBlur = s * 0.22;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 躯干
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.52, s * 0.42, s * 0.21, -0.05, 0, Math.PI * 2);
  ctx.fill();

  // 颈与头
  ctx.beginPath();
  ctx.moveTo(s * 0.24, -s * 0.64);
  ctx.quadraticCurveTo(s * 0.44, -s * 0.92, s * 0.52, -s * 1.06);
  ctx.lineTo(s * 0.66, -s * 1.02);
  ctx.lineTo(s * 0.8, -s * 0.84);
  ctx.lineTo(s * 0.7, -s * 0.78);
  ctx.lineTo(s * 0.58, -s * 0.82);
  ctx.quadraticCurveTo(s * 0.48, -s * 0.7, s * 0.34, -s * 0.54);
  ctx.closePath();
  ctx.fill();

  // 耳朵
  ctx.beginPath();
  ctx.moveTo(s * 0.5, -s * 1.05);
  ctx.lineTo(s * 0.55, -s * 1.2);
  ctx.lineTo(s * 0.6, -s * 1.03);
  ctx.closePath();
  ctx.fill();

  // 鬃毛
  ctx.lineWidth = s * 0.05;
  ctx.beginPath();
  ctx.moveTo(s * 0.5, -s * 1.04);
  ctx.quadraticCurveTo(s * 0.34, -s * 0.9, s * 0.22, -s * 0.66);
  ctx.stroke();

  // 尾巴
  ctx.lineWidth = s * 0.07;
  ctx.beginPath();
  ctx.moveTo(-s * 0.4, -s * 0.62);
  ctx.quadraticCurveTo(
    -s * 0.7,
    -s * 0.8 + Math.sin(phase * 2) * s * 0.06,
    -s * 0.86,
    -s * 0.48
  );
  ctx.stroke();

  // 四条腿
  const leg = (hipX: number, offset: number, front: boolean) => {
    const swing = Math.sin(phase + offset);
    const lift = Math.max(0, Math.cos(phase + offset));
    const kneeX = hipX + swing * s * 0.18 + (front ? s * 0.05 : -s * 0.05);
    const kneeY = -s * 0.24;
    const hoofX = kneeX + (front ? s * 0.1 : -s * 0.12) + swing * s * 0.08;
    const hoofY = -lift * s * 0.16;
    ctx.lineWidth = s * 0.075;
    ctx.beginPath();
    ctx.moveTo(hipX, -s * 0.44);
    ctx.quadraticCurveTo(kneeX, kneeY, hoofX, hoofY);
    ctx.stroke();
  };
  leg(s * 0.25, 0, true);
  leg(s * 0.15, Math.PI, true);
  leg(-s * 0.25, Math.PI * 0.5, false);
  leg(-s * 0.15, Math.PI * 1.5, false);
  ctx.restore();
};

const drawFlames = (ctx: Ctx, w: number, h: number, t: number, intensity: number) => {
  const count = Math.max(8, Math.floor(w / 54));
  for (let i = 0; i < count; i++) {
    const fx = ((i + 0.5) / count) * w + Math.sin(t * 1.4 + i * 0.8) * 8;
    const fh =
      h *
      (0.1 + 0.06 * Math.sin(t * 2.8 + i * 1.7) + 0.04 * Math.sin(t * 4.3 + i * 0.6)) *
      intensity;
    const grad = ctx.createLinearGradient(0, h, 0, h - fh);
    grad.addColorStop(0, 'rgba(255,190,90,0.6)');
    grad.addColorStop(0.45, 'rgba(255,90,30,0.35)');
    grad.addColorStop(1, 'rgba(255,40,10,0)');
    ctx.fillStyle = grad;
    const half = 22 + (i % 3) * 8;
    ctx.beginPath();
    ctx.moveTo(fx - half, h);
    ctx.quadraticCurveTo(
      fx - half * 0.4,
      h - fh * 0.5,
      fx + Math.sin(t * 3 + i) * 8,
      h - fh
    );
    ctx.quadraticCurveTo(fx + half * 0.5, h - fh * 0.5, fx + half, h);
    ctx.closePath();
    ctx.fill();
  }
};

const drawPetalShape = (
  ctx: Ctx,
  x: number,
  y: number,
  size: number,
  rot: number,
  color: string,
  alpha: number
) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = size * 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.bezierCurveTo(size * 0.92, -size * 0.45, size * 0.7, size * 0.62, 0, size);
  ctx.bezierCurveTo(-size * 0.7, size * 0.62, -size * 0.92, -size * 0.45, 0, -size);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
};

/** 曹操 · 赤色战场：奔腾战马 + 刀光 + 青焰 + 地火 */
const paintBattle = (
  ctx: Ctx,
  w: number,
  h: number,
  t: number,
  opts: ThemeVisualOptions
) => {
  const { style, part } = opts;
  const interlude = style === 'interlude';
  const energy =
    style === 'climax'
      ? 1
      : style === 'chorus'
        ? 0.82
        : style === 'verse'
          ? 0.55
          : style === 'intro'
            ? 0.35
            : 0.5;
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  if (interlude) {
    bg.addColorStop(0, '#02080d');
    bg.addColorStop(0.55, '#08222d');
    bg.addColorStop(1, '#02070c');
  } else {
    bg.addColorStop(0, '#0a0202');
    bg.addColorStop(0.52, '#3a0a06');
    bg.addColorStop(1, '#0c0202');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const cx = w / 2;
  const horizon = h * 0.78;

  // 地平线余晖 / 青焰
  const glowColor = interlude ? '60,220,255' : '255,90,40';
  const glow = ctx.createRadialGradient(cx, horizon, 8, cx, horizon, w * 0.62);
  glow.addColorStop(0, `rgba(${glowColor},${0.5 * energy + 0.15})`);
  glow.addColorStop(0.45, `rgba(${glowColor},${0.2 * energy})`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // 两侧青色灵焰
  for (const side of [-1, 1]) {
    const ox = cx + side * w * (part === 'center' ? 0.34 : 0.4);
    const oy = h * 0.56;
    const orb = ctx.createRadialGradient(ox, oy, 2, ox, oy, h * (interlude ? 0.5 : 0.34));
    orb.addColorStop(0, `rgba(170,245,255,${interlude ? 0.65 : 0.35})`);
    orb.addColorStop(0.35, `rgba(50,200,255,${interlude ? 0.4 : 0.18})`);
    orb.addColorStop(1, 'rgba(0,160,255,0)');
    ctx.fillStyle = orb;
    ctx.fillRect(0, 0, w, h);
  }

  // 赤色刀光
  for (let i = 0; i < 14; i++) {
    const seed = i * 7.31;
    const y = h * (0.16 + (Math.sin(seed) * 0.5 + 0.5) * 0.6);
    const len = w * (0.08 + (i % 4) * 0.055);
    const speed = 0.3 + (i % 5) * 0.12;
    const x = ((seed * 37 + t * speed * w) % (w + len * 2)) - len;
    const grad = ctx.createLinearGradient(x, y, x + len, y - len * 0.2);
    grad.addColorStop(0, 'rgba(255,60,40,0)');
    grad.addColorStop(0.5, interlude ? 'rgba(140,240,255,0.5)' : 'rgba(255,100,60,0.65)');
    grad.addColorStop(1, 'rgba(255,230,190,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.5 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y - len * 0.2);
    ctx.stroke();
  }

  // 战马群（奔腾）
  const horseColor = interlude ? '#04141a' : '#160303';
  const rimColor = interlude ? 'rgba(90,230,255,0.8)' : 'rgba(255,110,60,0.85)';
  const herd =
    part === 'center'
      ? [
          { base: 0.16, scale: 0.5, speed: 0.055, phase: 0.4, alpha: 0.85 },
          { base: 0.5, scale: 0.72, speed: 0.07, phase: 1.7, alpha: 1 },
          { base: 0.82, scale: 0.46, speed: 0.05, phase: 3.1, alpha: 0.8 },
        ]
      : [
          { base: 0.08, scale: 0.46, speed: 0.05, phase: 0.2, alpha: 0.8 },
          { base: 0.28, scale: 0.62, speed: 0.07, phase: 1.2, alpha: 0.95 },
          { base: 0.5, scale: 0.5, speed: 0.06, phase: 2.4, alpha: 0.88 },
          { base: 0.7, scale: 0.68, speed: 0.075, phase: 3.3, alpha: 0.95 },
          { base: 0.9, scale: 0.44, speed: 0.05, phase: 4.2, alpha: 0.78 },
        ];
  for (const horse of herd) {
    const px = ((horse.base + t * horse.speed) % 1.4) - 0.2;
    const size = h * 0.36 * horse.scale;
    ctx.save();
    ctx.globalAlpha = horse.alpha * (0.65 + 0.35 * energy);
    drawHorse(ctx, px * w, horizon, size, t * 7 + horse.phase, horseColor, rimColor);
    ctx.restore();
  }

  // 地面火焰与余烬
  if (!interlude) {
    drawFlames(ctx, w, h, t, 0.7 + energy * 0.7);
    drawParticles(ctx, w, h, t, '#ffb066', 70, true);
  } else {
    drawParticles(ctx, w, h, t, '#9be8ff', 50, true);
  }

  if (opts.introTitle) {
    drawThemeTitle(
      ctx,
      w,
      h,
      opts.title,
      opts.subtitle,
      '#fff1e6',
      'rgba(255,90,50,0.9)'
    );
  }
};

/** 江南 · 水墨烟雨：远山、月色、雨丝、涟漪与乌篷船 */
const paintJiangnan = (
  ctx: Ctx,
  w: number,
  h: number,
  t: number,
  opts: ThemeVisualOptions
) => {
  const { style, part } = opts;
  const interlude = style === 'interlude';
  const energy =
    style === 'climax' ? 1 : style === 'chorus' ? 0.85 : style === 'verse' ? 0.6 : 0.4;
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  if (interlude) {
    bg.addColorStop(0, '#040c14');
    bg.addColorStop(0.5, '#0c2430');
    bg.addColorStop(1, '#050d14');
  } else {
    bg.addColorStop(0, '#05141a');
    bg.addColorStop(0.45, '#0f3438');
    bg.addColorStop(0.75, '#1d4f4e');
    bg.addColorStop(1, '#071a1e');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const waterY = h * 0.76;
  const moonX = w * (part === 'center' ? 0.72 : 0.78);
  const moonY = h * 0.24;
  const moonR = h * 0.13;

  // 月晕与月亮
  const halo = ctx.createRadialGradient(
    moonX,
    moonY,
    moonR * 0.2,
    moonX,
    moonY,
    moonR * 3.4
  );
  halo.addColorStop(0, 'rgba(220,250,244,0.5)');
  halo.addColorStop(0.35, 'rgba(150,225,215,0.18)');
  halo.addColorStop(1, 'rgba(120,210,200,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(236,252,246,0.92)';
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();

  // 层叠远山
  const layers = [
    { base: 0.44, amp: 0.075, color: 'rgba(58,116,114,0.55)', speed: 0.004 },
    { base: 0.52, amp: 0.085, color: 'rgba(34,84,86,0.72)', speed: 0.006 },
    { base: 0.6, amp: 0.07, color: 'rgba(18,58,62,0.86)', speed: 0.009 },
    { base: 0.68, amp: 0.05, color: 'rgba(8,36,40,0.95)', speed: 0.012 },
  ];
  layers.forEach((layer, li) => {
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 10) {
      const y =
        h * layer.base +
        Math.sin(x * layer.speed + li * 1.9 + t * 0.04) * h * layer.amp +
        Math.sin(x * layer.speed * 2.7 + li * 0.8) * h * layer.amp * 0.35;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // 山间雾气
    const mist = ctx.createLinearGradient(
      0,
      h * (layer.base - 0.02),
      0,
      h * (layer.base + 0.12)
    );
    mist.addColorStop(0, 'rgba(190,235,228,0)');
    mist.addColorStop(0.5, `rgba(190,235,228,${0.05 + 0.03 * Math.sin(t * 0.3 + li)})`);
    mist.addColorStop(1, 'rgba(190,235,228,0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, h * (layer.base - 0.02), w, h * 0.16);
  });

  // 拱桥剪影
  const bridgeX = w * (part === 'center' ? 0.22 : 0.2);
  const bridgeW = w * 0.24;
  const bridgeY = waterY + h * 0.005;
  ctx.strokeStyle = 'rgba(4,24,26,0.95)';
  ctx.lineWidth = Math.max(3, h * 0.018);
  ctx.beginPath();
  ctx.moveTo(bridgeX - bridgeW / 2, bridgeY);
  ctx.quadraticCurveTo(bridgeX, bridgeY - h * 0.13, bridgeX + bridgeW / 2, bridgeY);
  ctx.stroke();
  ctx.fillStyle = 'rgba(4,24,26,0.95)';
  ctx.fillRect(
    bridgeX - bridgeW / 2 - h * 0.02,
    bridgeY - h * 0.012,
    bridgeW + h * 0.04,
    h * 0.018
  );

  // 水面
  const water = ctx.createLinearGradient(0, waterY, 0, h);
  water.addColorStop(0, 'rgba(10,42,46,0.72)');
  water.addColorStop(1, 'rgba(3,16,20,0.96)');
  ctx.fillStyle = water;
  ctx.fillRect(0, waterY, w, h - waterY);

  // 月光倒影
  ctx.save();
  for (let i = 0; i < 14; i++) {
    const y = waterY + (i / 14) * (h - waterY) + h * 0.01;
    const wobble = Math.sin(t * 1.6 + i * 1.3) * w * 0.012;
    const width = moonR * (1.5 + (i % 3) * 0.5);
    ctx.globalAlpha = 0.32 * (1 - i / 16);
    ctx.fillStyle = '#e6fbf5';
    ctx.fillRect(moonX - width / 2 + wobble, y, width, Math.max(1.5, h * 0.006));
  }
  ctx.restore();

  // 水波细纹
  ctx.strokeStyle = 'rgba(190,240,232,0.22)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const y = waterY + ((i + 1) / 7) * (h - waterY);
    ctx.beginPath();
    for (let x = 0; x <= w; x += 14) {
      const yy = y + Math.sin(x * 0.02 + t * 1.2 + i) * 2.2;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // 鼓点涟漪
  const rippleCount = style === 'chorus' || style === 'climax' ? 5 : 3;
  for (let k = 0; k < rippleCount; k++) {
    const p = (t * 0.42 + k / rippleCount) % 1;
    const rx = w * (0.05 + p * 0.34);
    const ry = rx * 0.16;
    ctx.strokeStyle = `rgba(200,244,238,${0.34 * (1 - p)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, waterY + (h - waterY) * 0.55, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 乌篷船与船灯
  const boatX = (((t * 0.015) % 1.3) - 0.15) * w;
  const boatY = waterY + (h - waterY) * 0.42 + Math.sin(t * 1.4) * 2;
  const bs = h * 0.07;
  ctx.save();
  ctx.translate(boatX, boatY);
  ctx.fillStyle = 'rgba(3,18,20,0.96)';
  ctx.beginPath();
  ctx.moveTo(-bs * 1.5, 0);
  ctx.quadraticCurveTo(-bs * 1.2, bs * 0.42, bs * 1.4, bs * 0.32);
  ctx.quadraticCurveTo(bs * 1.6, 0, bs * 1.1, -bs * 0.08);
  ctx.lineTo(-bs * 1.2, -bs * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-bs * 0.1, -bs * 0.08, bs * 0.55, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  const lamp = ctx.createRadialGradient(
    bs * 0.8,
    -bs * 0.35,
    0,
    bs * 0.8,
    -bs * 0.35,
    bs * 0.9
  );
  lamp.addColorStop(0, 'rgba(255,214,140,0.95)');
  lamp.addColorStop(0.4, 'rgba(255,170,80,0.4)');
  lamp.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = lamp;
  ctx.beginPath();
  ctx.arc(bs * 0.8, -bs * 0.35, bs * 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 烟雨
  drawRain(
    ctx,
    w,
    h,
    t,
    style === 'intro' ? 60 : 110,
    'rgba(205,245,240,0.55)',
    0.35 + energy * 0.25
  );

  // 水墨晕染
  for (let i = 0; i < 3; i++) {
    const bx = w * (0.12 + i * 0.36);
    const by = h * (0.86 + (i % 2) * 0.05);
    const blob = ctx.createRadialGradient(bx, by, 2, bx, by, h * 0.3);
    blob.addColorStop(0, 'rgba(2,14,16,0.5)');
    blob.addColorStop(1, 'rgba(2,14,16,0)');
    ctx.fillStyle = blob;
    ctx.fillRect(0, 0, w, h);
  }

  if (opts.introTitle) {
    drawThemeTitle(
      ctx,
      w,
      h,
      opts.title,
      opts.subtitle,
      '#eafcf7',
      'rgba(120,225,215,0.9)'
    );
  }
};

/** 修炼爱情 · 全息花瓣：悬浮花环、光带与星尘 */
const paintPetals = (
  ctx: Ctx,
  w: number,
  h: number,
  t: number,
  opts: ThemeVisualOptions
) => {
  const { style, part } = opts;
  const interlude = style === 'interlude';
  const energy =
    style === 'climax' ? 1 : style === 'chorus' ? 0.85 : style === 'verse' ? 0.55 : 0.35;
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  if (interlude) {
    bg.addColorStop(0, '#050a1e');
    bg.addColorStop(0.5, '#101c48');
    bg.addColorStop(1, '#060a20');
  } else {
    bg.addColorStop(0, '#0b0524');
    bg.addColorStop(0.5, '#2a1358');
    bg.addColorStop(1, '#12082e');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h * 0.5;

  // 星云光晕
  const nebula = [
    { x: 0.22, y: 0.32, color: interlude ? '90,150,255' : '190,110,255' },
    { x: 0.78, y: 0.66, color: interlude ? '120,220,255' : '255,120,190' },
  ];
  for (const item of nebula) {
    const g = ctx.createRadialGradient(
      w * item.x,
      h * item.y,
      4,
      w * item.x,
      h * item.y,
      w * 0.42
    );
    g.addColorStop(0, `rgba(${item.color},${0.26 + 0.08 * Math.sin(t * 0.6)})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // 全息花环
  const bloom = 0.72 + energy * 0.34;
  const radius = h * (part === 'center' ? 0.34 : 0.3) * bloom;
  const petalColors = interlude
    ? ['rgba(140,200,255,0.5)', 'rgba(200,230,255,0.45)']
    : ['rgba(255,180,220,0.5)', 'rgba(210,170,255,0.45)'];
  ctx.save();
  ctx.translate(cx, cy);
  for (let layer = 0; layer < 2; layer++) {
    const count = layer === 0 ? 12 : 8;
    const len = radius * (layer === 0 ? 1 : 0.62);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + t * (layer === 0 ? 0.07 : -0.1);
      const breathe = 0.86 + 0.14 * Math.sin(t * 1.1 + i * 0.9 + layer);
      ctx.save();
      ctx.rotate(angle);
      const grad = ctx.createLinearGradient(0, 0, len, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0.05)');
      grad.addColorStop(0.55, petalColors[layer]);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.strokeStyle = 'rgba(255,235,255,0.35)';
      ctx.lineWidth = 1.2;
      ctx.shadowColor = interlude ? 'rgba(130,200,255,0.8)' : 'rgba(255,160,220,0.85)';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(
        len * 0.35,
        -len * 0.28 * breathe,
        len * 0.78,
        -len * 0.2,
        len,
        0
      );
      ctx.bezierCurveTo(len * 0.78, len * 0.2, len * 0.35, len * 0.28 * breathe, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
  // 花心
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 0.34);
  core.addColorStop(0, 'rgba(255,245,255,0.85)');
  core.addColorStop(0.4, interlude ? 'rgba(130,200,255,0.4)' : 'rgba(255,170,220,0.42)');
  core.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
  ctx.fill();
  // 全息环
  for (let i = 0; i < 3; i++) {
    const rr = radius * (1.06 + i * 0.2);
    ctx.strokeStyle = `rgba(190,220,255,${0.22 - i * 0.05})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, rr, rr * 0.34, Math.sin(t * 0.25 + i) * 0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // 光带
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const y = h * (0.3 + i * 0.2);
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(
      0.5,
      interlude ? 'rgba(150,210,255,0.28)' : 'rgba(255,180,230,0.3)'
    );
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2 + i;
    ctx.shadowColor = interlude ? 'rgba(120,190,255,0.8)' : 'rgba(255,150,220,0.8)';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 18) {
      const yy = y + Math.sin(x * 0.008 + t * (0.8 + i * 0.2) + i * 2) * h * 0.07;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.restore();

  // 飘落花瓣
  const petalCount =
    style === 'intro' ? 22 : style === 'chorus' || style === 'climax' ? 54 : 34;
  const colors = interlude
    ? ['#bfe4ff', '#dcefff', '#9bc8ff']
    : ['#f9a8d4', '#e9d5ff', '#ffffff', '#fbcfe8'];
  for (let i = 0; i < petalCount; i++) {
    const seed = i * 12.9898;
    const baseX = (Math.sin(seed) * 0.5 + 0.5) * w * 1.1 - w * 0.05;
    const x = baseX + Math.sin(t * 0.4 + i) * w * 0.04;
    const speed = 16 + (i % 6) * 9;
    const y = ((((Math.cos(seed * 1.7) * 0.5 + 0.5) * h - t * speed) % h) + h) % h;
    const size = h * (0.014 + (i % 4) * 0.009);
    const rot = t * (0.3 + (i % 5) * 0.12) + seed;
    const alpha = 0.5 + 0.4 * Math.sin(t * 1.2 + i * 1.7);
    drawPetalShape(
      ctx,
      x,
      y,
      size,
      rot,
      colors[i % colors.length],
      Math.max(0.12, alpha)
    );
  }

  drawParticles(ctx, w, h, t, interlude ? '#cfe8ff' : '#fbd5ec', 60, false);

  if (opts.introTitle) {
    drawThemeTitle(
      ctx,
      w,
      h,
      opts.title,
      opts.subtitle,
      '#fff2fa',
      interlude ? 'rgba(120,190,255,0.9)' : 'rgba(255,150,220,0.9)'
    );
  }
};

const drawPianoKeys = (ctx: Ctx, w: number, h: number, t: number, energy: number) => {
  const keyH = h * 0.17;
  const top = h - keyH;
  const whiteCount = Math.max(14, Math.round(w / 52));
  const keyW = w / whiteCount;

  // 顶部光带
  const bar = ctx.createLinearGradient(0, top - h * 0.02, 0, top);
  bar.addColorStop(0, 'rgba(120,180,255,0)');
  bar.addColorStop(1, `rgba(160,210,255,${0.25 + energy * 0.2})`);
  ctx.fillStyle = bar;
  ctx.fillRect(0, top - h * 0.02, w, h * 0.02);

  for (let i = 0; i < whiteCount; i++) {
    const press = Math.max(0, Math.sin(t * (1.2 + (i % 5) * 0.3) + i * 0.9)) * energy;
    const x = i * keyW;
    const grad = ctx.createLinearGradient(0, top, 0, h);
    grad.addColorStop(0, `rgba(${232 + press * 23},${242 + press * 10},255,0.92)`);
    grad.addColorStop(1, `rgba(${150 + press * 40},${188 + press * 30},235,0.78)`);
    ctx.fillStyle = grad;
    ctx.fillRect(x + 1, top + press * h * 0.012, keyW - 2, keyH);
    ctx.strokeStyle = 'rgba(20,40,70,0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 1, top + press * h * 0.012, keyW - 2, keyH);
  }
  // 黑键
  const pattern = [1, 1, 0, 1, 1, 1, 0];
  for (let i = 0; i < whiteCount - 1; i++) {
    if (!pattern[i % 7]) continue;
    const x = (i + 1) * keyW - keyW * 0.3;
    ctx.fillStyle = 'rgba(6,14,30,0.94)';
    ctx.fillRect(x, top, keyW * 0.6, keyH * 0.62);
  }
  // 高光扫过
  const sweep = ((t * 0.18) % 1.4) * w - w * 0.2;
  const gloss = ctx.createLinearGradient(sweep - 90, 0, sweep + 90, 0);
  gloss.addColorStop(0, 'rgba(255,255,255,0)');
  gloss.addColorStop(0.5, 'rgba(210,235,255,0.22)');
  gloss.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gloss;
  ctx.fillRect(0, top, w, keyH);
};

/** 可惜没如果 · 雨夜钢琴：聚光灯、琴键、雨丝与音符 */
const paintPiano = (
  ctx: Ctx,
  w: number,
  h: number,
  t: number,
  opts: ThemeVisualOptions
) => {
  const { style } = opts;
  const interlude = style === 'interlude';
  const energy =
    style === 'climax' ? 1 : style === 'chorus' ? 0.85 : style === 'verse' ? 0.5 : 0.35;
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  if (interlude) {
    bg.addColorStop(0, '#020712');
    bg.addColorStop(0.55, '#071a36');
    bg.addColorStop(1, '#030916');
  } else {
    bg.addColorStop(0, '#040b1c');
    bg.addColorStop(0.55, '#0d2242');
    bg.addColorStop(1, '#050c1a');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h * 0.42;

  // 聚光灯锥
  const cone = ctx.createLinearGradient(cx, 0, cx, h);
  cone.addColorStop(0, `rgba(190,225,255,${0.3 + energy * 0.18})`);
  cone.addColorStop(0.55, `rgba(130,185,255,${0.1 + energy * 0.06})`);
  cone.addColorStop(1, 'rgba(110,170,255,0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.035, 0);
  ctx.lineTo(cx + w * 0.035, 0);
  ctx.lineTo(cx + w * 0.2, h);
  ctx.lineTo(cx - w * 0.2, h);
  ctx.closePath();
  ctx.fill();

  // 圆形冷光
  const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, h * 0.5);
  halo.addColorStop(0, `rgba(170,215,255,${0.2 + energy * 0.2})`);
  halo.addColorStop(0.45, 'rgba(90,150,255,0.1)');
  halo.addColorStop(1, 'rgba(60,120,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  // 雨丝
  drawRain(ctx, w, h, t, 120, 'rgba(190,220,255,0.5)', 0.3 + energy * 0.2);

  // 漂浮音符
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const noteCount = style === 'intro' ? 8 : 16;
  for (let i = 0; i < noteCount; i++) {
    const seed = i * 9.17;
    const x =
      (Math.sin(seed) * 0.5 + 0.5) * w * 0.9 + w * 0.05 + Math.sin(t * 0.6 + i) * 16;
    const y =
      ((((Math.cos(seed * 1.4) * 0.5 + 0.5) * h - t * (18 + (i % 5) * 7)) % (h * 0.78)) +
        h * 0.78) %
      (h * 0.78);
    const size = h * (0.045 + (i % 3) * 0.02);
    ctx.globalAlpha = 0.22 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.4 + seed));
    ctx.fillStyle = '#cfe6ff';
    ctx.shadowColor = 'rgba(120,180,255,0.9)';
    ctx.shadowBlur = 14;
    ctx.font = `400 ${size}px "Noto Serif SC", "Songti SC", serif`;
    ctx.fillText(i % 2 === 0 ? '♪' : '♫', x, y);
  }
  ctx.restore();

  // 水面反光
  ctx.save();
  for (let i = 0; i < 8; i++) {
    const y = h * (0.62 + i * 0.024);
    const ww = w * (0.18 + (i % 3) * 0.06) * (1 + 0.12 * Math.sin(t * 1.5 + i));
    ctx.globalAlpha = 0.1 + 0.06 * Math.sin(t * 1.8 + i);
    ctx.fillStyle = '#9cc8ff';
    ctx.fillRect(cx - ww / 2 + Math.sin(t * 1.1 + i * 1.7) * 12, y, ww, 2);
  }
  ctx.restore();

  drawPianoKeys(ctx, w, h, t, energy);
  drawParticles(ctx, w, h, t, '#bfdcff', 46, false);

  if (opts.introTitle) {
    drawThemeTitle(
      ctx,
      w,
      h,
      opts.title,
      opts.subtitle,
      '#f0f7ff',
      'rgba(120,180,255,0.9)'
    );
  }
};

/** 不为谁而作的歌 · 星芒：金色星体、扩散星尘与逆光身影 */
const paintStarlight = (
  ctx: Ctx,
  w: number,
  h: number,
  t: number,
  opts: ThemeVisualOptions
) => {
  const { style, part } = opts;
  const interlude = style === 'interlude';
  const energy =
    style === 'climax' ? 1 : style === 'chorus' ? 0.86 : style === 'verse' ? 0.55 : 0.36;
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  if (interlude) {
    bg.addColorStop(0, '#0b0a10');
    bg.addColorStop(0.5, '#2a2418');
    bg.addColorStop(1, '#0a0806');
  } else {
    bg.addColorStop(0, '#140a03');
    bg.addColorStop(0.5, '#3a1c05');
    bg.addColorStop(1, '#0b0602');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h * 0.46;
  const orbR = h * (0.16 + energy * 0.06);

  // 巨大星芒
  drawRays(
    ctx,
    cx,
    cy,
    Math.max(w, h) * 0.8,
    28,
    t,
    `rgba(255,205,120,${0.35 + energy * 0.2})`,
    0.35 + energy * 0.25
  );

  // 星体光晕
  const orb = ctx.createRadialGradient(cx, cy, 2, cx, cy, orbR * 3.2);
  orb.addColorStop(0, 'rgba(255,250,235,0.98)');
  orb.addColorStop(0.18, 'rgba(255,220,140,0.85)');
  orb.addColorStop(0.45, `rgba(255,160,60,${0.28 + energy * 0.12})`);
  orb.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = orb;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,252,240,0.95)';
  ctx.beginPath();
  ctx.arc(cx, cy, orbR * 0.55, 0, Math.PI * 2);
  ctx.fill();

  // 横向镜头光斑
  const flare = ctx.createLinearGradient(0, cy, w, cy);
  flare.addColorStop(0, 'rgba(255,220,150,0)');
  flare.addColorStop(0.5, `rgba(255,235,180,${0.3 + energy * 0.2})`);
  flare.addColorStop(1, 'rgba(255,220,150,0)');
  ctx.fillStyle = flare;
  ctx.fillRect(0, cy - 2, w, 4);

  // 人物剪影（中屏 / 主歌与副歌）
  if (part === 'center' && style !== 'interlude') {
    const figH = h * 0.4;
    const baseY = h * 0.97;
    const fx = cx + Math.sin(t * 0.7) * figH * 0.012;
    const shoulder = baseY - figH * 0.72;
    ctx.save();
    ctx.shadowColor = 'rgba(255,220,160,0.9)';
    ctx.shadowBlur = figH * 0.1;
    ctx.fillStyle = 'rgba(18,8,2,0.94)';
    ctx.beginPath();
    ctx.moveTo(fx - figH * 0.045, shoulder);
    ctx.quadraticCurveTo(fx - figH * 0.12, baseY - figH * 0.28, fx - figH * 0.2, baseY);
    ctx.lineTo(fx + figH * 0.2, baseY);
    ctx.quadraticCurveTo(
      fx + figH * 0.12,
      baseY - figH * 0.28,
      fx + figH * 0.045,
      shoulder
    );
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(fx, shoulder + figH * 0.08, figH * 0.05, figH * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(fx, baseY - figH * 0.85, figH * 0.068, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 星尘扩散环
  const ringCount = style === 'chorus' || style === 'climax' ? 4 : 2;
  for (let ring = 0; ring < ringCount; ring++) {
    const p = (t * (0.24 + ring * 0.03) + ring / ringCount) % 1;
    const dots = 44;
    for (let i = 0; i < dots; i++) {
      const a = (i / dots) * Math.PI * 2 + ring * 0.8;
      const rr = p * Math.max(w, h) * (part === 'center' ? 0.72 : 0.62);
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr * 0.6;
      ctx.globalAlpha = (1 - p) * 0.8 * (0.5 + 0.5 * Math.sin(t * 3 + i));
      ctx.fillStyle = i % 3 === 0 ? '#fff6dc' : '#ffd48a';
      ctx.beginPath();
      ctx.arc(x, y, 1.4 + (i % 3) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // 星点闪烁
  for (let i = 0; i < 80; i++) {
    const seed = i * 12.9898;
    const x = (Math.sin(seed) * 0.5 + 0.5) * w;
    const y = (Math.cos(seed * 1.7) * 0.5 + 0.5) * h * 0.85;
    const tw = 0.5 + 0.5 * Math.sin(t * (1.2 + (i % 4) * 0.4) + i);
    ctx.globalAlpha = 0.25 + 0.55 * tw;
    ctx.fillStyle = i % 4 === 0 ? '#ffffff' : '#ffe0a0';
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + (i % 3) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawParticles(ctx, w, h, t, '#ffe2a8', 50, true);

  if (opts.introTitle) {
    drawThemeTitle(
      ctx,
      w,
      h,
      opts.title,
      opts.subtitle,
      '#fff8e8',
      'rgba(255,190,90,0.9)'
    );
  }
};

/** 按曲目主题分发章节画面（视频未就绪 / 无直拍视频时使用） */
const paintThemeVisual = (
  ctx: Ctx,
  w: number,
  h: number,
  t: number,
  theme: SceneVisualTheme,
  opts: ThemeVisualOptions
) => {
  switch (theme) {
    case 'battle':
      paintBattle(ctx, w, h, t, opts);
      return;
    case 'jiangnan':
      paintJiangnan(ctx, w, h, t, opts);
      return;
    case 'petals':
      paintPetals(ctx, w, h, t, opts);
      return;
    case 'piano':
      paintPiano(ctx, w, h, t, opts);
      return;
    case 'starlight':
      paintStarlight(ctx, w, h, t, opts);
      return;
    default: {
      // arch：一千年以后 · 红金玫瑰窗 / 尖拱
      if (opts.part === 'center') {
        paintArch(ctx, w, h, t, {
          figure: true,
          blue: opts.style === 'interlude',
          spread: 0.36,
        });
        return;
      }
      if (opts.style === 'intro' || opts.style === 'verse') {
        paintArch(ctx, w, h, t, {
          title: opts.style === 'intro' && opts.introTitle,
          titleText: opts.title,
          subtitleText: opts.subtitle,
          spread: 0.46,
          dim: 0.24,
        });
      } else if (opts.style === 'interlude') {
        paintArch(ctx, w, h, t, { blue: true, spread: 0.46, dim: 0.24 });
      } else if (opts.style === 'chorus') {
        drawChorus(ctx, w, h, t);
      } else {
        drawClimax(ctx, w, h, t);
      }
    }
  }
};

/** 两侧小屏叠加：暗角、拼接缝、扫描线与呼吸亮度 */
const drawOuterOverlay = (ctx: Ctx, w: number, h: number, t: number) => {
  const vignette = ctx.createLinearGradient(0, 0, 0, h);
  vignette.addColorStop(0, 'rgba(0,0,0,0.36)');
  vignette.addColorStop(0.18, 'rgba(0,0,0,0)');
  vignette.addColorStop(0.84, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.46)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);

  // 每块小屏由两块 LED 屏拼接
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(w / 3 - 1.5, 0, 3, h);
  ctx.fillRect((w * 2) / 3 - 1.5, 0, 3, h);

  drawScanlines(ctx, w, h, 0.05);

  const pulse = 0.025 + 0.025 * Math.sin(t * 2.4);
  ctx.fillStyle = `rgba(255,255,255,${Math.max(0, pulse)})`;
  ctx.fillRect(0, 0, w, h);
};

// ---------------------------------------------------------------- 对外接口

export interface StageDrawOptions {
  style: ChapterStyle;
  t: number;
  lyric: string;
  /** 现场直拍视频；未就绪时退回章节程序视觉 */
  video: HTMLVideoElement | null;
  /** 开场进度：0 = 真实待机素材，1 = 演出画面（直拍视频 / 章节视觉） */
  showMix: number;
  /** 关屏待机内容混合：0 = 待机主视觉，1 = 诗句待机 */
  standbyMix: number;
  /** 尾声收屏时向待机主视觉过渡的权重 */
  endMix: number;
  /** 序幕阶段是否显示歌曲标题 */
  introTitle: boolean;
  /** 当前章节的灯光配色（按曲目章节配置） */
  palette?: ScenePalette;
}

export interface StagePainterOptions {
  /** 关屏待机素材（整屏图片） */
  screens?: LiveSceneScreens;
  /** 大屏视频角标文案 */
  badge?: string;
  /** 大屏序幕标题 / 副标题 */
  title?: string;
  subtitle?: string;
  /** 曲目视觉主题（无直拍视频 / 无待机素材时按主题程序绘制） */
  theme?: SceneVisualTheme;
  /** 无待机素材时程序待机画面展示的诗句 */
  standbyQuote?: string;
}

/**
 * 舞台 LED 屏绘制器：左右两侧小屏（4:1）+ 中间大屏（2:1），三块屏同平面、无开门动画。
 * 开场待机与两侧小屏优先采用现场素材（真实待机画面 / 现场直拍视频），
 * 无素材的曲目按曲目视觉主题程序绘制，每首曲目一套主题画面。
 * 素材与文案均由场景配置注入，可复用于其他城市场次。
 */
export class StagePainter {
  readonly outerCanvas = createCanvas(OUTER_CANVAS_W, OUTER_CANVAS_H);
  readonly centerCanvas = createCanvas(CENTER_CANVAS_W, CENTER_CANVAS_H);

  private outerCtx: Ctx;
  private centerCtx: Ctx;
  private assets: ScreenAssets;
  private badge: string;
  private title: string;
  private subtitle: string;
  private theme: SceneVisualTheme;
  private standbyQuote: string;

  constructor(options: StagePainterOptions = {}) {
    this.outerCtx = this.outerCanvas.getContext('2d')!;
    this.centerCtx = this.centerCanvas.getContext('2d')!;
    this.assets = {
      standbyLogo: loadImage(options.screens?.standbyLogo),
      standbyPoem: loadImage(options.screens?.standbyPoem),
    };
    this.badge = options.badge ?? '';
    this.title = options.title ?? '';
    this.subtitle = options.subtitle ?? '';
    this.theme = options.theme ?? 'arch';
    this.standbyQuote = options.standbyQuote ?? '';
  }

  /** 切换曲目：更新待机素材、标题文案与视觉主题 */
  setTrack(options: StagePainterOptions) {
    this.assets = {
      standbyLogo: loadImage(options.screens?.standbyLogo),
      standbyPoem: loadImage(options.screens?.standbyPoem),
    };
    this.badge = options.badge ?? '';
    this.title = options.title ?? '';
    this.subtitle = options.subtitle ?? '';
    this.theme = options.theme ?? 'arch';
    this.standbyQuote = options.standbyQuote ?? '';
  }

  draw(opts: StageDrawOptions) {
    this.drawOuter(opts);
    this.drawCenter(opts);
  }

  /** 待机画面：有现场素材用素材，无素材按曲目主题程序绘制 */
  private paintStandby(
    ctx: Ctx,
    w: number,
    h: number,
    part: 'outer' | 'center',
    mix: number,
    t: number
  ) {
    if (isReady(this.assets.standbyLogo) || isReady(this.assets.standbyPoem)) {
      paintStandbyImage(ctx, w, h, this.assets, part, mix, t);
      return;
    }
    paintProceduralStandby(
      ctx,
      w,
      h,
      part,
      this.theme,
      t,
      this.title,
      this.subtitle,
      this.standbyQuote,
      mix
    );
  }

  /** 两侧小屏：开场用待机画面，之后播放现场直拍视频 / 曲目主题画面 */
  private drawOuter(opts: StageDrawOptions) {
    const ctx = this.outerCtx;
    const w = OUTER_CANVAS_W;
    const h = OUTER_CANVAS_H;
    const { t, showMix, standbyMix, endMix, style, lyric, video } = opts;

    if (showMix < 0.999) {
      this.paintStandby(ctx, w, h, 'outer', standbyMix, t);
      if (showMix > 0.001) {
        ctx.save();
        ctx.globalAlpha = showMix;
        this.paintOuterShow(ctx, w, h, style, t, lyric, video, opts);
        ctx.restore();
      }
    } else {
      this.paintOuterShow(ctx, w, h, style, t, lyric, video, opts);
    }

    if (endMix > 0) {
      ctx.save();
      ctx.globalAlpha = endMix;
      this.paintStandby(ctx, w, h, 'outer', 0, t);
      ctx.restore();
    }

    drawOuterOverlay(ctx, w, h, t);
  }

  private paintOuterShow(
    ctx: Ctx,
    w: number,
    h: number,
    style: ChapterStyle,
    t: number,
    lyric: string,
    video: HTMLVideoElement | null,
    opts: StageDrawOptions
  ) {
    const ready = Boolean(video && video.readyState >= 2 && video.videoWidth > 0);
    if (ready && video) {
      paintVideo(ctx, w, h, video, lyric, this.badge);
      return;
    }
    paintThemeVisual(ctx, w, h, t, this.theme, {
      part: 'outer',
      style,
      introTitle: opts.introTitle,
      title: this.title,
      subtitle: this.subtitle,
      palette: opts.palette,
    });
    if (lyric) drawScreenLyric(ctx, w, h, lyric);
  }

  /** 中间大屏：开场用待机画面，之后按曲目主题绘制章节画面 */
  private drawCenter(opts: StageDrawOptions) {
    const ctx = this.centerCtx;
    const w = CENTER_CANVAS_W;
    const h = CENTER_CANVAS_H;
    const { t, showMix, standbyMix, endMix, style } = opts;

    const paintShow = () =>
      paintThemeVisual(ctx, w, h, t, this.theme, {
        part: 'center',
        style,
        introTitle: false,
        title: this.title,
        subtitle: this.subtitle,
        palette: opts.palette,
      });

    if (showMix < 0.999) {
      this.paintStandby(ctx, w, h, 'center', standbyMix, t);
      if (showMix > 0.001) {
        ctx.save();
        ctx.globalAlpha = showMix;
        paintShow();
        ctx.restore();
      }
    } else {
      paintShow();
    }

    if (endMix > 0) {
      ctx.save();
      ctx.globalAlpha = endMix;
      this.paintStandby(ctx, w, h, 'center', 0, t);
      ctx.restore();
    }
  }
}
