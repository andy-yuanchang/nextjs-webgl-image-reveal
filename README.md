# nextjs-webgl-image-reveal

Pointer-reactive **WebGL GLSL liquid ripple & chromatic aberration** image hover component for **React 19 & Next.js (App Router)** — built in **raw WebGL with zero Three.js dependency**.

![WebGLImageReveal pointer-reactive liquid ripple & chromatic aberration hover demo](./assets/demo-hover.gif)

> **Live in production:** See this exact shader running inside [**KOMA — WebGL Creative Studio Template**](https://koma-studio-demo.vercel.app)

---

## Why Raw WebGL Instead of Three.js?

If you only need a full-bleed fragment shader on hero visuals or portfolio cards, importing Three.js + React Three Fiber often adds **400–600 KB** to your JS payload.

| Metric | Three.js + R3F Setup | `WebGLImageReveal` (Raw GLSL) |
| :--- | :--- | :--- |
| Extra runtime dependencies | `three`, `@react-three/fiber` | **0 dependencies** |
| Component footprint | ~500 KB+ | **~4 KB** |
| Off-screen / idle GPU usage | Continuous unless manually paused | **0% idle GPU** (`IntersectionObserver` + settled-frame pause) |
| Accessibility fallback | Manual | Automatic `prefers-reduced-motion: reduce` + non-WebGL `<img>` fallback |

---

## Quick Start (Copy-Paste)

Copy [`src/WebGLImageReveal.tsx`](./src/WebGLImageReveal.tsx) into your React / Next.js project (`components/WebGLImageReveal.tsx`), then render it anywhere with an explicit aspect ratio or height:

```tsx
import { WebGLImageReveal } from "@/components/WebGLImageReveal";

export default function ProjectCard() {
  return (
    <WebGLImageReveal
      src="/images/project-cover.png"
      alt="Architectural pavilion showcase"
      className="aspect-[16/10] w-full"
      accentColor={[1.0, 0.231, 0.0]} // RGB 0..1 (#FF3B00)
      waveStrength={0.022}
      chromaShift={0.007}
    />
  );
}
```

> **CORS Note:** Local images under `public/` work out of the box. Remote image URLs must send `Access-Control-Allow-Origin` headers for WebGL texture binding.

---

## Props

| Prop | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `src` | `string` | *(required)* | Local path or CORS-enabled image URL |
| `alt` | `string` | *(required)* | Alt text for the semantic `<img>` fallback |
| `className` | `string` | `""` | Wrapper classes (define width/height or aspect ratio) |
| `accentColor` | `[number, number, number]` | `[1.0, 0.231, 0.0]` | Normalized RGB (`0..1`) hover rim tint |
| `waveStrength` | `number` | `0.022` | Pointer-centered radial ripple amplitude |
| `chromaShift` | `number` | `0.007` | Horizontal RGB chromatic aberration offset on hover |
| `zoomScale` | `number` | `0.94` | UV scale on hover (`< 1` zooms in smoothly) |
| `accentGlow` | `number` | `0.12` | Intensity of the pointer-tracking accent glow |

---

## How the Zero-Idle-GPU Loop Works

1. On texture load or container resize (`ResizeObserver`), the component paints a single crisp `coverUV`-matched frame and immediately stops `requestAnimationFrame`.
2. On `pointerenter` / `pointermove`, the render loop wakes smoothly at 60fps with damped mouse interpolation.
3. On `pointerleave`, it eases back to `u_hover = 0.0`, draws one clean resting frame, and shuts down `rAF` again.
4. `IntersectionObserver` cancels any active frames the instant a card scrolls out of the viewport.

---

## Built for KOMA & Jotter Templates

This component was extracted from [**KOMA — WebGL Motion Creative Studio Template (Next.js 16 + Tailwind v4)**](https://jotter242.gumroad.com/l/koma), which also includes:

- Full-bleed scroll-velocity + pointer-reactive **`WebGLHero`**
- Interactive **Sprint & Engagement Estimator** wired into a validated **Project Brief Drawer**
- Static-generated **`/work/[slug]`** editorial case-study routes
- Multi-city live studio clock, magnetic buttons, and 4 high-resolution bundled visuals

- **Live Demo:** https://koma-studio-demo.vercel.app
- **More Next.js 16 Templates (AI App Starters, Dashboards & Free SaaS Starter):** https://jotter-templates.vercel.app

---

## License

MIT © 2026 Andy Chang. Free to use in personal and commercial projects.
