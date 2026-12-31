"use client";

import { useState, useTransition } from "react";
import { pagarConta, excluirConta, alternarFixa, gerarFixas } from "./actions";

export function BotaoPagar({ id, pago }: { id: string; pago: boolean }) {
  const [enviando, iniciar] = useTransition();
  return (
    <button type="button" disabled={enviando} onClick={() => iniciar(async () => { await pagarConta(id, !pago); })}
      className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${pago ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-lume-50 text-lume-600 hover:bg-lume-100"}`}>
      {enviando ? "…" : pago ? "Pago" : "Marcar pago"}
    </button>
  );
}

export function BotaoExcluirConta({ id }: { id: string }) {
  const [enviando, iniciar] = useTransition();
  return (
    <button type="button" disabled={enviando} onClick={() => { if (confirm("Excluir esta conta?")) iniciar(async () => { await excluirConta(id); }); }}
      className="rounded-lg px-2 py-1 text-xs text-slate-400 transition hover:bg-rose-50 hover:text-rose-700">{enviando ? "…" : "Excluir"}</button>
  );
}

export function BotaoFixa({ id, ativo }: { id: string; ativo: boolean }) {
  const [enviando, iniciar] = useTransition();
  return (
    <button type="button" disabled={enviando} onClick={() => iniciar(async () => { await alternarFixa(id, !ativo); })}
      className={`rounded-full px-2.5 py-1 text-xs font-medium ${ativo ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{enviando ? "…" : ativo ? "Ativa" : "Parada"}</button>
  );
}

export function BotaoGerarFixas({ mes }: { mes: string }) {
  const [enviando, iniciar] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <span className="flex items-center gap-3">
      <button type="button" disabled={enviando} onClick={() => iniciar(async () => { const r = await gerarFixas(mes); setMsg(r.ok ? r.mensagem ?? null : r.erro); })}
        className="rounded-xl bg-lume-400 px-4 py-2 text-sm font-semibold text-forte-900 shadow-sm hover:bg-lume-300 disabled:opacity-50">
        {enviando ? "Lançando…" : "Lançar contas fixas do mês"}
      </button>
      {msg && <span role="status" className="text-sm text-slate-600">{msg}</span>}
    </span>
  );
}
