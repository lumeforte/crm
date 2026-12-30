"use client";

import { useTransition } from "react";
import { alternarAtivo } from "./actions";

export function BotaoAtivo({ tabela, id, ativo }: { tabela: "kits" | "fornecedores"; id: string; ativo: boolean }) {
  const [enviando, iniciar] = useTransition();
  return (
    <button type="button" disabled={enviando} onClick={() => iniciar(async () => { await alternarAtivo(tabela, id, !ativo); })}
      className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${ativo ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}>
      {enviando ? "…" : ativo ? "Ativo" : "Inativo"}
    </button>
  );
}
