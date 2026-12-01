"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";

type AnimatedNumberProps = {
  value: number;
  format?: (value: number) => string;
  className?: string;
};

const formatNumber = (value: number) => Math.round(value).toLocaleString("en-IN");

export function AnimatedNumber({
  value,
  format = formatNumber,
  className,
}: AnimatedNumberProps) {
  const elementRef = useRef<HTMLSpanElement>(null);
  const previousValueRef = useRef(value);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    const previousValue = previousValueRef.current;
    previousValueRef.current = value;

    if (
      previousValue === value ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      element.textContent = format(value);
      return;
    }

    const counter = { value: previousValue };
    element.textContent = format(previousValue);
    const tween = gsap.to(counter, {
      value,
      duration: 0.45,
      ease: "power2.out",
      onUpdate: () => {
        if (elementRef.current === element) {
          element.textContent = format(counter.value);
        }
      },
      onComplete: () => {
        if (elementRef.current === element) {
          element.textContent = format(value);
        }
      },
    });

    return () => {
      tween.kill();
    };
  }, [format, value]);

  return (
    <span ref={elementRef} className={className} data-numeric>
      {format(value)}
    </span>
  );
}
