import { motion, type HTMLMotionProps } from 'motion/react';
import type { ReactNode } from 'react';

export const JIGGLE_SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 13,
  mass: 0.75,
};

export const SOFT_SPRING = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 18,
  mass: 0.85,
};

export const JIGGLE_TAP = {
  scaleX: 1.07,
  scaleY: 0.91,
  rotate: -0.6,
};

export const JIGGLE_HOVER = {
  scale: 1.03,
  y: -1.5,
};

interface JiggleButtonProps extends HTMLMotionProps<'button'> {
  children: ReactNode;
}

export function JiggleButton({
  children,
  disabled,
  className = '',
  ...rest
}: JiggleButtonProps) {
  return (
    <motion.button
      whileHover={disabled ? undefined : JIGGLE_HOVER}
      whileTap={disabled ? undefined : JIGGLE_TAP}
      transition={JIGGLE_SPRING}
      disabled={disabled}
      className={className}
      {...rest}
    >
      {children}
    </motion.button>
  );
}

interface LiquidGlassCardProps extends HTMLMotionProps<'div'> {
  children: ReactNode;
  interactive?: boolean;
}

export function LiquidGlassCard({
  children,
  interactive = false,
  className = '',
  ...rest
}: LiquidGlassCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      whileHover={interactive ? { scale: 1.01, y: -2 } : undefined}
      whileTap={interactive ? { scaleX: 1.018, scaleY: 0.982 } : undefined}
      transition={SOFT_SPRING}
      className={`liquid-glass ${className}`}
      {...rest}
    >
      {children}
    </motion.div>
  );
}
