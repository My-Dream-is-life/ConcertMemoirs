import { FC, memo, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  DEFAULT_TEXT_ICON,
  DEFAULT_FONT_SIZE_RANGE,
  DEFAULT_SPEED_RANGE,
} from '@/constants';

interface ParticlesProps {
  particleCount?: number;
  textIcon?: string[];
  fontSizeRange?: [number, number];
  speedRange?: [number, number];
}

interface Particle {
  key: number;
  icon: string;
  left: number;
  top: number;
  animationDelay: number;
  animationDuration: number;
  fontSize: number;
  opacity: number;
  rotate: number;
  zIndex: number;
  floatDuration: number;
  transitionDelay: number;
}

const createParticles = (
  count: number,
  icons: string[],
  fontSizeRange: [number, number],
  speedRange: [number, number]
): Particle[] => {
  const [minSize, maxSize] = fontSizeRange;
  const [minSpeed, maxSpeed] = speedRange;

  return Array.from({ length: count }, (_, index) => ({
    key: index,
    icon: icons[Math.floor(Math.random() * icons.length)],
    left: Math.random() * 100,
    top: Math.random() * 100,
    animationDelay: Math.random() * 5,
    animationDuration: minSpeed + Math.random() * (maxSpeed - minSpeed),
    fontSize: minSize + Math.random() * (maxSize - minSize),
    opacity: 0.1 + Math.random() * 0.5,
    rotate: Math.random() * 360,
    zIndex: Math.floor(Math.random() * 10),
    floatDuration: 3 + Math.random() * 2,
    transitionDelay: Math.random() * 2,
  }));
};

const BaseParticles: FC<ParticlesProps> = ({
  particleCount = 40,
  textIcon = DEFAULT_TEXT_ICON,
  fontSizeRange = DEFAULT_FONT_SIZE_RANGE,
  speedRange = DEFAULT_SPEED_RANGE,
}) => {
  // 粒子随机参数只在配置变化时生成一次，父组件重渲染不会重置粒子
  const particles = useMemo(
    () => createParticles(particleCount, textIcon, fontSizeRange, speedRange),
    [particleCount, textIcon, fontSizeRange, speedRange]
  );

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {particles.map((particle) => (
        <motion.div
          key={particle.key}
          className="animate-float absolute text-purple-400"
          style={{
            left: `${particle.left}%`,
            top: `${particle.top}%`,
            animationDelay: `${particle.animationDelay}s`,
            animationDuration: `${particle.animationDuration}s`,
            fontSize: `${particle.fontSize}px`,
            opacity: particle.opacity,
            filter: 'drop-shadow(0 0 2px currentColor)',
            transform: `rotate(${particle.rotate}deg)`,
            zIndex: particle.zIndex,
          }}
          animate={{
            y: [0, -30, 0],
            opacity: [0.3, 0.8, 0.3],
            scale: [1, 1.5, 1],
          }}
          transition={{
            duration: particle.floatDuration,
            repeat: Infinity,
            delay: particle.transitionDelay,
          }}
        >
          {particle.icon}
        </motion.div>
      ))}
    </div>
  );
};

export default memo(BaseParticles);
