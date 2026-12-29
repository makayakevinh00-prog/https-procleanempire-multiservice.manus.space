"use client";

import { ReactNode, PointerEvent } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";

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

/** Le bloc glisse à sa place, une seule fois, quand il entre à l'écran. */
export function SwingIn({ children, className, from = "bottom" }: { children: ReactNode; className?: string; from?: "left" | "right" | "bottom" }) {
  const reduced = useReducedMotion();
  const offset = from === "left" ? { x: -40 } : from === "right" ? { x: 40 } : { y: 40 };
  return (
    <motion.div
      className={className}
      initial={reduced ? false : { opacity: 0, ...offset }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}
