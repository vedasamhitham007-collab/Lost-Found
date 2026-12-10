"use client";

import React, { useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, RoundedBox } from "@react-three/drei";
import * as THREE from "three";

interface PointerRef {
  x: number;
  y: number;
}

function WalletMesh() {
  return (
    <Float speed={1.6} rotationIntensity={0.45} floatIntensity={0.55}>
      <group position={[-1.45, 0.75, 0.15]} rotation={[0.25, 0.45, -0.15]}>
        <RoundedBox args={[0.92, 0.62, 0.18]} radius={0.05} smoothness={3}>
          <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.2} />
        </RoundedBox>
        {/* Inner teal card peeking out */}
        <RoundedBox
          args={[0.58, 0.36, 0.04]}
          radius={0.02}
          position={[0.16, 0.22, 0.02]}
        >
          <meshStandardMaterial
            color="#2dd4bf"
            emissive="#0d9488"
            emissiveIntensity={0.35}
            roughness={0.3}
          />
        </RoundedBox>
        {/* Clasp */}
        <mesh position={[0.42, 0, 0.06]}>
          <boxGeometry args={[0.12, 0.24, 0.1]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.2} />
        </mesh>
      </group>
    </Float>
  );
}

function PhoneMesh() {
  return (
    <Float speed={1.8} rotationIntensity={0.5} floatIntensity={0.65}>
      <group position={[1.35, 0.7, 0.25]} rotation={[-0.2, -0.45, 0.15]}>
        <RoundedBox args={[0.64, 1.24, 0.09]} radius={0.07} smoothness={3}>
          <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.25} />
        </RoundedBox>
        {/* Glowing screen */}
        <mesh position={[0, 0, 0.048]}>
          <planeGeometry args={[0.54, 1.12]} />
          <meshStandardMaterial
            color="#1e1b4b"
            emissive="#6366f1"
            emissiveIntensity={0.55}
            roughness={0.15}
          />
        </mesh>
        {/* Match ring UI dot */}
        <mesh position={[0, 0.1, 0.052]}>
          <torusGeometry args={[0.14, 0.02, 12, 28]} />
          <meshStandardMaterial
            color="#2dd4bf"
            emissive="#2dd4bf"
            emissiveIntensity={0.9}
          />
        </mesh>
      </group>
    </Float>
  );
}

function KeysMesh() {
  return (
    <Float speed={2.1} rotationIntensity={0.6} floatIntensity={0.5}>
      <group position={[-1.25, -0.95, 0.35]} rotation={[0.4, 0.2, 0.35]}>
        {/* Ring */}
        <mesh>
          <torusGeometry args={[0.24, 0.032, 12, 28]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} />
        </mesh>
        {/* Key 1 */}
        <mesh position={[0.28, -0.22, 0]} rotation={[0, 0, -0.65]}>
          <boxGeometry args={[0.1, 0.48, 0.035]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.25} />
        </mesh>
        {/* Key 2 */}
        <mesh position={[-0.2, -0.26, 0.04]} rotation={[0, 0, 0.45]}>
          <boxGeometry args={[0.09, 0.42, 0.035]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
        </mesh>
        {/* Teal fob */}
        <RoundedBox
          args={[0.22, 0.34, 0.06]}
          radius={0.03}
          position={[0.02, -0.34, -0.04]}
        >
          <meshStandardMaterial
            color="#14b8a6"
            emissive="#0d9488"
            emissiveIntensity={0.4}
          />
        </RoundedBox>
      </group>
    </Float>
  );
}

function BackpackMesh() {
  return (
    <Float speed={1.35} rotationIntensity={0.35} floatIntensity={0.5}>
      <group position={[0.05, -0.1, -0.35]} rotation={[0.15, -0.25, -0.05]}>
        {/* Main bag */}
        <RoundedBox args={[0.98, 1.24, 0.56]} radius={0.14} smoothness={3}>
          <meshStandardMaterial color="#312e81" roughness={0.55} metalness={0.15} />
        </RoundedBox>
        {/* Front pocket */}
        <RoundedBox
          args={[0.72, 0.52, 0.18]}
          radius={0.08}
          position={[0, -0.22, 0.28]}
        >
          <meshStandardMaterial color="#4338ca" roughness={0.5} />
        </RoundedBox>
        {/* Accent stripe */}
        <mesh position={[0, 0.06, 0.32]}>
          <boxGeometry args={[0.52, 0.05, 0.14]} />
          <meshStandardMaterial
            color="#2dd4bf"
            emissive="#2dd4bf"
            emissiveIntensity={0.5}
          />
        </mesh>
        {/* Top handle */}
        <mesh position={[0, 0.66, -0.05]} rotation={[0, 0, 0]}>
          <torusGeometry args={[0.16, 0.035, 10, 24, Math.PI]} />
          <meshStandardMaterial color="#1e1b4b" roughness={0.5} />
        </mesh>
      </group>
    </Float>
  );
}

function IdCardMesh() {
  return (
    <Float speed={1.9} rotationIntensity={0.5} floatIntensity={0.6}>
      <group position={[1.38, -0.88, 0.2]} rotation={[-0.25, -0.3, -0.18]}>
        <RoundedBox args={[0.88, 0.56, 0.04]} radius={0.04} smoothness={2}>
          <meshStandardMaterial color="#f8fafc" roughness={0.3} metalness={0.1} />
        </RoundedBox>
        {/* Header stripe */}
        <mesh position={[0, 0.18, 0.024]}>
          <planeGeometry args={[0.8, 0.12]} />
          <meshStandardMaterial
            color="#6366f1"
            emissive="#4f46e5"
            emissiveIntensity={0.4}
          />
        </mesh>
        {/* Photo square */}
        <mesh position={[-0.24, -0.06, 0.024]}>
          <planeGeometry args={[0.24, 0.26]} />
          <meshStandardMaterial color="#14b8a6" />
        </mesh>
      </group>
    </Float>
  );
}

function MagnifierCursor({ pointer }: { pointer: React.MutableRefObject<PointerRef> }) {
  const ringRef = useRef<THREE.Group | null>(null);

  useFrame((_, delta) => {
    if (!ringRef.current) return;
    const targetX = pointer.current.x * 1.9;
    const targetY = pointer.current.y * 1.35;
    ringRef.current.position.x = THREE.MathUtils.lerp(
      ringRef.current.position.x,
      targetX,
      1 - Math.exp(-delta * 6)
    );
    ringRef.current.position.y = THREE.MathUtils.lerp(
      ringRef.current.position.y,
      targetY,
      1 - Math.exp(-delta * 6)
    );
    ringRef.current.rotation.y = THREE.MathUtils.lerp(
      ringRef.current.rotation.y,
      pointer.current.x * 0.35,
      1 - Math.exp(-delta * 5)
    );
    ringRef.current.rotation.x = THREE.MathUtils.lerp(
      ringRef.current.rotation.x,
      -pointer.current.y * 0.25,
      1 - Math.exp(-delta * 5)
    );
  });

  return (
    <group ref={ringRef} position={[0, 0, 1.05]}>
      {/* Glowing magnifying ring */}
      <mesh>
        <torusGeometry args={[0.54, 0.038, 16, 48]} />
        <meshStandardMaterial
          color="#2dd4bf"
          emissive="#2dd4bf"
          emissiveIntensity={1.1}
          metalness={0.6}
          roughness={0.2}
        />
      </mesh>
      {/* Translucent glass lens */}
      <mesh>
        <circleGeometry args={[0.51, 36]} />
        <meshStandardMaterial
          color="#a5f3fc"
          transparent
          opacity={0.1}
          roughness={0.1}
        />
      </mesh>
      {/* Handle */}
      <mesh position={[0.48, -0.48, 0]} rotation={[0, 0, -Math.PI / 4]}>
        <cylinderGeometry args={[0.045, 0.055, 0.56, 16]} />
        <meshStandardMaterial color="#818cf8" metalness={0.75} roughness={0.25} />
      </mesh>
    </group>
  );
}

function ParallaxScene({ pointer }: { pointer: React.MutableRefObject<PointerRef> }) {
  const groupRef = useRef<THREE.Group | null>(null);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      pointer.current.x * 0.22,
      1 - Math.exp(-delta * 4)
    );
    groupRef.current.rotation.x = THREE.MathUtils.lerp(
      groupRef.current.rotation.x,
      -pointer.current.y * 0.14,
      1 - Math.exp(-delta * 4)
    );
  });

  return (
    <>
      <ambientLight intensity={0.7} />
      <directionalLight position={[4, 5, 5]} intensity={1.4} color="#e0f2fe" />
      <pointLight position={[-3.5, 2.5, 2.5]} intensity={1.8} color="#2dd4bf" />
      <pointLight position={[3.5, -2.5, 2.5]} intensity={1.6} color="#8b5cf6" />

      <group ref={groupRef}>
        <BackpackMesh />
        <WalletMesh />
        <PhoneMesh />
        <KeysMesh />
        <IdCardMesh />
      </group>
      <MagnifierCursor pointer={pointer} />
    </>
  );
}

export default function Hero3DCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef<PointerRef>({ x: 0, y: 0 });
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);

  useEffect(() => {
    const handleVisibility = () => {
      setTabVisible(!document.hidden);
    };
    handleVisibility();
    document.addEventListener("visibilitychange", handleVisibility);

    const el = containerRef.current;
    let observer: IntersectionObserver | null = null;
    if (el && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) setInView(entry.isIntersecting);
        },
        { threshold: 0.05 }
      );
      observer.observe(el);
    }

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      observer?.disconnect();
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerRef.current.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
  };

  const activeLoop = inView && tabVisible;

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => {
        pointerRef.current.x = 0;
        pointerRef.current.y = 0;
      }}
      className="relative h-[400px] w-full overflow-hidden rounded-3xl border border-[var(--border)] bg-gradient-to-br from-teal-500/10 via-indigo-500/10 to-violet-500/10 shadow-[0_24px_70px_-20px_rgba(45,212,191,0.22)] backdrop-blur-xl lg:h-[460px]"
    >
      <Canvas
        dpr={[1, 1.5]}
        frameloop={activeLoop ? "always" : "never"}
        camera={{ position: [0, 0, 5.2], fov: 44 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <ParallaxScene pointer={pointerRef} />
      </Canvas>

      <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--card)]/75 px-3.5 py-2 text-[11px] text-[var(--muted-foreground)] backdrop-blur-md">
        <span>Move cursor to scan floating lost &amp; found items</span>
        <span className="font-mono text-teal-500 dark:text-teal-300">768-dim vector AI</span>
      </div>
    </div>
  );
}

