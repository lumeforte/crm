"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

const LINKS = [
  ["#simulador", "Simular"],
  ["#solucoes", "Soluções"],
  ["#como-funciona", "Como funciona"],
  ["#obras", "Obras"],
  ["#duvidas", "Dúvidas"],
];

export function Cabecalho() {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <div className="barra-progresso fixed inset-x-0 top-0 z-[60] h-[3px] origin-left bg-gradient-to-r from-lume-500 via-lume-300 to-white" />
      <header className="cabecalho fixed inset-x-0 top-0 z-50">
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
          <a href="#inicio" aria-label="Lume Forte — início" className="shrink-0">
            <Image src="/marca/logo.webp" alt="Lume Forte — Solar e soluções energéticas" width={1143} height={225} priority className="h-8 w-auto sm:h-9" />
          </a>
          <nav className="hidden items-center gap-1 lg:flex">
            {LINKS.map(([h, r]) => (
              <a key={h} href={h} className="link-nav rounded-full px-4 py-2 text-sm font-medium text-white/80 transition hover:text-white">{r}</a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className="hidden rounded-full px-4 py-2 text-sm font-medium text-white/60 transition hover:text-white md:block">Área da equipe</Link>
            <a href="#contato" className="botao-brilho hidden rounded-full bg-lume-400 px-5 py-2.5 text-sm font-semibold text-forte-950 transition hover:bg-lume-300 sm:block">
              Fale com a gente
            </a>
            <button
              type="button" onClick={() => setAberto((a) => !a)} aria-expanded={aberto} aria-label="Menu"
              className="grid h-11 w-11 place-items-center rounded-full text-white ring-1 ring-white/20 lg:hidden"
            >
              <span className={`hamburguer ${aberto ? "aberto" : ""}`}><i /><i /><i /></span>
            </button>
          </div>
        </div>
      </header>
      <div className={`menu-movel fixed inset-0 z-40 bg-forte-950/95 backdrop-blur-xl lg:hidden ${aberto ? "aberto" : ""}`} onClick={() => setAberto(false)}>
        <nav className="flex h-full flex-col justify-center gap-2 px-8">
          {[...LINKS, ["#contato", "Fale com a gente"]].map(([h, r], i) => (
            <a key={h} href={h} style={{ transitionDelay: `${aberto ? 80 + i * 50 : 0}ms` }} className="item-menu font-display text-4xl font-bold text-white">
              {r}
            </a>
          ))}
          <Link href="/login" className="item-menu mt-6 text-sm text-white/50" style={{ transitionDelay: `${aberto ? 420 : 0}ms` }}>Área da equipe</Link>
        </nav>
      </div>
    </>
  );
}
