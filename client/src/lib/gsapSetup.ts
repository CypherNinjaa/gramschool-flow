import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { useGSAP } from '@gsap/react';

// Register official GSAP plugins once at module level per gsap-plugins & gsap-react skills
gsap.registerPlugin(useGSAP, Flip);

export function triggerConflictShake(element: HTMLElement | null) {
  if (!element) return;
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  gsap.fromTo(
    element,
    { x: 0 },
    {
      keyframes: [
        { x: -6, duration: 0.055 },
        { x: 6, duration: 0.055 },
        { x: -4, duration: 0.05 },
        { x: 4, duration: 0.05 },
        { x: 0, duration: 0.06 },
      ],
      ease: 'power2.out',
      clearProps: 'transform',
    }
  );
}

export { gsap, Flip, useGSAP };
