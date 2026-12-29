"use client";

import { ReactNode, PointerEvent, useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";

/** La carte s'incline en 3D vers la souris (souris seulement, jamais au doigt). */
export function Tilt({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const rotateX = useSpring(rx, { stiffness: 180, damping: 18 });
  const rotateY = useSpring(ry, { stiffness: 180, damping: 18 });

  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (reduced || event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    ry.set(((event.clientX - box.left) / box.width - 0.5) * 12);
    rx.set(-((event.clientY - box.top) / box.height - 0.5) * 9);
  };
  const reset = () => {
    rx.set(0);
    ry.set(0);
  };

  return (
    <motion.div
      onPointerMove={move}
      onPointerLeave={reset}
      style={{ rotateX, rotateY, transformPerspective: 1000 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Le bloc pivote en 3D sur son bord et se met en place au fil du défilement. */
export function SwingIn({ children, className, from = "bottom" }: { children: ReactNode; className?: string; from?: "left" | "right" | "bottom" }) {
  // Décidé après l'affichage : le premier rendu doit rester identique à celui du serveur.
  const [reduced, setReduced] = useState(false);
  useEffect(() => setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 1.05", "start 0.6"] });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 24 });
  const angle = useTransform(progress, [0, 1], [from === "left" ? 62 : from === "right" ? -62 : -48, 0]);
  const y = useTransform(progress, [0, 1], [from === "bottom" ? 90 : 0, 0]);

  if (reduced) return <div className={className}>{children}</div>;
  return (
    <div ref={ref} className={className} style={{ perspective: 1200 }}>
      <motion.div
        className="flex w-full"
        style={{ ...(from === "bottom" ? { rotateX: angle } : { rotateY: angle }), y, transformOrigin: from === "bottom" ? "50% 100%" : `${from} center` }}
      >
        {children}
      </motion.div>
    </div>
  );
}
