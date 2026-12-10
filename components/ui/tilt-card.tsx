"use client";

import React, { useRef, useState } from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import { cn } from "@/lib/utils";

interface TiltCardProps {
  children: React.ReactNode;
  className?: string;
  gradient?: boolean;
  maxTilt?: number;
}

export function TiltCard({
  children,
  className,
  gradient = false,
  maxTilt = 6.5,
}: TiltCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [hovered, setHovered] = useState(false);

  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);

  const springX = useSpring(mouseX, { stiffness: 240, damping: 24, mass: 0.6 });
  const springY = useSpring(mouseY, { stiffness: 240, damping: 24, mass: 0.6 });

  const rotateX = useTransform(springY, [0, 1], [maxTilt, -maxTilt]);
  const rotateY = useTransform(springX, [0, 1], [-maxTilt, maxTilt]);

  const glareX = useTransform(springX, [0, 1], [0, 100]);
  const glareY = useTransform(springY, [0, 1], [0, 100]);
  const glareBackground = useMotionTemplate`radial-gradient(320px circle at ${glareX}% ${glareY}%, rgba(45, 212, 191, 0.16), rgba(129, 140, 248, 0.08) 45%, transparent 72%)`;

  const isTouchOrReduced =
    prefersReducedMotion ||
    (typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isTouchOrReduced || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    mouseX.set(px);
    mouseY.set(py);
  };

  const handleMouseLeave = () => {
    setHovered(false);
    mouseX.set(0.5);
    mouseY.set(0.5);
  };

  if (isTouchOrReduced) {
    return (
      <div
        className={cn(
          "glass-card text-[var(--card-foreground)]",
          gradient && "gradient-border",
          className
        )}
      >
        {children}
      </div>
    );
  }

  return (
    <div style={{ perspective: "1050px" }} className="h-full">
      <motion.div
        ref={cardRef}
        onMouseEnter={() => setHovered(true)}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          rotateX,
          rotateY,
          transformStyle: "preserve-3d",
        }}
        className={cn(
          "glass-card relative h-full overflow-hidden text-[var(--card-foreground)] transition-shadow duration-300",
          hovered && "shadow-[0_24px_60px_-15px_rgba(45,212,191,0.2)]",
          gradient && "gradient-border",
          className
        )}
      >
        {/* Moving glare highlight */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-300"
          style={{
            background: glareBackground,
            opacity: hovered ? 1 : 0,
          }}
        />
        <div className="relative z-20 h-full">{children}</div>
      </motion.div>
    </div>
  );
}

