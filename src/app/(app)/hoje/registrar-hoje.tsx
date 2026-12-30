"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Icone } from "@/components/icone";
import { contar, descontar, type TipoContagem } from "./actions";

export type ItemContagem = { tipo: TipoContagem; rotulo: string; icone: string; feito: number; manual: number; meta: number; auto?: string };

/** Barra "Registrar hoje": um toque no + a cada ligação, visita, follow-up… */
export function RegistrarHoje({ itens, somenteLeitura }: { itens: ItemContagem[]; somenteLeitura: boolean }) {
  const [, iniciar] = useTransition();
  const [aviso, setAviso] = useState<string | null>(null);
  const [lista, mudar] = useOptimistic(itens, (atual, { tipo, d }: { tipo: TipoContagem; d: number }) =>
    atual.map((i) => (i.tipo === tipo ? { ...i, feito: i.feito + d, manual: i.manual + d } : i)));

  function clicar(tipo: TipoContagem, d: 1 | -1) {
    setAviso(null);
    iniciar(async () => {
      mudar({ tipo, d });
      const r = d === 1 ? await contar(tipo) : await descontar(tipo);
      if (!r.ok) setAviso(r.erro);
    });
  }

  return (
    <section className="cartao entrar p-5">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-forte-900">Registrar hoje</h2>
        <p className="text-xs text-slate-500">Toque no + a cada atividade. Ligações pelos cards e propostas criadas contam sozinhas.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {lista.map((i) => {
          const pct = i.meta ? Math.min(100, Math.round((i.feito / i.meta) * 100)) : 0;
          const bateu = i.meta > 0 && i.feito >= i.meta;
          return (
            <div key={i.tipo} className={`rounded-xl p-3.5 ring-1 ${bateu ? "bg-emerald-50 ring-emerald-100" : "bg-areia-50 ring-areia-200/60"}`}>
              <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <Icone nome={i.icone} className={`h-4 w-4 ${bateu ? "text-emerald-600" : "text-forte-600"}`} />
                {i.rotulo}
              </div>
              <div className="mt-2 flex items-center justify-between">
                <p className="text-2xl font-semibold tracking-tight text-forte-900">
                  {i.feito}<span className="text-sm font-medium text-slate-400">{i.meta ? ` / ${i.meta}` : ""}</span>
                </p>
                {!somenteLeitura && (
                  <div className="flex gap-1">
                    <button type="button" onClick={() => clicar(i.tipo, -1)} disabled={i.manual <= 0} aria-label={`Desfazer ${i.rotulo}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-lg font-semibold text-slate-500 ring-1 ring-slate-200 transition hover:bg-slate-50 disabled:opacity-30">−</button>
                    <button type="button" onClick={() => clicar(i.tipo, 1)} aria-label={`Mais uma: ${i.rotulo}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-forte-700 text-lg font-semibold text-white shadow-sm transition hover:bg-forte-600 active:scale-95">+</button>
                  </div>
                )}
              </div>
              {i.meta > 0 && (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white">
                  <div className={`h-full rounded-full transition-all ${bateu ? "bg-emerald-500" : "bg-lume-400"}`} style={{ width: `${pct}%` }} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      {aviso && <p role="alert" className="mt-3 text-sm text-rose-700">{aviso}</p>}
    </section>
  );
}
