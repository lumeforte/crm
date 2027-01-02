"use client";

import { useEffect, type RefObject } from "react";

/**
 * Enquanto arrasta um card, a tela rola sozinha quando o ponteiro chega perto das bordas:
 * para os lados (outras colunas) e para cima/baixo (dentro da coluna `[data-lista]` e na página).
 */
export function useRolarAoArrastar(trilho: RefObject<HTMLDivElement | null>, ativo: boolean, parar: (v: null) => void) {
  useEffect(() => {
    if (!ativo) return;
    const BORDA = 120, MAX = 22;
    let vx = 0, vy = 0, vPagina = 0;
    let coluna: HTMLElement | null = null;
    let quadro: number | null = null;
    const pagina = trilho.current?.closest<HTMLElement>(".overflow-y-auto") ?? null;
    const forca = (dist: number) => Math.min(MAX, Math.ceil((dist / BORDA) ** 2 * MAX));

    function passo() {
      if (trilho.current && vx) trilho.current.scrollLeft += vx;
      if (coluna && vy) coluna.scrollTop += vy;
      if (pagina && vPagina) pagina.scrollTop += vPagina;
      quadro = vx || vy || vPagina ? requestAnimationFrame(passo) : null;
    }
    function sobre(e: DragEvent) {
      const el = trilho.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      vx = e.clientX < r.left + BORDA ? -forca(r.left + BORDA - e.clientX) : e.clientX > r.right - BORDA ? forca(e.clientX - (r.right - BORDA)) : 0;
      coluna = (e.target as HTMLElement | null)?.closest?.<HTMLElement>("[data-lista]") ?? null;
      vy = 0;
      if (coluna) {
        const c = coluna.getBoundingClientRect();
        vy = e.clientY < c.top + 80 ? -forca(((c.top + 80 - e.clientY) / 80) * BORDA) : e.clientY > c.bottom - 80 ? forca(((e.clientY - (c.bottom - 80)) / 80) * BORDA) : 0;
      }
      const alto = window.innerHeight;
      vPagina = e.clientY < 70 ? -forca(((70 - e.clientY) / 70) * BORDA) : e.clientY > alto - 70 ? forca(((e.clientY - (alto - 70)) / 70) * BORDA) : 0;
      if ((vx || vy || vPagina) && quadro === null) quadro = requestAnimationFrame(passo);
    }
    function fim() { parar(null); }
    document.addEventListener("dragover", sobre);
    document.addEventListener("dragend", fim);
    return () => {
      document.removeEventListener("dragover", sobre);
      document.removeEventListener("dragend", fim);
      if (quadro !== null) cancelAnimationFrame(quadro);
    };
  }, [trilho, ativo, parar]);
}
