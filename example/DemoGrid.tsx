"use client";

import React from "react";
import { WebGLImageReveal } from "../src/WebGLImageReveal";

const SAMPLE_CARDS = [
  {
    title: "Signal Orange Ripple",
    src: "/images/sample-01.jpg",
    accentColor: [1.0, 0.231, 0.0] as [number, number, number],
  },
  {
    title: "Electric Cyan Shift",
    src: "/images/sample-02.jpg",
    accentColor: [0.0, 0.82, 1.0] as [number, number, number],
  },
];

export function DemoGrid() {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      {SAMPLE_CARDS.map((card) => (
        <figure key={card.title} className="space-y-3">
          <WebGLImageReveal
            src={card.src}
            alt={card.title}
            accentColor={card.accentColor}
            className="aspect-[16/10] w-full rounded-none border border-white/10"
          />
          <figcaption className="font-mono text-xs tracking-widest text-neutral-400">
            {card.title.toUpperCase()}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
