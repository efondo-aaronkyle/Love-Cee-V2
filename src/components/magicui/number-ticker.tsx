"use client";

import { useEffect, useRef } from "react";
import { useMotionValue, useReducedMotion, useSpring } from "motion/react";

interface NumberTickerProps {
  value: number;
  formatter?: (value: number) => string;
  className?: string;
}

/**
 * Restrained KPI number ticker inspired by Magic UI.
 * Respects `prefers-reduced-motion` and avoids layout shift via `tabular-nums`.
 */
export function NumberTicker({
  value,
  formatter = (n) => Math.round(n).toLocaleString("en-PH"),
  className,
}: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const motionValue = useMotionValue(shouldReduceMotion ? value : 0);
  const springValue = useSpring(motionValue, {
    damping: 32,
    stiffness: 180,
  });

  useEffect(() => {
    if (shouldReduceMotion) {
      if (ref.current) {
        ref.current.textContent = formatter(value);
      }
      return;
    }
    motionValue.set(value);
  }, [value, motionValue, shouldReduceMotion, formatter]);

  useEffect(() => {
    if (shouldReduceMotion) return;
    const unsubscribe = springValue.on("change", (latest) => {
      if (ref.current) {
        ref.current.textContent = formatter(Math.round(latest));
      }
    });
    return unsubscribe;
  }, [springValue, formatter, shouldReduceMotion]);

  return (
    <span ref={ref} className={className}>
      {formatter(value)}
    </span>
  );
}
