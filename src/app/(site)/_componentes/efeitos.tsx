"use client";

import { useEffect } from "react";

/**
 * Todos os efeitos de rolagem do site num lugar só (um observador e um único laço por quadro):
 * - [data-revelar]   entra na tela com animação (classe .visivel)
 * - [data-contar]    número que sobe até data-contar quando aparece
 * - [data-paralaxe]  desloca com a rolagem (fator no atributo)
 * - [data-trilha]    preenche a linha do "como funciona" (--p de 0 a 1)
 * - [data-brilho]    luz que segue o mouse (--mx, --my)
 * - <html data-rolou> e --progresso para o cabeçalho e a barra de leitura
 */
export function Efeitos() {
  useEffect(() => {
    const raiz = document.documentElement;
    const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;

    const contar = (el: HTMLElement) => {
      const alvo = Number(el.dataset.contar);
      const casas = Number(el.dataset.casas ?? 0);
      if (calmo) { el.textContent = alvo.toLocaleString("pt-BR", { maximumFractionDigits: casas }); return; }
      const inicio = performance.now();
      const dur = 1600;
      const passo = (t: number) => {
        const k = Math.min(1, (t - inicio) / dur);
        const e = 1 - Math.pow(1 - k, 4);
        el.textContent = (alvo * e).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
        if (k < 1) requestAnimationFrame(passo);
      };
      requestAnimationFrame(passo);
    };

    const obs = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          el.classList.add("visivel");
          if (el.dataset.contar) contar(el);
          obs.unobserve(el);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    const observar = () =>
      document.querySelectorAll<HTMLElement>("[data-revelar]:not(.visivel), [data-contar]:not(.visivel)").forEach((el) => obs.observe(el));
    observar();

    const paralaxes = [...document.querySelectorAll<HTMLElement>("[data-paralaxe]")];
    const trilhas = [...document.querySelectorAll<HTMLElement>("[data-trilha]")];
    let pedido = 0;
    const quadro = () => {
      pedido = 0;
      const y = scrollY;
      const h = innerHeight;
      const total = raiz.scrollHeight - h;
      raiz.style.setProperty("--progresso", String(total > 0 ? y / total : 0));
      raiz.toggleAttribute("data-rolou", y > 24);
      // chegou ao fim da página: nada pode ficar escondido esperando a animação
      if (y + h >= raiz.scrollHeight - 4) {
        document.querySelectorAll<HTMLElement>("[data-revelar]:not(.visivel)").forEach((el) => { el.classList.add("visivel"); obs.unobserve(el); });
      }
      if (!calmo) {
        for (const el of paralaxes) {
          const r = el.parentElement!.getBoundingClientRect();
          if (r.bottom < 0 || r.top > h) continue;
          const f = Number(el.dataset.paralaxe) || 0.2;
          el.style.transform = `translate3d(0, ${(r.top + r.height / 2 - h / 2) * -f}px, 0) scale(1.12)`;
        }
      }
      for (const el of trilhas) {
        const r = el.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, (h * 0.6 - r.top) / r.height));
        el.style.setProperty("--p", p.toFixed(3));
      }
    };
    const agendar = () => { if (!pedido) pedido = requestAnimationFrame(quadro); };
    quadro();
    addEventListener("scroll", agendar, { passive: true });
    addEventListener("resize", agendar);

    const mover = (ev: PointerEvent) => {
      const alvo = (ev.target as HTMLElement).closest?.<HTMLElement>("[data-brilho]");
      if (!alvo) return;
      const r = alvo.getBoundingClientRect();
      alvo.style.setProperty("--mx", `${ev.clientX - r.left}px`);
      alvo.style.setProperty("--my", `${ev.clientY - r.top}px`);
    };
    if (!calmo) addEventListener("pointermove", mover, { passive: true });

    return () => {
      obs.disconnect();
      removeEventListener("scroll", agendar);
      removeEventListener("resize", agendar);
      removeEventListener("pointermove", mover);
      if (pedido) cancelAnimationFrame(pedido);
    };
  }, []);
  return null;
}
