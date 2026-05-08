import { useEffect, useRef, useState } from "react";
import { animate, useInView } from "framer-motion";

/**
 * Animated number counter — runs once when scrolled into view.
 * Re-runs ONLY when `value` actually changes; format-prop reference
 * churn (default arg = new fn every render) used to restart the
 * animation and cause flicker.
 */
export function CountUp({
  value,
  duration = 1.2,
  format,
  className,
}: {
  value: number;
  duration?: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-10%" });

  // Capture format in a ref so prop-reference churn doesn't re-trigger.
  const fmt = format ?? defaultFormat;
  const formatRef = useRef(fmt);
  formatRef.current = fmt;

  const [display, setDisplay] = useState(() => formatRef.current(value));
  const lastAnimatedValueRef = useRef<number | null>(null);

  useEffect(() => {
    if (!inView) return;
    if (lastAnimatedValueRef.current === value) return;
    lastAnimatedValueRef.current = value;
    const controls = animate(0, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (n) => setDisplay(formatRef.current(n)),
    });
    return () => controls.stop();
    // Intentionally exclude `format` and `duration` from deps — the ref
    // captures the latest, and we don't want stable values to retrigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, value]);

  return (
    <span ref={ref} className={className}>
      {display}
    </span>
  );
}

function defaultFormat(n: number): string {
  return Math.round(n).toLocaleString();
}
