"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

export function MotionProvider() {
  const pathname = usePathname();
  const initialPathnameRef = useRef(pathname);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({
      allowNestedScroll: true,
      anchors: true,
      autoRaf: false,
      lerp: 0.12,
      respectReducedMotion: true,
      smoothWheel: true,
      stopInertiaOnNavigate: true,
      syncTouch: false,
      wheelMultiplier: 0.9,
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

    const isHomePage = pathname === "/";
    const isDashboard =
      pathname === "/customer/dashboard" ||
      pathname === "/staff/dashboard";

    if (!isHomePage && !isDashboard) return;

    const media = gsap.matchMedia();
    let startFrame = 0;
    let refreshFrame = 0;

    media.add("(prefers-reduced-motion: no-preference)", () => {
      if (isHomePage) {
        startFrame = requestAnimationFrame(() => {
          document.documentElement.classList.add("gsap-motion-ready");

          gsap.fromTo(
            "[data-gsap-intro]",
            { autoAlpha: 0, y: 14 },
            {
              autoAlpha: 1,
              clearProps: "transform,visibility,opacity",
              duration: 0.42,
              ease: "power2.out",
              stagger: 0.06,
            },
          );

          gsap.fromTo(
            "[data-gsap-image]",
            { clipPath: "inset(0 100% 0 0)" },
            {
              autoAlpha: 1,
              clipPath: "inset(0 0% 0 0)",
              clearProps: "clipPath",
              duration: 0.55,
              delay: 0.08,
              ease: "power2.out",
            },
          );

          gsap.utils
            .toArray<HTMLElement>("[data-gsap-reveal]")
            .forEach((element) => {
              gsap.fromTo(
                element,
                { autoAlpha: 0, y: 14 },
                {
                  autoAlpha: 1,
                  clearProps: "transform,visibility,opacity",
                  duration: 0.38,
                  ease: "power2.out",
                  scrollTrigger: {
                    once: true,
                    start: "top 94%",
                    trigger: element,
                  },
                },
              );
            });

          refreshFrame = requestAnimationFrame(() => ScrollTrigger.refresh());
        });
      } else {
        gsap.fromTo(
          "[data-gsap-dashboard]",
          { autoAlpha: 0, y: 10 },
          {
            autoAlpha: 1,
            clearProps: "transform,visibility,opacity",
            duration: 0.32,
            ease: "power2.out",
            stagger: 0.035,
          },
        );
      }
    });

    return () => {
      cancelAnimationFrame(refreshFrame);
      cancelAnimationFrame(startFrame);
      media.revert();
      document.documentElement.classList.remove("gsap-motion-ready");
    };
  }, [pathname]);

  return null;
}
