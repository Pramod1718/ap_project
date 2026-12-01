"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);

export function MotionProvider() {
  const pathname = usePathname();
  const initialPathnameRef = useRef(pathname);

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
    if (pathname === initialPathnameRef.current) return;

    const media = gsap.matchMedia();
    let startFrame = 0;
    let refreshFrame = 0;

    media.add("(prefers-reduced-motion: no-preference)", () => {
      if (pathname === "/") {
        startFrame = requestAnimationFrame(() => {
          document.documentElement.classList.add("gsap-motion-ready");

          gsap.fromTo(
            "[data-gsap-intro]",
            { autoAlpha: 0, y: 20 },
            {
              autoAlpha: 1,
              clearProps: "transform,visibility,opacity",
              duration: 0.72,
              ease: "power3.out",
              stagger: 0.1,
            },
          );
          gsap.fromTo(
            "[data-gsap-image]",
            { clipPath: "inset(0 100% 0 0)" },
            {
              clipPath: "inset(0 0% 0 0)",
              clearProps: "clipPath",
              duration: 0.9,
              delay: 0.2,
              ease: "power2.out",
            },
          );

          gsap.utils
            .toArray<HTMLElement>("[data-gsap-reveal]")
            .forEach((element) => {
              gsap.fromTo(
                element,
                { autoAlpha: 0, y: 22 },
                {
                  autoAlpha: 1,
                  clearProps: "transform,visibility,opacity",
                  duration: 0.62,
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
      } else if (
        pathname === "/customer/dashboard" ||
        pathname === "/staff/dashboard"
      ) {
        gsap.utils
          .toArray<HTMLElement>("[data-gsap-dashboard]")
          .forEach((element, index) => {
            gsap.fromTo(
              element,
              { autoAlpha: 0, y: 16 },
              {
                autoAlpha: 1,
                clearProps: "transform,visibility,opacity",
                duration: 0.48,
                delay: index * 0.045,
                ease: "power2.out",
                scrollTrigger: {
                  once: true,
                  start: "top 92%",
                  trigger: element,
                },
              },
            );
          });
      }
    });

    refreshFrame = requestAnimationFrame(() => ScrollTrigger.refresh());

    return () => {
      cancelAnimationFrame(refreshFrame);
      cancelAnimationFrame(startFrame);
      media.revert();
      document.documentElement.classList.remove("gsap-motion-ready");
    };
  }, [pathname]);

  return null;
}
