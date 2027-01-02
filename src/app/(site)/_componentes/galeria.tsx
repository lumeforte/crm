"use client";

import Image from "next/image";
import { useRef } from "react";

type Obra = { foto: string; titulo: string; texto: string; tag: string };

/** Carrossel de obras: rola com o dedo, com a roda do mouse, arrastando ou pelas setas. */
export function Galeria({ obras }: { obras: Obra[] }) {
  const trilho = useRef<HTMLDivElement>(null);
  const arrasto = useRef<{ x: number; s: number; moveu: boolean } | null>(null);
  const andar = (dir: number) => {
    const t = trilho.current;
    if (t) t.scrollBy({ left: dir * Math.min(t.clientWidth * 0.8, 520), behavior: "smooth" });
  };
  return (
    <div className="relative">
      <div
        ref={trilho}
        className="galeria sem-barra flex cursor-grab snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 active:cursor-grabbing sm:px-8 lg:px-[max(2rem,calc((100vw-80rem)/2+2rem))]"
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse") return;
          arrasto.current = { x: e.clientX, s: trilho.current!.scrollLeft, moveu: false };
          trilho.current!.style.scrollSnapType = "none";
        }}
        onPointerMove={(e) => {
          const a = arrasto.current;
          if (!a) return;
          if (Math.abs(e.clientX - a.x) > 4) a.moveu = true;
          trilho.current!.scrollLeft = a.s - (e.clientX - a.x);
        }}
        onPointerUp={() => { arrasto.current = null; trilho.current!.style.scrollSnapType = ""; }}
        onPointerLeave={() => { arrasto.current = null; if (trilho.current) trilho.current.style.scrollSnapType = ""; }}
      >
        {obras.map((o, i) => (
          <figure key={i} data-revelar style={{ transitionDelay: `${i * 70}ms` }} className="obra group relative aspect-[4/5] w-[78vw] shrink-0 snap-start overflow-hidden rounded-3xl sm:w-[22rem]">
            <Image src={o.foto} alt={o.titulo} fill sizes="(min-width: 640px) 22rem, 78vw" draggable={false} className="object-cover transition duration-[1.2s] ease-out group-hover:scale-110" />
            <div className="absolute inset-0 bg-gradient-to-t from-forte-950 via-forte-950/20 to-transparent" />
            <figcaption className="absolute inset-x-0 bottom-0 p-6 text-white">
              <div className="mb-3 inline-flex rounded-full bg-lume-400/90 px-3 py-1 text-xs font-bold text-forte-950">{o.tag}</div>
              <div className="font-display text-xl font-bold">{o.titulo}</div>
              <div className="text-sm text-white/70">{o.texto}</div>
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="mx-auto mt-6 flex max-w-7xl items-center justify-between px-5 sm:px-8">
        <p className="text-xs text-slate-500">Imagens ilustrativas.</p>
        <div className="flex gap-2">
          {[-1, 1].map((d) => (
            <button key={d} type="button" onClick={() => andar(d)} aria-label={d < 0 ? "Anterior" : "Próxima"}
              className="grid h-12 w-12 place-items-center rounded-full bg-white text-forte-900 shadow-sm ring-1 ring-forte-900/10 transition hover:bg-forte-900 hover:text-white">
              <svg viewBox="0 0 24 24" className={`h-5 w-5 ${d < 0 ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
