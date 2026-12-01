"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);

export function MotionProvider() {
  const pathname = usePathname();

  useEffect(() => {
    const lenis = new Lenis({
      allowNestedScroll: true,
      anchors: true,
      respectReducedMotion: true,
      stopInertiaOnNavigate: true,
    });
    const unsubscribe = lenis.on("scroll", ScrollTrigger.update);
    const updateLenis = (time: number) => lenis.raf(time * 1000);

    gsap.ticker.add(updateLenis);
    gsap.ticker.lagSmoothing(0);

    return () => {
      unsubscribe();
      gsap.ticker.remove(updateLenis);
      lenis.destroy();
      gsap.ticker.lagSmoothing(500, 33);
    };
  }, []);

  useEffect(() => {
    if (pathname !== "/") return;

    const media = gsap.matchMedia();
    let startFrame = 0;
    media.add("(prefers-reduced-motion: no-preference)", () => {
      startFrame = requestAnimationFrame(() => {
        document.documentElement.classList.add("gsap-motion-ready");

        gsap.fromTo(
          "[data-gsap-intro]",
          { autoAlpha: 0, y: 24 },
          {
            autoAlpha: 1,
            clearProps: "transform,visibility,opacity",
            duration: 0.8,
            ease: "power3.out",
            stagger: 0.14,
          },
        );

        gsap.utils
          .toArray<HTMLElement>("[data-gsap-reveal]")
          .forEach((element) => {
            gsap.fromTo(
              element,
              { autoAlpha: 0, y: 28 },
              {
                autoAlpha: 1,
                clearProps: "transform,visibility,opacity",
                duration: 0.7,
                ease: "power3.out",
                scrollTrigger: {
                  once: true,
                  start: "top 88%",
                  trigger: element,
                },
              },
            );
          });
      });
    });

    const refreshFrame = requestAnimationFrame(() => ScrollTrigger.refresh());

    return () => {
      cancelAnimationFrame(refreshFrame);
      cancelAnimationFrame(startFrame);
      media.revert();
      document.documentElement.classList.remove("gsap-motion-ready");
    };
  }, [pathname]);

  return null;
}
