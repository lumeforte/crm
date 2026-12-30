"use client";

import { useState, useTransition } from "react";
import { mudarStatusContrato } from "./actions";
import { botao } from "@/components/ui";

/** Botões para avançar o status. "Assinado" trava o contrato para sempre, então pede confirmação. */
export function AcoesStatus({ id, status }: { id: string; status: string }) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  function mudar(novo: string) {
    if (novo === "assinado" && !confirm("Marcar como ASSINADO? Depois disso o contrato não pode mais ser alterado nem excluído.")) return;
    if (novo === "cancelado" && !confirm("Cancelar este contrato?")) return;
    iniciar(async () => {
      const r = await mudarStatusContrato(id, novo);
      setErro(r.ok ? null : r.erro);
    });
  }

  if (status === "assinado") return <span className="text-sm text-forte-700">Assinado e travado contra alterações.</span>;
  if (status === "cancelado") return <span className="text-sm text-slate-500">Contrato cancelado.</span>;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {status === "rascunho" && <button disabled={pendente} onClick={() => mudar("enviado")} className={botao.secundario}>Marcar como enviado</button>}
      <button disabled={pendente} onClick={() => mudar("assinado")} className={botao.primario}>Marcar como assinado</button>
      {status === "enviado" && <button disabled={pendente} onClick={() => mudar("recusado")} className={botao.secundario}>Cliente recusou</button>}
      <button disabled={pendente} onClick={() => mudar("cancelado")} className={botao.perigo}>Cancelar</button>
      {erro && <span role="alert" className="text-sm text-red-700">{erro}</span>}
    </div>
  );
}
