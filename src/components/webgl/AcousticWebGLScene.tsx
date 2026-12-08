"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import type { AcousticOrbState } from "@/types/interview";

export interface LiveAudioBands {
  level: number; // 0..1
  bass: number; // 0..1
  treble: number; // 0..1
}

interface AcousticWebGLSceneProps {
  orbState: AcousticOrbState;
  audioBandsRef: React.MutableRefObject<LiveAudioBands>;
  variant?: "hero" | "stage" | "ambient";
}

const POINT_BUST_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uAudioLevel;
  uniform float uBass;
  uniform float uTreble;
  uniform float uPixelRatio;
  uniform float uReducedMotion;
  uniform float uScatter;
  uniform float uStateMix; // 0 = idle/lime-lilac, 1 = ai_speaking (lilac), 2 = listening (lime), 3 = analyzing
  uniform vec2 uPointer;

  attribute float aSize;
  attribute float aPhase;
  attribute float aRegion; // 0 = torso/shoulders, 1 = neck, 2 = cranium/face, 3 = mouth/jaw, 4 = dust
  attribute vec3 aScatterDir;

  varying float vColorMix;
  varying float vAlpha;
  varying float vRipple;

  float gauss(float x, float sigma) {
    return exp(-(x * x) / (2.0 * sigma * sigma));
  }

  void main() {
    float motion = mix(1.0, 0.18, uReducedMotion);
    vec3 pos = position;

    // Subtle organic breathing
    float breath = sin(uTime * 1.15 + aPhase * 0.5) * 0.014 * motion;
    pos += normalize(pos + vec3(0.001)) * breath;

    // Mouth/jaw vocal resonance when AI speaks or candidate speaks
    if (aRegion > 2.5 && aRegion < 3.5) {
      float vocalPulse = (uAudioLevel * 0.12 + uBass * 0.08) * motion;
      pos.y -= vocalPulse * 0.35;
      pos.z += vocalPulse * 0.55;
    }

    // Acoustic wave propagation across the entire bust
    float acousticWave = sin(pos.y * 5.2 - uTime * 6.5 + aPhase) * (uAudioLevel * 0.055 + uTreble * 0.025) * motion;
    pos += normalize(vec3(pos.x, 0.25, pos.z) + vec3(0.0001)) * acousticWave;

    // Dust disintegration / scatter effect (analyzing state or dust particles)
    float scatterAmt = uScatter * motion;
    if (aRegion > 3.5) {
      // Ambient floating dust halo
      pos.x += sin(uTime * 0.45 + aPhase) * 0.16 * motion;
      pos.y += cos(uTime * 0.38 + aPhase * 1.3) * 0.18 * motion;
    } else if (scatterAmt > 0.001) {
      float swirl = uTime * 1.6 + aPhase;
      vec3 burst = aScatterDir * (1.2 + 0.65 * sin(swirl));
      pos += burst * scatterAmt;
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);

    // Water-like pointer ripple in projected view space
    vec4 clipPos = projectionMatrix * mvPosition;
    vec2 ndc = clipPos.xy / max(clipPos.w, 0.001);
    float cursorDist = length(ndc - uPointer);
    float rippleEnvelope = exp(-cursorDist * 3.4);
    float rippleWave = sin(cursorDist * 22.0 - uTime * 8.0) * rippleEnvelope * 0.085 * motion;

    pos.z += rippleWave * 1.6;
    pos.xy += normalize(ndc - uPointer + vec2(0.0001)) * rippleWave * 0.45;

    mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float dist = max(-mvPosition.z, 1.2);
    float audioScale = 1.0 + uAudioLevel * 0.42 + rippleEnvelope * 0.45;
    gl_PointSize = clamp(aSize * uPixelRatio * audioScale * (18.5 / dist), 1.5, 11.0);

    // Lime <-> Lilac color drift driven by position, time, cursor ripple, and voice state
    float baseGradient = 0.5 + 0.5 * sin(pos.y * 1.15 + pos.x * 0.85 - uTime * 0.65 + aPhase * 0.2);
    float rippleShift = clamp(rippleEnvelope * 1.1, 0.0, 1.0);
    vColorMix = clamp(mix(baseGradient, 1.0 - baseGradient, rippleShift * 0.75), 0.0, 1.0);

    if (uStateMix > 0.5 && uStateMix < 1.5) {
      // ai_speaking -> shift toward lilac
      vColorMix = mix(vColorMix, 0.88, 0.45);
    } else if (uStateMix >= 1.5 && uStateMix < 2.5) {
      // listening -> shift toward electric lime
      vColorMix = mix(vColorMix, 0.12, 0.52);
    }

    vRipple = rippleEnvelope;
    float depthFade = clamp(1.15 - (-mvPosition.z - 5.0) * 0.06, 0.35, 1.0);
    vAlpha = (aRegion > 3.5 ? 0.36 : 0.88) * depthFade * (1.0 - scatterAmt * 0.25);
  }
`;

const POINT_BUST_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uLimeColor;
  uniform vec3 uLilacColor;
  uniform vec3 uHighlightColor;
  uniform float uAudioLevel;

  varying float vColorMix;
  varying float vAlpha;
  varying float vRipple;

  void main() {
    // Crisp square points matching the Point Bust aesthetic
    vec2 uv = abs(gl_PointCoord - vec2(0.5));
    if (max(uv.x, uv.y) > 0.46) discard;

    vec3 col = mix(uLimeColor, uLilacColor, vColorMix);
    col = mix(col, uHighlightColor, clamp(vRipple * 0.5 + uAudioLevel * 0.35, 0.0, 0.65));

    gl_FragColor = vec4(col, vAlpha);
  }
`;

function gaussian(d: number, sigma: number): number {
  return Math.exp(-(d * d) / (2 * sigma * sigma));
}

function buildSculptedBustGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const sizes: number[] = [];
  const phases: number[] = [];
  const regions: number[] = [];
  const scatterDirs: number[] = [];

  const pushPoint = (
    x: number,
    y: number,
    z: number,
    size: number,
    region: number
  ) => {
    positions.push(x, y, z);
    sizes.push(size);
    phases.push(Math.random() * Math.PI * 2);
    regions.push(region);

    const dir = new THREE.Vector3(
      x + (Math.random() - 0.5) * 0.8,
      y * 0.35 + (Math.random() - 0.3) * 0.9,
      z + (Math.random() - 0.5) * 0.8
    ).normalize();
    scatterDirs.push(dir.x, dir.y, dir.z);
  };

  // 1. Cranium & Sculpted Face (~16,500 points, denser on front hemisphere)
  const headCount = 16500;
  for (let i = 0; i < headCount; i++) {
    // Bias slightly toward front face for crisp facial contours
    const frontBias = Math.random() < 0.68;
    const theta = frontBias
      ? (Math.random() - 0.5) * Math.PI * 1.15
      : Math.random() * Math.PI * 2;
    const u = Math.random() * 2 - 1;
    const phi = Math.acos(u);

    const sinPhi = Math.sin(phi);
    let x = Math.sin(theta) * sinPhi * 0.86;
    let y = Math.cos(phi) * 1.14;
    let z = Math.cos(theta) * sinPhi * 0.98;

    // Jaw taper below cheekbones
    if (y < -0.1) {
      const jawT = Math.min(1, (-0.1 - y) / 1.05);
      x *= 1 - jawT * 0.42;
      if (z > 0) z *= 1 - jawT * 0.18;
    }

    // Anatomical facial sculpting on front hemisphere
    let region = 2; // cranium/face
    if (z > 0.05) {
      // Brow ridge
      const brow =
        gaussian(y - 0.23, 0.11) * gaussian(x, 0.45) * 0.11;
      // Eye sockets (subtle recess)
      const leftEye =
        gaussian(y - 0.08, 0.09) * gaussian(x + 0.27, 0.11) * 0.12;
      const rightEye =
        gaussian(y - 0.08, 0.09) * gaussian(x - 0.27, 0.11) * 0.12;
      // Nose bridge & tip
      const noseBridge =
        gaussian(x, 0.075) *
        gaussian(y + 0.03, 0.22) *
        (y > -0.24 && y < 0.24 ? 0.22 : 0.04);
      const noseTip =
        gaussian(x, 0.09) * gaussian(y + 0.17, 0.075) * 0.16;
      // Cheekbones
      const cheekL =
        gaussian(y + 0.12, 0.14) * gaussian(x + 0.41, 0.14) * 0.09;
      const cheekR =
        gaussian(y + 0.12, 0.14) * gaussian(x - 0.41, 0.14) * 0.09;
      // Lips
      const upperLip =
        gaussian(y + 0.39, 0.045) * gaussian(x, 0.16) * 0.1;
      const lowerLip =
        gaussian(y + 0.48, 0.05) * gaussian(x, 0.14) * 0.09;
      // Chin
      const chin =
        gaussian(y + 0.82, 0.14) * gaussian(x, 0.19) * 0.16;

      z +=
        brow -
        leftEye -
        rightEye +
        noseBridge +
        noseTip +
        cheekL +
        cheekR +
        upperLip +
        lowerLip +
        chin;

      if (y < -0.28 && y > -0.95 && Math.abs(x) < 0.42) {
        region = 3; // mouth/jaw vocal zone
      }
    }

    // Subtle sculptural hair/crown ridges
    if (y > 0.34 || z < -0.25) {
      const wave =
        Math.sin(x * 11 + y * 7) * 0.028 + Math.cos(z * 9) * 0.02;
      x += x * wave * 0.6;
      y += Math.max(0, y) * wave * 0.6;
      z += z * wave * 0.6;
    }

    // Quantize slightly onto subtle voxel-grid feel for crisp point-matrix look
    const q = 0.014;
    x = Math.round(x / q) * q + (Math.random() - 0.5) * 0.008;
    y = Math.round(y / q) * q + (Math.random() - 0.5) * 0.008;
    z = Math.round(z / q) * q + (Math.random() - 0.5) * 0.008;

    pushPoint(x, y + 0.62, z, 1.0 + Math.random() * 0.55, region);
  }

  // 2. Neck Column (~3,200 points)
  const neckCount = 3200;
  for (let i = 0; i < neckCount; i++) {
    const t = Math.random(); // 0 top, 1 bottom
    const y = -0.35 - t * 0.72;
    const angle = Math.random() * Math.PI * 2;
    const radius = 0.41 + t * 0.12 + Math.sin(angle * 2) * 0.025;
    const x = Math.sin(angle) * radius;
    const z = Math.cos(angle) * (radius * 0.92) - 0.08;
    pushPoint(x, y, z, 0.95 + Math.random() * 0.45, 1);
  }

  // 3. Sculpted Bust Shoulders & Draped Chest (~7,200 points)
  const torsoCount = 7200;
  for (let i = 0; i < torsoCount; i++) {
    const t = Math.random(); // 0 top shoulders, 1 lower bust cut
    const y = -1.02 - t * 1.18;
    const angle = (Math.random() - 0.5) * Math.PI * 2;

    // Classical museum bust silhouette: wide shoulders tapering cleanly at bottom
    const shoulderCurve = Math.sin(Math.min(1, t * 1.35) * Math.PI * 0.78);
    const widthX = 0.62 + shoulderCurve * 1.15 - Math.pow(t, 2.2) * 0.52;
    const depthZ = 0.45 + shoulderCurve * 0.34 - Math.pow(t, 2) * 0.16;

    // Draped toga/collar diagonal fold accent
    const fold = Math.sin(angle * 3.0 + t * 7.5) * 0.035;
    const x = Math.sin(angle) * (widthX + fold);
    const z = Math.cos(angle) * (depthZ + fold) - 0.06;

    // Slight V-shaped classical bust termination at bottom
    if (y < -1.92 - Math.abs(x) * 0.18) continue;

    pushPoint(x, y, z, 1.0 + Math.random() * 0.5, 0);
  }

  // 4. Ambient Floating Square Micro-Dust (~1,600 points)
  const dustCount = 1600;
  for (let i = 0; i < dustCount; i++) {
    const r = 2.1 + Math.random() * 5.2;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const x = r * Math.sin(phi) * Math.cos(theta) * 1.35;
    const y = r * Math.sin(phi) * Math.sin(theta) * 0.88 - 0.2;
    const z = r * Math.cos(phi) - 1.5;
    pushPoint(x, y, z, 0.7 + Math.random() * 1.15, 4);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("aSize", new THREE.Float32BufferAttribute(sizes, 1));
  geo.setAttribute("aPhase", new THREE.Float32BufferAttribute(phases, 1));
  geo.setAttribute("aRegion", new THREE.Float32BufferAttribute(regions, 1));
  geo.setAttribute("aScatterDir", new THREE.Float32BufferAttribute(scatterDirs, 3));
  return geo;
}

export function AcousticWebGLScene({
  orbState,
  audioBandsRef,
  variant = "hero",
}: AcousticWebGLSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<AcousticOrbState>(orbState);
  const variantRef = useRef(variant);

  useEffect(() => {
    stateRef.current = orbState;
  }, [orbState]);

  useEffect(() => {
    variantRef.current = variant;
  }, [variant]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      100
    );
    camera.position.set(0, -0.05, 6.8);

    const bustGroup = new THREE.Group();
    scene.add(bustGroup);

    const bustGeo = buildSculptedBustGeometry();
    const bustUniforms = {
      uTime: { value: 0 },
      uAudioLevel: { value: 0 },
      uBass: { value: 0 },
      uTreble: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uReducedMotion: { value: prefersReducedMotion ? 1.0 : 0.0 },
      uScatter: { value: 0 },
      uStateMix: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uLimeColor: { value: new THREE.Color(0xc8ff3d) }, // Signature electric lime
      uLilacColor: { value: new THREE.Color(0xc4b5fd) }, // Signature soft lilac
      uHighlightColor: { value: new THREE.Color(0xf5f3ff) },
    };

    const bustMat = new THREE.ShaderMaterial({
      vertexShader: POINT_BUST_VERTEX_SHADER,
      fragmentShader: POINT_BUST_FRAGMENT_SHADER,
      uniforms: bustUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const bustPoints = new THREE.Points(bustGeo, bustMat);
    bustGroup.add(bustPoints);

    // Subtle square wireframe datum halo behind bust
    const haloGeo = new THREE.RingGeometry(2.15, 2.165, 64);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xc8ff3d,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
    });
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.position.set(0, 0.15, -1.2);
    bustGroup.add(haloMesh);

    // Track normalized pointer coordinates + scroll progress for dolly feel
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const scrollState = { ratio: 0 };

    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = -((e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1);
      pointer.targetX = nx;
      pointer.targetY = ny;
    };

    const handleScroll = () => {
      const maxScroll = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1
      );
      scrollState.ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("scroll", handleScroll, { passive: true });

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    let smoothLevel = 0;
    let smoothBass = 0;
    let smoothTreble = 0;
    let smoothScatter = 0;
    let smoothStateMix = 0;
    let smoothPosX = 0;
    let smoothPosY = 0;
    let smoothScale = 1;

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();
      const curState = stateRef.current;
      const curVariant = variantRef.current;
      const liveBands = audioBandsRef.current;

      // Synthetic harmonic cadence when AI speaks
      let effectiveLevel = liveBands.level;
      let effectiveBass = liveBands.bass;
      let effectiveTreble = liveBands.treble;

      if (curState === "ai_speaking" && effectiveLevel < 0.08) {
        const cadence =
          Math.max(0, Math.sin(elapsed * 7.4) * 0.5 + 0.5) *
          (0.32 + 0.22 * Math.sin(elapsed * 3.1));
        effectiveLevel = cadence;
        effectiveBass = cadence * 0.9;
        effectiveTreble = cadence * 0.7;
      } else if (curState === "analyzing") {
        effectiveLevel = 0.22 + 0.12 * Math.sin(elapsed * 5.0);
      }

      smoothLevel += (effectiveLevel - smoothLevel) * 0.16;
      smoothBass += (effectiveBass - smoothBass) * 0.16;
      smoothTreble += (effectiveTreble - smoothTreble) * 0.16;

      const targetScatter =
        curState === "analyzing"
          ? 0.52
          : curVariant === "ambient"
            ? 0.18
            : 0;
      smoothScatter += (targetScatter - smoothScatter) * 0.06;

      const targetStateMix =
        curState === "ai_speaking"
          ? 1
          : curState === "listening"
            ? 2
            : curState === "analyzing"
              ? 3
              : 0;
      smoothStateMix += (targetStateMix - smoothStateMix) * 0.08;

      pointer.x += (pointer.targetX - pointer.x) * 0.08;
      pointer.y += (pointer.targetY - pointer.y) * 0.08;

      // Layout positioning across stages + scroll dolly
      const isNarrow = window.innerWidth < 1024;
      let goalX = 0;
      let goalY = -0.1;
      let goalScale = 1.0;

      if (curVariant === "hero") {
        // Centered sculpted bust on hero, dollying/shifting slightly on scroll
        goalX = isNarrow ? 0 : -scrollState.ratio * 0.65;
        goalY = isNarrow ? 0.25 : 0.12 - scrollState.ratio * 0.25;
        goalScale = (isNarrow ? 0.78 : 1.06) * (1 - scrollState.ratio * 0.16);
      } else if (curVariant === "stage") {
        goalX = 0;
        goalY = isNarrow ? 0.45 : 0.22;
        goalScale = isNarrow ? 0.72 : 0.94;
      } else {
        goalX = isNarrow ? 0 : 2.25;
        goalY = 0.05;
        goalScale = 0.72;
      }

      smoothPosX += (goalX - smoothPosX) * 0.06;
      smoothPosY += (goalY - smoothPosY) * 0.06;
      smoothScale += (goalScale - smoothScale) * 0.06;

      const motionFactor = prefersReducedMotion ? 0.15 : 1.0;

      bustGroup.position.set(smoothPosX, smoothPosY, 0);
      bustGroup.scale.setScalar(smoothScale);

      // Iconic Point-Bust cursor tracking rotation
      bustGroup.rotation.y =
        pointer.x * 0.42 * motionFactor +
        Math.sin(elapsed * 0.35) * 0.06 * motionFactor;
      bustGroup.rotation.x = -pointer.y * 0.22 * motionFactor;

      // Halo subtle tint shift
      haloMat.opacity = 0.1 + smoothLevel * 0.22;
      haloMat.color.setHex(
        curState === "ai_speaking"
          ? 0xc4b5fd
          : curState === "listening"
            ? 0xc8ff3d
            : 0x94a3b8
      );

      bustUniforms.uTime.value = elapsed;
      bustUniforms.uAudioLevel.value = smoothLevel;
      bustUniforms.uBass.value = smoothBass;
      bustUniforms.uTreble.value = smoothTreble;
      bustUniforms.uScatter.value = smoothScatter;
      bustUniforms.uStateMix.value = smoothStateMix;
      bustUniforms.uPointer.value.set(pointer.x, pointer.y);

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);

      bustGeo.dispose();
      bustMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [audioBandsRef]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    />
  );
}
