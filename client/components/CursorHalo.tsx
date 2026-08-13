"use client";

import { useEffect, useRef } from "react";

export function CursorHalo() {
  const ref = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(pointer: coarse)").matches) return;

    const halo = ref.current;
    const dot = targetRef.current;
    if (!halo || !dot) return;

    let mx = window.innerWidth / 2;
    let my = window.innerHeight / 2;
    let hx = mx;
    let hy = my;
    let hovering = false;

    const onMove = (e: MouseEvent) => {
      mx = e.clientX;
      my = e.clientY;
      dot.style.transform = `translate(${mx}px, ${my}px)`;
      const target = e.target;
      hovering =
        target instanceof Element &&
        !!target.closest('a, button, [role="button"], input, .cursor-hover');
    };

    let raf = 0;
    const loop = () => {
      hx += (mx - hx) * 0.14;
      hy += (my - hy) * 0.14;
      const scale = hovering ? 2.2 : 1;
      halo.style.transform = `translate(${hx}px, ${hy}px) scale(${scale})`;
      halo.style.borderColor = hovering
        ? "rgba(122,128,136,0.95)"
        : "rgba(206,210,214,0.45)";
      raf = requestAnimationFrame(loop);
    };
    loop();

    window.addEventListener("mousemove", onMove, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <>
      <div
        ref={ref}
        aria-hidden
        className="pointer-events-none fixed left-0 top-0 z-[110] -ml-4 -mt-4 hidden size-8 rounded-full border mix-blend-difference transition-[transform,border-color] duration-100 ease-out md:block"
        style={{ transform: "translate(-100px, -100px)" }}
      />
      <div
        ref={targetRef}
        aria-hidden
        className="pointer-events-none fixed left-0 top-0 z-[110] -ml-0.5 -mt-0.5 hidden size-1 rounded-full bg-[color:var(--color-brass)] md:block"
        style={{ transform: "translate(-100px, -100px)" }}
      />
    </>
  );
}
