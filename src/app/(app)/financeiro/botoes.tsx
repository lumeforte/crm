"use client";

import { useTransition } from "react";
import { excluirCusto, marcarPago } from "./actions";

export function BotaoPago({ id, pago }: { id: string; pago: boolean }) {
  const [enviando, iniciar] = useTransition();
  return (
    <button type="button" disabled={enviando} onClick={() => iniciar(async () => { await marcarPago(id, !pago); })}
      className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${pago ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-lume-50 text-lume-600 hover:bg-lume-100"}`}>
      {enviando ? "…" : pago ? "Pago" : "A pagar"}
    </button>
  );
}

export function BotaoExcluirCusto({ id }: { id: string }) {
  const [enviando, iniciar] = useTransition();
  return (
    <button type="button" disabled={enviando} onClick={() => { if (confirm("Excluir este custo?")) iniciar(async () => { await excluirCusto(id); }); }}
      className="rounded-lg px-2 py-1 text-xs text-slate-400 transition hover:bg-rose-50 hover:text-rose-700">
      {enviando ? "…" : "Excluir"}
    </button>
  );
}
