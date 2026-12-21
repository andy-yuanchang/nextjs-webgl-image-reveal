"use client";

import React, { useEffect, useRef, useState } from "react";

export interface WebGLImageRevealProps {
  /** Image URL (local public path or CORS-enabled remote image). */
  src: string;
  /** Accessible alt text for the fallback image. */
  alt: string;
  /** Optional wrapper CSS classes (set aspect ratio / dimensions here). */
  className?: string;
  /** RGB accent tint on hover in 0..1 range. Defaults to Signal Orange [1.0, 0.231, 0.0]. */
  accentColor?: [number, number, number];
  /** Radial ripple distortion strength on hover. Defaults to 0.022. */
  waveStrength?: number;
  /** Horizontal chromatic aberration shift on hover. Defaults to 0.007. */
  chromaShift?: number;
  /** UV zoom factor when hovered (lower = stronger zoom-in). Defaults to 0.94. */
  zoomScale?: number;
  /** Hover accent glow intensity. Defaults to 0.12. */
  accentGlow?: number;
}

const VERTEX_SHADER = [
  "attribute vec2 a_pos;",
  "varying vec2 v_uv;",
  "void main() {",
  "  v_uv = a_pos * 0.5 + 0.5;",
  "  gl_Position = vec4(a_pos, 0.0, 1.0);",
  "}",
].join("\n");

const FRAGMENT_SHADER = [
  "precision mediump float;",
  "uniform sampler2D u_tex;",
  "uniform vec2 u_res;",
  "uniform vec2 u_imgRes;",
  "uniform vec2 u_mouse;",
  "uniform float u_hover;",
  "uniform float u_time;",
  "uniform vec3 u_accent;",
  "uniform float u_waveStrength;",
  "uniform float u_chromaShift;",
  "uniform float u_zoomScale;",
  "uniform float u_accentGlow;",
  "varying vec2 v_uv;",
  "vec2 coverUV(vec2 uv, vec2 res, vec2 imgRes) {",
  "  float s = res.x / max(res.y, 1.0);",
  "  float i = imgRes.x / max(imgRes.y, 1.0);",
  "  vec2 scale = s > i ? vec2(1.0, i / s) : vec2(s / i, 1.0);",
  "  return (uv - 0.5) * scale + 0.5;",
  "}",
  "void main() {",
  "  vec2 zoomed = (v_uv - 0.5) * mix(1.0, u_zoomScale, u_hover) + 0.5;",
  "  vec2 uv = coverUV(zoomed, u_res, u_imgRes);",
  "  float dist = length(v_uv - u_mouse);",
  "  float wave = sin(dist * 16.0 - u_time * 4.5) * exp(-dist * 3.5) * u_hover * u_waveStrength;",
  "  vec2 dir = dist > 0.001 ? normalize(v_uv - u_mouse) : vec2(0.0);",
  "  vec2 dUv = uv + dir * wave;",
  "  float shift = u_hover * u_chromaShift;",
  "  float r = texture2D(u_tex, clamp(dUv + vec2(shift, 0.0), 0.002, 0.998)).r;",
  "  float g = texture2D(u_tex, clamp(dUv, 0.002, 0.998)).g;",
  "  float b = texture2D(u_tex, clamp(dUv - vec2(shift, 0.0), 0.002, 0.998)).b;",
  "  vec3 col = vec3(r, g, b);",
  "  col += u_accent * exp(-dist * 4.2) * u_hover * u_accentGlow;",
  "  gl_FragColor = vec4(col, 1.0);",
  "}",
].join("\n");

/**
 * Lightweight, zero-Three.js WebGL GLSL hover image reveal for React & Next.js.
 *
 * Features:
 * - Raw WebGL + GLSL (no 3D engine dependency)
 * - Automatic fallback for `prefers-reduced-motion: reduce` and non-WebGL browsers
 * - IntersectionObserver + idle-pause loop (0% GPU usage when off-screen or settled)
 */
export function WebGLImageReveal({
  src,
  alt,
  className = "",
  accentColor = [1.0, 0.231, 0.0],
  waveStrength = 0.022,
  chromaShift = 0.007,
  zoomScale = 0.94,
  accentGlow = 0.12,
}: WebGLImageRevealProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hoverTarget = useRef(0);
  const mouseTarget = useRef({ x: 0.5, y: 0.5 });
  const wakeRef = useRef<(() => void) | null>(null);
  const [accentR, accentG, accentB] = accentColor;
  const configRef = useRef({
    accentColor: [accentR, accentG, accentB] as [number, number, number],
    waveStrength,
    chromaShift,
    zoomScale,
    accentGlow,
  });
  const [glReady, setGlReady] = useState(false);

  useEffect(() => {
    configRef.current = {
      accentColor: [accentR, accentG, accentB],
      waveStrength,
      chromaShift,
      zoomScale,
      accentGlow,
    };
    wakeRef.current?.();
  }, [accentR, accentG, accentB, waveStrength, chromaShift, zoomScale, accentGlow]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    if (!gl) return;

    const compile = (type: number, source: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, source);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const loc = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, "u_res");
    const uImgRes = gl.getUniformLocation(prog, "u_imgRes");
    const uMouse = gl.getUniformLocation(prog, "u_mouse");
    const uHover = gl.getUniformLocation(prog, "u_hover");
    const uTime = gl.getUniformLocation(prog, "u_time");
    const uAccent = gl.getUniformLocation(prog, "u_accent");
    const uWaveStrength = gl.getUniformLocation(prog, "u_waveStrength");
    const uChromaShift = gl.getUniformLocation(prog, "u_chromaShift");
    const uZoomScale = gl.getUniformLocation(prog, "u_zoomScale");
    const uAccentGlow = gl.getUniformLocation(prog, "u_accentGlow");

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    let imgW = 1200;
    let imgH = 900;
    let ready = false;
    let destroyed = false;
    let isVisible = true;
    let needsFrame = true;

    let hoverSmooth = 0;
    const mouseSmooth = { x: 0.5, y: 0.5 };
    const start = performance.now();
    let raf = 0;

    const paint = (now: number) => {
      if (!ready) return;
      const cfg = configRef.current;
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform2f(uImgRes, imgW, imgH);
      gl.uniform2f(uMouse, mouseSmooth.x, mouseSmooth.y);
      gl.uniform1f(uHover, hoverSmooth);
      gl.uniform1f(uTime, (now - start) * 0.001);
      gl.uniform3f(
        uAccent,
        cfg.accentColor[0],
        cfg.accentColor[1],
        cfg.accentColor[2]
      );
      gl.uniform1f(uWaveStrength, cfg.waveStrength);
      gl.uniform1f(uChromaShift, cfg.chromaShift);
      gl.uniform1f(uZoomScale, cfg.zoomScale);
      gl.uniform1f(uAccentGlow, cfg.accentGlow);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const draw = (now: number) => {
      raf = 0;
      if (destroyed || !isVisible) return;

      hoverSmooth += (hoverTarget.current - hoverSmooth) * 0.1;
      mouseSmooth.x += (mouseTarget.current.x - mouseSmooth.x) * 0.12;
      mouseSmooth.y += (mouseTarget.current.y - mouseSmooth.y) * 0.12;

      const isSettled = hoverTarget.current === 0 && hoverSmooth < 0.001;
      if (isSettled) {
        hoverSmooth = 0;
      }

      if (ready) {
        paint(now);
        needsFrame = false;
      }

      if (!isSettled || needsFrame) {
        raf = requestAnimationFrame(draw);
      }
    };

    const scheduleFrame = () => {
      needsFrame = true;
      if (destroyed || !isVisible || raf) return;
      raf = requestAnimationFrame(draw);
    };
    wakeRef.current = scheduleFrame;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (destroyed) return;
      imgW = img.naturalWidth || 1200;
      imgH = img.naturalHeight || 900;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      ready = true;
      setGlReady(true);
      scheduleFrame();
    };
    img.src = src;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
        scheduleFrame();
      }
    };

    const ro = new ResizeObserver(resize);
    ro.observe(container);
    resize();

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = Boolean(entries[0]?.isIntersecting);
        if (isVisible) {
          if (needsFrame || hoverTarget.current > 0 || hoverSmooth > 0.001) {
            scheduleFrame();
          }
        } else if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      },
      { threshold: 0.01 }
    );
    io.observe(container);

    return () => {
      destroyed = true;
      wakeRef.current = null;
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      gl.deleteTexture(tex);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [src]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    mouseTarget.current = {
      x: (e.clientX - rect.left) / rect.width,
      y: 1.0 - (e.clientY - rect.top) / rect.height,
    };
    wakeRef.current?.();
  };

  return (
    <div
      ref={containerRef}
      onPointerEnter={() => {
        hoverTarget.current = 1;
        wakeRef.current?.();
      }}
      onPointerLeave={() => {
        hoverTarget.current = 0;
        wakeRef.current?.();
      }}
      onPointerMove={handlePointerMove}
      className={"relative overflow-hidden bg-neutral-950 " + className}
    >
      <img
        src={src}
        alt={alt}
        className={
          "h-full w-full object-cover transition-transform duration-700 " +
          (glReady ? "opacity-0" : "opacity-100")
        }
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={
          "pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-500 " +
          (glReady ? "opacity-100" : "opacity-0")
        }
      />
    </div>
  );
}
